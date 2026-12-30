import Foundation

/// A deck's cover as the app draws it. Decorative, so an unusable one is dropped instead of rejecting the card.
struct RecollectWidgetCover: Codable, Equatable {
  let ground: String
  let deep: String
  let text: String
  let mark: String
  let detail: String
  let motif: String?
  let emoji: String?

  /// Used before sign-in and for snapshots saved without covers.
  static let standard = RecollectWidgetCover(ground: "#1D47C9", deep: "#122E8C", text: "#FFFFFF",
    mark: "#A9C1FF", detail: "#6E92F5", motif: "moons", emoji: nil)
  /// Used for an empty library.
  static let blank = RecollectWidgetCover(ground: "#FFC629", deep: "#F0B000", text: "#111111",
    mark: "#E4512B", detail: "#A32D10", motif: "sprout", emoji: nil)
  static let spare = RecollectWidgetCover(ground: "#CF3319", deep: "#8E1D0B", text: "#FFFFFF",
    mark: "#FFB9A6", detail: "#8E1D0B", motif: "petals", emoji: nil)

  /// The same cover in its darker tone, to tell two cards of one deck apart.
  var shaded: RecollectWidgetCover {
    RecollectWidgetCover(ground: deep, deep: ground, text: text, mark: mark, detail: detail, motif: motif, emoji: emoji)
  }

  var sanitized: RecollectWidgetCover? {
    guard [ground, deep, text, mark, detail].allSatisfy({ Self.rgb($0) != nil }) else { return nil }
    // The motif becomes a file name.
    let name = motif.flatMap { $0.count <= 24 && $0.allSatisfy { $0.isASCII && $0.isLowercase } ? $0 : nil }
    return RecollectWidgetCover(ground: ground, deep: deep, text: text, mark: mark, detail: detail,
      motif: name, emoji: emoji.map { String($0.prefix(1)) })
  }

  static func rgb(_ hex: String) -> UInt32? {
    guard hex.count == 7, hex.hasPrefix("#"), hex.dropFirst().allSatisfy(\.isHexDigit) else { return nil }
    return UInt32(hex.dropFirst(), radix: 16)
  }
}

struct RecollectWidgetCard: Codable, Equatable {
  let id: String
  let question: String
  let answer: String
  let deckName: String
  var cover: RecollectWidgetCover?

  var sanitized: RecollectWidgetCard {
    RecollectWidgetCard(id: id.lowercased(), question: String(question.prefix(500)),
      answer: String(answer.prefix(500)), deckName: String(deckName.prefix(100)),
      cover: cover?.sanitized)
  }
}

/// Cards coming due per local day, from the day the app last published.
struct RecollectWidgetWeek: Codable, Equatable {
  /// YYYY-MM-DD
  let start: String
  let counts: [Int]

  var sanitized: RecollectWidgetWeek? {
    (1...7).contains(counts.count) && counts.allSatisfy { (0...99_999).contains($0) } && startDay != nil ? self : nil
  }

  /// The counts from `day` on. Cards left from earlier days wait in the first one.
  func counts(from day: Int) -> [Int]? {
    guard let startDay, counts.indices.contains(day - startDay) else { return nil }
    let elapsed = day - startDay
    return [counts[...elapsed].reduce(0, +)] + counts[(elapsed + 1)...]
  }

  private var startDay: Int? {
    let parts = start.split(separator: "-").compactMap { Int($0) }
    guard parts.count == 3 else { return nil }
    return RecollectWidgetSchedule.day(DateComponents(era: 1, year: parts[0], month: parts[1], day: parts[2]))
  }
}

/// What was tapped on the widget. It only lasts for its own day and account, and never records a review.
struct RecollectWidgetTurn: Codable, Equatable {
  let ownerId: String
  let day: Int
  var dealt = 0
  var revealedId: String?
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
  let week: RecollectWidgetWeek?

  init(ownerId: String, dueCount: Int, hasCards: Bool, updatedAt: String,
       topCard: RecollectWidgetCard?, reviewCards: [RecollectWidgetCard]? = nil,
       week: RecollectWidgetWeek? = nil) {
    self.ownerId = ownerId
    self.dueCount = dueCount
    self.hasCards = hasCards
    self.updatedAt = updatedAt
    self.topCard = topCard
    self.reviewCards = reviewCards
    self.week = week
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
      reviewCards: snapshot.reviewCards?.map { $0.sanitized },
      week: snapshot.week?.sanitized)
  }

  /// A civil-day index is stable across timeline reloads and advances once per local date.
  func card(for date: Date, calendar: Calendar = .current) -> RecollectWidgetCard? {
    pile(for: date, turn: nil, calendar: calendar).first
  }

  /// The whole pool as it lies on the widget: the day's card, then the order they are dealt in,
  /// moved on by the cards dealt today. Neighbours come from different decks when they can.
  func pile(for date: Date, turn: RecollectWidgetTurn?, calendar: Calendar = .current) -> [RecollectWidgetCard] {
    guard let cards = reviewCards, !cards.isEmpty else { return topCard.map { [$0] } ?? [] }
    let day = RecollectWidgetSchedule.day(of: date, calendar: calendar)
    var waiting = Self.rotated(cards, by: day)
    var pile = [waiting.removeFirst()]
    while !waiting.isEmpty {
      let next = waiting.firstIndex { card in !pile.suffix(2).contains { $0.deckName == card.deckName } }
        ?? waiting.firstIndex { $0.deckName != pile.last?.deckName } ?? 0
      pile.append(waiting.remove(at: next))
    }
    return Self.rotated(pile, by: current(turn, on: day)?.dealt ?? 0)
  }

  private static func rotated(_ cards: [RecollectWidgetCard], by count: Int) -> [RecollectWidgetCard] {
    let index = ((count % cards.count) + cards.count) % cards.count
    return Array(cards[index...] + cards[..<index])
  }

  func isRevealed(_ card: RecollectWidgetCard, on date: Date, turn: RecollectWidgetTurn?,
                  calendar: Calendar = .current) -> Bool {
    current(turn, on: RecollectWidgetSchedule.day(of: date, calendar: calendar))?.revealedId == card.id
  }

  /// After midnight the published count is out of date, but the forecast knows the new day's.
  func dueCount(for date: Date, calendar: Calendar = .current) -> Int {
    guard let week, let upcoming = upcoming(from: date, calendar: calendar),
          upcoming.count < week.counts.count else { return dueCount }
    return upcoming[0]
  }

  func upcoming(from date: Date, calendar: Calendar = .current) -> [Int]? {
    week?.counts(from: RecollectWidgetSchedule.day(of: date, calendar: calendar))
  }

  private func current(_ turn: RecollectWidgetTurn?, on day: Int) -> RecollectWidgetTurn? {
    turn.flatMap { $0.ownerId == ownerId && $0.day == day ? $0 : nil }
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

  static func day(of date: Date, calendar: Calendar = .current) -> Int {
    // Foundation's era-day ordinality can follow the absolute UTC day even on
    // a calendar with a local time zone. Normalize the local civil date into UTC
    // first, so selection changes at local midnight rather than UTC midnight.
    day(gregorianCalendar(in: calendar.timeZone).dateComponents([.era, .year, .month, .day], from: date)) ?? 0
  }

  static func day(_ civilDate: DateComponents) -> Int? {
    let utc = gregorianCalendar(in: TimeZone(secondsFromGMT: 0)!)
    return utc.date(from: civilDate).flatMap { utc.ordinality(of: .day, in: .era, for: $0) }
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
  static let turnKey = "recollect.widget.turn.v1"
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

  static func turn() -> RecollectWidgetTurn? {
    defaults()?.data(forKey: turnKey).flatMap { try? JSONDecoder().decode(RecollectWidgetTurn.self, from: $0) }
  }

  /// Applies a tap on the widget. Does nothing once the account it was drawn for is gone.
  static func updateTurn(_ change: (inout RecollectWidgetTurn) -> Void) {
    guard let defaults = defaults(), let owner = defaults.string(forKey: ownerKey) else { return }
    let today = RecollectWidgetSchedule.day(of: Date())
    var turn = turn().flatMap { $0.ownerId == owner && $0.day == today ? $0 : nil }
      ?? RecollectWidgetTurn(ownerId: owner, day: today)
    change(&turn)
    defaults.set(try? JSONEncoder().encode(turn), forKey: turnKey)
  }

  static func clear(_ defaults: UserDefaults) {
    // Revoke ownership before clearing content; readers never display an unscoped legacy snapshot.
    defaults.removeObject(forKey: ownerKey)
    defaults.removeObject(forKey: snapshotKey)
    defaults.removeObject(forKey: turnKey)
    for key in oldKeys { defaults.removeObject(forKey: key) }
    defaults.synchronize()
  }
}
