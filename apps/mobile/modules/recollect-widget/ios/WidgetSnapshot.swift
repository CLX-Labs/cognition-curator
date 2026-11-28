import Foundation

struct RecollectWidgetCard: Codable, Equatable {
  let id: String
  let question: String
  let answer: String
  let deckName: String

  var sanitized: RecollectWidgetCard {
    RecollectWidgetCard(id: id.lowercased(), question: String(question.prefix(500)),
      answer: String(answer.prefix(500)), deckName: String(deckName.prefix(100)))
  }
}

struct RecollectWidgetSnapshot: Codable {
  static let maximumBytes = 131_072
  static let maximumReviewCards = 14

  let ownerId: String
  let dueCount: Int
  let hasCards: Bool
  let updatedAt: String
  let topCard: RecollectWidgetCard?
  let reviewCards: [RecollectWidgetCard]?

  init(ownerId: String, dueCount: Int, hasCards: Bool, updatedAt: String,
       topCard: RecollectWidgetCard?, reviewCards: [RecollectWidgetCard]? = nil) {
    self.ownerId = ownerId
    self.dueCount = dueCount
    self.hasCards = hasCards
    self.updatedAt = updatedAt
    self.topCard = topCard
    self.reviewCards = reviewCards
  }

  static func decode(_ data: Data, activeOwner: String?) throws -> RecollectWidgetSnapshot {
    guard data.count <= maximumBytes else { throw WidgetSnapshotError.tooLarge }
    let snapshot = try JSONDecoder().decode(RecollectWidgetSnapshot.self, from: data)
    guard UUID(uuidString: snapshot.ownerId) != nil,
          snapshot.ownerId.lowercased() == activeOwner, snapshot.dueCount >= 0 else {
      throw WidgetSnapshotError.invalidAccount
    }
    let cards = snapshot.reviewCards ?? []
    guard cards.count <= maximumReviewCards else { throw WidgetSnapshotError.tooManyCards }
    guard snapshot.topCard.map({ UUID(uuidString: $0.id) != nil }) ?? true,
          cards.allSatisfy({ UUID(uuidString: $0.id) != nil }),
          Set(cards.map { $0.id.lowercased() }).count == cards.count else {
      throw WidgetSnapshotError.invalidCard
    }
    return RecollectWidgetSnapshot(ownerId: snapshot.ownerId.lowercased(), dueCount: snapshot.dueCount,
      hasCards: snapshot.hasCards, updatedAt: snapshot.updatedAt, topCard: snapshot.topCard?.sanitized,
      reviewCards: snapshot.reviewCards?.map { $0.sanitized })
  }

  /// A civil-day index is stable across timeline reloads and advances once per local date.
  func card(for date: Date, calendar: Calendar = .current) -> RecollectWidgetCard? {
    guard let cards = reviewCards, !cards.isEmpty else { return topCard }
    let calendar = RecollectWidgetSchedule.gregorianCalendar(in: calendar.timeZone)
    // Foundation's era-day ordinality can follow the absolute UTC day even on
    // a calendar with a local time zone. Normalize the local civil date into UTC
    // first, so selection changes at local midnight rather than UTC midnight.
    let components = calendar.dateComponents([.era, .year, .month, .day], from: date)
    let utc = RecollectWidgetSchedule.gregorianCalendar(in: TimeZone(secondsFromGMT: 0)!)
    let civilDate = utc.date(from: DateComponents(era: components.era, year: components.year,
      month: components.month, day: components.day)) ?? date
    let day = utc.ordinality(of: .day, in: .era, for: civilDate) ?? 0
    let index = ((day % cards.count) + cards.count) % cards.count
    return cards[index]
  }
}

enum WidgetSnapshotError: LocalizedError {
  case tooLarge, invalidAccount, tooManyCards, invalidCard

  var errorDescription: String? {
    switch self {
    case .tooLarge: return "Widget content is too large."
    case .invalidAccount: return "Widget update does not match the active account."
    case .tooManyCards: return "Widget content contains too many review cards."
    case .invalidCard: return "Widget content contains an invalid review card."
    }
  }
}

enum RecollectWidgetSchedule {
  static func gregorianCalendar(in timeZone: TimeZone) -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = timeZone
    return calendar
  }

  /// Preload a week of local-midnight entries so a closed app can still rotate questions.
  static func dates(startingAt now: Date, calendar: Calendar = .current) -> [Date] {
    let calendar = gregorianCalendar(in: calendar.timeZone)
    let today = calendar.startOfDay(for: now)
    return [now] + (1...7).compactMap {
      calendar.date(byAdding: .day, value: $0, to: today).map { calendar.startOfDay(for: $0) }
    }
  }
}

enum RecollectWidgetStore {
  static let group = "group.collect.software.cognition-curator"
  static let snapshotKey = "recollect.widget.snapshot.v1"
  static let ownerKey = "recollect.widget.owner.v1"
  static let oldKeys = ["widget.dueCardsCount", "widget.hasCards", "widget.lastUpdated", "widget.topCard.hasContent",
                        "widget.topCard.question", "widget.topCard.answer", "widget.topCard.deckName", "widget.topCard.cardId"]

  static func defaults() -> UserDefaults? {
    guard FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group) != nil else { return nil }
    return UserDefaults(suiteName: group)
  }

  static func isCurrentOwner(_ snapshotOwner: String, activeOwner: String?) -> Bool {
    UUID(uuidString: snapshotOwner) != nil && snapshotOwner == activeOwner
  }

  static func isCurrentOwner(_ snapshotOwner: String) -> Bool {
    isCurrentOwner(snapshotOwner, activeOwner: defaults()?.string(forKey: ownerKey))
  }

  static func read() -> RecollectWidgetSnapshot? {
    guard let defaults = defaults(), let owner = defaults.string(forKey: ownerKey),
          let data = defaults.data(forKey: snapshotKey) else { return nil }
    return try? RecollectWidgetSnapshot.decode(data, activeOwner: owner)
  }

  static func clear(_ defaults: UserDefaults) {
    // Revoke ownership before clearing content; readers never display an unscoped legacy snapshot.
    defaults.removeObject(forKey: ownerKey)
    defaults.removeObject(forKey: snapshotKey)
    for key in oldKeys { defaults.removeObject(forKey: key) }
    defaults.synchronize()
  }
}
