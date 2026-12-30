import Foundation
import XCTest
@testable import RecollectWidgetCore

final class WidgetSnapshotTests: XCTestCase {
  private let owner = "00000000-0000-4000-8000-000000000001"
  private let anotherOwner = "00000000-0000-4000-8000-000000000002"

  private func card(_ index: Int, question: String? = nil) -> RecollectWidgetCard {
    RecollectWidgetCard(id: String(format: "10000000-0000-4000-8000-%012d", index),
      question: question ?? "Question \(index)", answer: "Answer \(index)", deckName: "Deck")
  }
  private func snapshot(_ cards: [RecollectWidgetCard]? = nil,
                        top: RecollectWidgetCard? = nil) -> RecollectWidgetSnapshot {
    RecollectWidgetSnapshot(ownerId: owner, dueCount: 2, hasCards: true,
      updatedAt: "2026-11-27T12:00:00Z", topCard: top, reviewCards: cards)
  }
  private func date(_ value: String) -> Date { ISO8601DateFormatter().date(from: value)! }
  private func calendar(_ zone: String = "America/New_York") -> Calendar {
    RecollectWidgetSchedule.gregorianCalendar(in: TimeZone(identifier: zone)!)
  }
  private func decoded(_ value: RecollectWidgetSnapshot, activeOwner: String? = nil) throws -> RecollectWidgetSnapshot {
    try RecollectWidgetSnapshot.decode(JSONEncoder().encode(value), activeOwner: activeOwner ?? owner)
  }

  func testQuestionRemainsStableWithinOneLocalDayAndChangesAtMidnight() {
    let value = snapshot([card(1), card(2), card(3)])
    let zone = calendar()
    let morning = date("2026-11-27T05:00:00Z")
    let evening = date("2026-11-28T04:59:59Z")
    let midnight = date("2026-11-28T05:00:00Z")
    XCTAssertEqual(value.card(for: morning, calendar: zone), value.card(for: evening, calendar: zone))
    XCTAssertNotEqual(value.card(for: evening, calendar: zone), value.card(for: midnight, calendar: zone))
  }

  func testEveryCachedCardAppearsOnceBeforeTheCycleRepeats() {
    let value = snapshot((1...14).map { card($0) })
    let zone = calendar()
    let start = date("2026-11-27T12:00:00Z")
    let selected = (0...14).map {
      value.card(for: zone.date(byAdding: .day, value: $0, to: start)!, calendar: zone)!.id
    }
    XCTAssertEqual(Set(selected.prefix(14)).count, 14)
    XCTAssertEqual(selected[0], selected[14])
    for index in 1..<selected.count { XCTAssertNotEqual(selected[index - 1], selected[index]) }
  }

  func testPreloadedTimelineStartsNowThenIncludesSevenLocalMidnights() {
    let zone = calendar()
    let now = date("2026-11-27T16:23:45Z")
    let dates = RecollectWidgetSchedule.dates(startingAt: now, calendar: zone)
    XCTAssertEqual(dates.count, 8)
    XCTAssertEqual(dates.first, now)
    for (index, value) in dates.dropFirst().enumerated() {
      XCTAssertEqual(value, zone.startOfDay(for: value))
      XCTAssertEqual(zone.dateComponents([.day], from: zone.startOfDay(for: now), to: value).day, index + 1)
    }
    let value = snapshot([card(1), card(2), card(3)])
    let questions = dates.map { value.card(for: $0, calendar: zone)!.id }
    for index in 1..<questions.count { XCTAssertNotEqual(questions[index - 1], questions[index]) }
    // A later provider reload chooses the same question for this scheduled date.
    XCTAssertEqual(value.card(for: dates[4], calendar: zone), value.card(for: dates[4].addingTimeInterval(3600), calendar: zone))
  }

  func testSpringForwardUsesMidnightAfterATwentyThreeHourDay() {
    let zone = calendar()
    let dates = RecollectWidgetSchedule.dates(startingAt: date("2026-03-07T17:00:00Z"), calendar: zone)
    XCTAssertEqual(dates[1], date("2026-03-08T05:00:00Z"))
    XCTAssertEqual(dates[2], date("2026-03-09T04:00:00Z"))
    XCTAssertEqual(dates[2].timeIntervalSince(dates[1]), 23 * 3600)
    let value = snapshot([card(1), card(2)])
    XCTAssertNotEqual(value.card(for: dates[1], calendar: zone), value.card(for: dates[2], calendar: zone))
  }

  func testDayAfterAMidnightClockChangeReturnsToMidnight() {
    let zone = calendar("America/Sao_Paulo")
    let now = date("2018-11-04T14:00:00Z")
    // The DST transition skipped 00:00 today, so startOfDay is 01:00.
    XCTAssertEqual(zone.component(.hour, from: zone.startOfDay(for: now)), 1)
    let dates = RecollectWidgetSchedule.dates(startingAt: now, calendar: zone)
    XCTAssertEqual(dates.count, 8)
    XCTAssertEqual(dates[1], date("2018-11-05T02:00:00Z"))
    for entry in dates.dropFirst() {
      XCTAssertEqual(zone.component(.hour, from: entry), 0)
      XCTAssertEqual(zone.component(.minute, from: entry), 0)
    }
  }

  func testFallBackUsesMidnightAfterATwentyFiveHourDay() {
    let zone = calendar()
    let dates = RecollectWidgetSchedule.dates(startingAt: date("2026-10-31T16:00:00Z"), calendar: zone)
    XCTAssertEqual(dates[1], date("2026-11-01T04:00:00Z"))
    XCTAssertEqual(dates[2], date("2026-11-02T05:00:00Z"))
    XCTAssertEqual(dates[2].timeIntervalSince(dates[1]), 25 * 3600)
    let value = snapshot([card(1), card(2)])
    XCTAssertNotEqual(value.card(for: dates[1], calendar: zone), value.card(for: dates[2], calendar: zone))
  }

  func testDailyBoundaryUsesLocalTimeInsteadOfUTCMidnight() {
    let value = snapshot([card(1), card(2), card(3)])
    let before = date("2026-11-27T14:59:59Z")
    let after = date("2026-11-27T15:00:00Z")
    XCTAssertNotEqual(value.card(for: before, calendar: calendar("Asia/Tokyo")), value.card(for: after, calendar: calendar("Asia/Tokyo")))
    XCTAssertEqual(value.card(for: before, calendar: calendar("UTC")), value.card(for: after, calendar: calendar("UTC")))
  }

  func testTheSameCivilDateSelectsTheSameCardAcrossTimeZones() {
    let value = snapshot([card(1), card(2), card(3)])
    let newYork = value.card(for: date("2026-11-27T17:00:00Z"), calendar: calendar("America/New_York"))
    let tokyo = value.card(for: date("2026-11-27T03:00:00Z"), calendar: calendar("Asia/Tokyo"))
    XCTAssertEqual(newYork, tokyo)
  }

  func testNonGregorianUserCalendarKeepsTheSameLocalCivilDaySchedule() {
    var userCalendar = Calendar(identifier: .buddhist)
    userCalendar.timeZone = TimeZone(identifier: "America/New_York")!
    let now = date("2026-11-27T12:00:00Z")
    let value = snapshot([card(1), card(2), card(3)])
    XCTAssertEqual(value.card(for: now, calendar: userCalendar), value.card(for: now, calendar: calendar()))
    XCTAssertEqual(RecollectWidgetSchedule.dates(startingAt: now, calendar: userCalendar), RecollectWidgetSchedule.dates(startingAt: now, calendar: calendar()))
  }

  func testLegacySnapshotWithoutPoolStillDecodesAndDisplaysTopCard() throws {
    let original = snapshot(top: card(1))
    let data = try JSONEncoder().encode(original)
    let object = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])
    XCTAssertNil(object["reviewCards"])
    let value = try RecollectWidgetSnapshot.decode(data, activeOwner: owner)
    XCTAssertNil(value.reviewCards)
    XCTAssertEqual(value.card(for: Date()), card(1))
    XCTAssertNil(value.topCard?.cover)
  }

  func testCoverSurvivesAndAnUnusableOneIsDroppedWithoutLosingTheCard() throws {
    func covered(ground: String = "#5A2A8C", motif: String? = "steps") -> RecollectWidgetCard {
      var value = card(1)
      value.cover = RecollectWidgetCover(ground: ground, deep: "#3D1965", text: "#FFFFFF",
        mark: "#DDBBFF", detail: "#9D67D6", motif: motif, emoji: nil)
      return value
    }
    XCTAssertEqual(try decoded(snapshot([covered()])).reviewCards, [covered()])
    XCTAssertEqual(try decoded(snapshot([covered(ground: "purple")])).reviewCards, [card(1)])
    XCTAssertEqual(try decoded(snapshot([covered(motif: "../steps")])).reviewCards, [covered(motif: nil)])
  }

  func testTapsDealAndRevealOnlyForTheirOwnDayAccountAndCard() {
    let value = snapshot([card(1), card(2), card(3)])
    let zone = calendar()
    let today = date("2026-11-27T17:00:00Z")
    let tomorrow = date("2026-11-28T17:00:00Z")
    let untouched = value.pile(for: today, turn: nil, calendar: zone)
    XCTAssertEqual(untouched.first, value.card(for: today, calendar: zone))
    XCTAssertEqual(untouched.count, 3)

    var turn = RecollectWidgetTurn(ownerId: owner, day: RecollectWidgetSchedule.day(of: today, calendar: zone))
    turn.dealt = 1
    turn.revealedId = untouched[1].id
    XCTAssertEqual(value.pile(for: today, turn: turn, calendar: zone).first, untouched[1])
    XCTAssertTrue(value.isRevealed(untouched[1], on: today, turn: turn, calendar: zone))
    XCTAssertFalse(value.isRevealed(untouched[0], on: today, turn: turn, calendar: zone))
    XCTAssertEqual(value.pile(for: tomorrow, turn: turn, calendar: zone).first, value.card(for: tomorrow, calendar: zone))
    XCTAssertFalse(value.isRevealed(untouched[1], on: tomorrow, turn: turn, calendar: zone))

    let foreign = RecollectWidgetTurn(ownerId: anotherOwner, day: turn.day, dealt: 1, revealedId: untouched[0].id)
    XCTAssertEqual(value.pile(for: today, turn: foreign, calendar: zone), untouched)
    XCTAssertFalse(value.isRevealed(untouched[0], on: today, turn: foreign, calendar: zone))
  }

  func testDealingAlternatesDecksAndStillShowsEveryCard() {
    func from(_ deck: String, _ index: Int) -> RecollectWidgetCard {
      RecollectWidgetCard(id: card(index).id, question: "Q", answer: "A", deckName: deck)
    }
    let value = snapshot([from("A", 1), from("A", 2), from("A", 3), from("B", 4), from("B", 5), from("C", 6)])
    let zone = calendar()
    for day in RecollectWidgetSchedule.dates(startingAt: date("2026-11-27T17:00:00Z"), calendar: zone) {
      let pile = value.pile(for: day, turn: nil, calendar: zone)
      XCTAssertEqual(pile.first, value.reviewCards![RecollectWidgetSchedule.day(of: day, calendar: zone) % 6])
      XCTAssertEqual(Set(pile.map(\.id)).count, 6)
      XCTAssertNotEqual(pile[0].deckName, pile[1].deckName)
      XCTAssertNotEqual(pile[1].deckName, pile[2].deckName)
    }
  }

  func testForecastRollsForwardAtLocalMidnightWhileTheAppStaysClosed() throws {
    let zone = calendar()
    func week(_ start: String, _ counts: [Int]) throws -> RecollectWidgetSnapshot {
      try decoded(RecollectWidgetSnapshot(ownerId: owner, dueCount: 2, hasCards: true, updatedAt: "now",
        topCard: card(1), week: RecollectWidgetWeek(start: start, counts: counts)))
    }
    let value = try week("2026-11-27", [5, 0, 3, 0, 0, 1, 0])
    let evening = date("2026-11-28T04:59:59Z")
    XCTAssertEqual(value.upcoming(from: evening, calendar: zone), [5, 0, 3, 0, 0, 1, 0])
    XCTAssertEqual(value.dueCount(for: evening, calendar: zone), 2)
    let twoDaysOn = date("2026-11-29T05:00:00Z")
    XCTAssertEqual(value.upcoming(from: twoDaysOn, calendar: zone), [8, 0, 0, 1, 0])
    XCTAssertEqual(value.dueCount(for: twoDaysOn, calendar: zone), 8)
    let expired = date("2026-12-10T12:00:00Z")
    XCTAssertNil(value.upcoming(from: expired, calendar: zone))
    XCTAssertEqual(value.dueCount(for: expired, calendar: zone), 2)
    // An unusable forecast is dropped without losing the card.
    XCTAssertNil(try week("someday", [1]).week)
    XCTAssertNil(try week("2026-11-27", [-1]).week)
    XCTAssertEqual(try week("someday", [1]).topCard, card(1))
  }

  func testEmptyPoolFallsBackAndSingleCardNeverBecomesEmpty() {
    XCTAssertEqual(snapshot([], top: card(9)).card(for: Date()), card(9))
    XCTAssertNil(snapshot([]).card(for: Date()))
    let one = snapshot([card(1)], top: card(9))
    let zone = calendar()
    for day in RecollectWidgetSchedule.dates(startingAt: Date(), calendar: zone) {
      XCTAssertEqual(one.card(for: day, calendar: zone), card(1))
    }
  }

  func testSnapshotIsRejectedAfterSignOutOrAccountSwitch() throws {
    let data = try JSONEncoder().encode(snapshot([card(1)], top: card(2)))
    XCTAssertThrowsError(try RecollectWidgetSnapshot.decode(data, activeOwner: nil))
    XCTAssertThrowsError(try RecollectWidgetSnapshot.decode(data, activeOwner: anotherOwner))
    XCTAssertNoThrow(try RecollectWidgetSnapshot.decode(data, activeOwner: owner))
    XCTAssertTrue(RecollectWidgetStore.isCurrentOwner(owner, activeOwner: owner))
    XCTAssertFalse(RecollectWidgetStore.isCurrentOwner(owner, activeOwner: nil))
    XCTAssertFalse(RecollectWidgetStore.isCurrentOwner(owner, activeOwner: anotherOwner))
    XCTAssertFalse(RecollectWidgetStore.isCurrentOwner("invalid", activeOwner: "invalid"))
  }

  func testInvalidAccountNegativeDueCountAndMalformedCardsAreRejected() throws {
    let invalidOwner = RecollectWidgetSnapshot(ownerId: "invalid", dueCount: 1, hasCards: true, updatedAt: "now", topCard: card(1))
    XCTAssertThrowsError(try decoded(invalidOwner, activeOwner: "invalid"))
    let negative = RecollectWidgetSnapshot(ownerId: owner, dueCount: -1, hasCards: true, updatedAt: "now", topCard: card(1))
    XCTAssertThrowsError(try decoded(negative))
    let invalidCard = RecollectWidgetCard(id: "invalid", question: "Q", answer: "A", deckName: "D")
    XCTAssertThrowsError(try decoded(snapshot([card(1), invalidCard])))
    XCTAssertThrowsError(try decoded(snapshot([card(1)], top: invalidCard)))
  }

  func testOversizedAndDuplicatePoolsAreRejected() throws {
    XCTAssertThrowsError(try decoded(snapshot((1...15).map { card($0) })))
    XCTAssertThrowsError(try decoded(snapshot([card(1), card(1)])))
    let withLetters = RecollectWidgetCard(id: "aaaaaaaa-0000-4000-8000-000000000001", question: "Q", answer: "A", deckName: "D")
    let uppercase = RecollectWidgetCard(id: withLetters.id.uppercased(), question: "Q", answer: "A", deckName: "D")
    XCTAssertThrowsError(try decoded(snapshot([withLetters, uppercase])))
  }

  func testSnapshotPayloadCapIsCheckedBeforeDecoding() {
    XCTAssertThrowsError(try RecollectWidgetSnapshot.decode(Data(repeating: 32, count: 131_073), activeOwner: owner)) { error in
      XCTAssertTrue(error is WidgetSnapshotError)
    }
  }

  func testAllCardPreviewsAreClippedWithoutBreakingCharacters() throws {
    let long = RecollectWidgetCard(id: card(1).id, question: String(repeating: "👩🏽‍💻", count: 700), answer: String(repeating: "漢", count: 700), deckName: String(repeating: "🌱", count: 200))
    let value = try decoded(snapshot([long], top: long))
    for item in [value.topCard!, value.reviewCards![0]] {
      XCTAssertEqual(item.question, String(repeating: "👩🏽‍💻", count: 500))
      XCTAssertEqual(item.answer, String(repeating: "漢", count: 500))
      XCTAssertEqual(item.deckName, String(repeating: "🌱", count: 100))
    }
  }
}
