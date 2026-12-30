import AppIntents
import SwiftUI
import WidgetKit

private struct ReviewEntry: TimelineEntry {
  let date: Date
  let snapshot: RecollectWidgetSnapshot?
  /// The front card, then the ones waiting behind it.
  let pile: [RecollectWidgetCard]
  let revealed: Bool

  init(date: Date, snapshot: RecollectWidgetSnapshot?, turn: RecollectWidgetTurn? = nil) {
    self.date = date
    self.snapshot = snapshot
    pile = snapshot?.pile(for: date, turn: turn) ?? []
    revealed = pile.first.map { snapshot!.isRevealed($0, on: date, turn: turn) } ?? false
  }
}

private struct ReviewProvider: TimelineProvider {
  func placeholder(in context: Context) -> ReviewEntry { ReviewEntry(date: Date(), snapshot: nil) }
  func getSnapshot(in context: Context, completion: @escaping (ReviewEntry) -> Void) {
    completion(ReviewEntry(date: Date(), snapshot: RecollectWidgetStore.read(), turn: RecollectWidgetStore.turn()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<ReviewEntry>) -> Void) {
    let snapshot = RecollectWidgetStore.read()
    let turn = RecollectWidgetStore.turn()
    let entries = RecollectWidgetSchedule.dates(startingAt: Date()).map {
      ReviewEntry(date: $0, snapshot: snapshot, turn: turn)
    }
    completion(Timeline(entries: entries, policy: .atEnd))
  }
}

// MARK: - Taps

struct RevealAnswerIntent: AppIntent {
  static let title: LocalizedStringResource = "Show or Hide the Answer"
  static let isDiscoverable = false
  static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication
  @Parameter(title: "Card") var cardId: String

  init() {}
  init(cardId: String) { self.cardId = cardId }
  func perform() async throws -> some IntentResult {
    RecollectWidgetStore.updateTurn { $0.revealedId = $0.revealedId == cardId ? nil : cardId }
    return .result()
  }
}

struct DealNextCardIntent: AppIntent {
  static let title: LocalizedStringResource = "Show Another Card"
  static let isDiscoverable = false
  static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  func perform() async throws -> some IntentResult {
    RecollectWidgetStore.updateTurn {
      $0.dealt += 1
      $0.revealedId = nil
    }
    return .result()
  }
}

// MARK: - Drawing

/// Drawings and type copied from the app by plugins/withRecollectWidget.cjs.
private enum Shelf {
  enum Cut: String {
    case poster = "ArchivoPoster-ExtraBold"
    case answer = "ArchivoAnswer-ExtraBold"
  }

  static func drawing(_ motif: String, layer: String) -> UIImage? {
    Bundle.main.url(forResource: "\(motif)-\(layer)", withExtension: "png", subdirectory: "Shelf")
      .flatMap { UIImage(contentsOfFile: $0.path) }
  }

  static func font(_ cut: Cut, _ size: CGFloat) -> UIFont {
    UIFont(name: cut.rawValue, size: size) ?? .systemFont(ofSize: size, weight: .heavy, width: .condensed)
  }

  /// The largest size at which the text fits without breaking a word, or nil when even `min` is too big.
  static func fit(_ text: String, _ cut: Cut, width: CGFloat, height: CGFloat,
                  sizes: ClosedRange<CGFloat>) -> (size: CGFloat, height: CGFloat)? {
    // Chinese, Japanese and Korean lines can break after any character.
    let words = text.split(whereSeparator: \.isWhitespace).map(String.init)
      .filter { $0.unicodeScalars.allSatisfy { $0.value < 0x2E80 } }
    for size in stride(from: sizes.upperBound, through: sizes.lowerBound, by: -1) {
      let attributes = [NSAttributedString.Key.font: font(cut, size)]
      let used = (text as NSString).boundingRect(with: CGSize(width: width, height: .greatestFiniteMagnitude),
        options: .usesLineFragmentOrigin, attributes: attributes, context: nil).height.rounded(.up)
      if used <= height, words.allSatisfy({ ($0 as NSString).size(withAttributes: attributes).width <= width }) {
        return (size, used)
      }
    }
    return nil
  }
}

private extension Color {
  init(hex: String) {
    let rgb = RecollectWidgetCover.rgb(hex) ?? 0
    self.init(red: Double(rgb >> 16 & 0xFF) / 255, green: Double(rgb >> 8 & 0xFF) / 255, blue: Double(rgb & 0xFF) / 255)
  }
}

/// The cover's colours. `bare` is for places where the system removes the background and flattens
/// every colour (tinted and clear Home Screens, StandBy), so only opacity can tell shapes apart.
private struct Ink {
  let ground, deep, text, mark, detail: Color

  init(_ cover: RecollectWidgetCover, bare: Bool) {
    ground = bare ? .clear : Color(hex: cover.ground)
    deep = bare ? .white.opacity(0.2) : Color(hex: cover.deep)
    text = bare ? .white : Color(hex: cover.text)
    mark = bare ? .white.opacity(0.45) : Color(hex: cover.mark)
    detail = bare ? .white : Color(hex: cover.detail)
  }
}

/// A cover's drawing, always 100:60.
private struct CoverArt: View {
  let cover: RecollectWidgetCover
  let ink: Ink
  let height: CGFloat

  var body: some View {
    Group {
      if let emoji = cover.emoji {
        Text(emoji).font(.system(size: height * 0.56))
          .frame(width: height, height: height)
          .background(ink.deep, in: Circle())
          .padding(.bottom, height * 0.08)
      } else {
        // A drawing newer than this binary falls back to the standard one.
        let motif = cover.motif.flatMap { Shelf.drawing($0, layer: "mark") == nil ? nil : $0 } ?? "moons"
        ZStack {
          layer(motif, "mark", ink.mark)
          layer(motif, "detail", ink.detail)
        }
        .frame(width: height / 0.6, height: height)
        .widgetAccentable()
      }
    }
    .accessibilityHidden(true)
  }

  @ViewBuilder private func layer(_ motif: String, _ name: String, _ color: Color) -> some View {
    if let image = Shelf.drawing(motif, layer: name) {
      Image(uiImage: image).resizable().renderingMode(.template).foregroundStyle(color)
    }
  }
}

/// The count on a cover's corner, as in the app. A tick when nothing is due.
private struct DueBadge: View {
  let count: Int
  let bare: Bool

  var body: some View {
    Group {
      if count > 0 {
        Text(count > 99 ? "99+" : "\(count)").font(Font(Shelf.font(.answer, 17)))
      } else {
        Image(systemName: "checkmark").font(.system(size: 13, weight: .black))
      }
    }
    .foregroundStyle(.white)
    .padding(.horizontal, 7)
    .frame(minWidth: 32, minHeight: 32)
    .background(bare ? .white.opacity(0.25) : Color(hex: "#111111"), in: Capsule())
    .overlay(Capsule().strokeBorder(.white, lineWidth: 2.5))
    .fixedSize()
    .accessibilityLabel(count > 0 ? "\(count) due" : "Nothing due")
  }
}

/// The question on its deck's poster. The answer is a sheet tucked under it, whose edge shows until it is pulled up.
private struct FrontCard: View {
  let headline: String
  let card: RecollectWidgetCard?
  let cover: RecollectWidgetCover
  let revealed: Bool
  let bare: Bool
  let scale: Scale
  let size: CGSize

  struct Scale {
    let headline: CGFloat
    let answer: CGFloat
    /// Without it the card is small, and the count lies on its lower corner.
    let deckName: Bool
  }

  private static let lip: CGFloat = 15
  private static let pad: CGFloat = 15

  private var ink: Ink { Ink(cover, bare: bare) }
  private var width: CGFloat { size.width - Self.pad * 2 }

  /// The drawing gives way before the question gets small.
  private func poster(_ space: CGFloat) -> (size: CGFloat, height: CGFloat, art: CGFloat) {
    for (share, smallest) in [(0.44, 26.0), (0.3, 20.0)] as [(CGFloat, CGFloat)] {
      if let fit = Shelf.fit(headline, .poster, width: width, height: space * (1 - share) - 6,
                             sizes: smallest...scale.headline) {
        return (fit.size, fit.height, min(space - fit.height - 6, width * 0.6))
      }
    }
    let room = scale.deckName ? space : space - 20
    let fit = Shelf.fit(headline, .poster, width: width, height: room, sizes: 14...24)
    return (fit?.size ?? 14, fit?.height ?? room, 0)
  }

  var body: some View {
    let lip = card == nil ? 0 : Self.lip
    let space = size.height - Self.pad - lip
    let open = Shelf.fit(headline, .poster, width: width, height: size.height * 0.36, sizes: 13...scale.answer * 0.8)
    let closed = poster(space)
    let question = revealed ? (size: open?.size ?? 13, height: open?.height ?? size.height * 0.36)
      : (size: closed.size, height: closed.height)
    let sheet = revealed ? size.height - Self.pad - question.height - 9 : lip

    ZStack(alignment: .bottom) {
      ink.ground
      if !revealed {
        if closed.art > 0 {
          CoverArt(cover: cover, ink: ink, height: closed.art)
            .frame(maxWidth: .infinity, alignment: scale.deckName ? .trailing : .leading)
            .padding(.horizontal, Self.pad)
            .padding(.bottom, lip)
        }
        if scale.deckName, let card, closed.art > 0 {
          Text(card.deckName)
            .font(.system(size: 13, weight: .semibold))
            .lineLimit(2)
            .foregroundStyle(ink.text.opacity(0.85))
            .privacySensitive()
            .frame(width: max(0, width - closed.art / 0.6 - 8), alignment: .leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Self.pad)
            .padding(.bottom, lip + 10)
        }
      }
      Text(headline)
        .font(Font(Shelf.font(.poster, question.size)))
        .minimumScaleFactor(0.9)
        .foregroundStyle(ink.text)
        .privacySensitive()
        .frame(width: width, height: question.height, alignment: .topLeading)
        .padding(.top, Self.pad)
        .frame(maxHeight: .infinity, alignment: .top)
      if let card { answerSheet(card, height: sheet) }
    }
    .frame(width: size.width, height: size.height)
  }

  private func answerSheet(_ card: RecollectWidgetCard, height: CGFloat) -> some View {
    let space = height - 24
    let fit = Shelf.fit(card.answer, .answer, width: width, height: space, sizes: 13...scale.answer)
    return ZStack(alignment: .top) {
      UnevenRoundedRectangle(topLeadingRadius: 10, topTrailingRadius: 10, style: .continuous)
        .fill(bare ? .white.opacity(0.22) : Color(.systemBackground))
      Capsule().fill(bare ? .white : Color(.tertiaryLabel)).frame(width: 30, height: 4).padding(.top, 6)
      if revealed {
        Text(card.answer)
          .font(Font(Shelf.font(.answer, fit?.size ?? 13)))
          .minimumScaleFactor(0.9)
          .foregroundStyle(bare ? .white : Color(.label))
          .privacySensitive()
          .frame(width: width, height: max(0, space), alignment: .topLeading)
          .padding(.top, 16)
          .transition(.push(from: .bottom))
      }
    }
    .frame(height: height)
  }
}

/// Edges of the cards waiting behind the front one, fanned out to the right.
private struct Pile: View {
  let covers: [RecollectWidgetCover]
  let bare: Bool
  let width: CGFloat
  let height: CGFloat

  var body: some View {
    let step = width / CGFloat(covers.count)
    if bare {
      HStack(spacing: 2) {
        ForEach(covers.indices, id: \.self) { index in
          Color.white.opacity(0.24 - Double(index) * 0.1)
        }
      }
      .frame(width: width, height: height)
    } else {
      ZStack(alignment: .trailing) {
        ForEach(covers.indices.reversed(), id: \.self) { index in
          let cover = covers[index]
          ZStack(alignment: .bottomTrailing) {
            Color(hex: cover.ground)
            CoverArt(cover: cover, ink: Ink(cover, bare: false), height: height * 0.36)
              .padding(.bottom, height * 0.16)
              .padding(.trailing, 4)
          }
          .frame(width: height, height: height * 1.16)
          .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
          .compositingGroup()
          .shadow(color: .black.opacity(0.28), radius: 4, x: 1)
          .rotationEffect(.degrees(Double(index + 1) * 2.4), anchor: .bottomTrailing)
          .offset(x: -step * CGFloat(covers.count - 1 - index))
        }
      }
      .frame(width: width, height: height, alignment: .trailing)
    }
  }
}

/// Today's bars from the app, on the deck's darker colour.
private struct Week: View {
  let counts: [Int]
  let date: Date
  let ink: Ink

  var body: some View {
    let most = CGFloat(max(counts.max() ?? 0, 1))
    let calendar = Calendar.current
    HStack(alignment: .bottom, spacing: 5) {
      ForEach(counts.indices, id: \.self) { index in
        let day = calendar.date(byAdding: .day, value: index, to: date) ?? date
        VStack(spacing: 3) {
          if counts[index] > 0 {
            Text("\(counts[index])").font(Font(Shelf.font(.answer, 13))).lineLimit(1).minimumScaleFactor(0.6)
          }
          RoundedRectangle(cornerRadius: 4, style: .continuous)
            .fill(index == 0 ? ink.text : ink.text.opacity(0.4))
            .frame(height: max(4, 30 * CGFloat(counts[index]) / most))
          Text(day, format: .dateTime.weekday(.narrow))
            .font(.system(size: 11, weight: index == 0 ? .heavy : .medium))
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(day, format: .dateTime.weekday(.wide)))
        .accessibilityValue("\(counts[index]) due")
      }
    }
    .foregroundStyle(ink.text)
  }
}

private struct ReviewWidgetView: View {
  @Environment(\.redactionReasons) private var redaction
  @Environment(\.showsWidgetContainerBackground) private var showsBackground
  @Environment(\.widgetRenderingMode) private var renderingMode
  @Environment(\.widgetFamily) private var family
  let entry: ReviewEntry

  var body: some View {
    // Future timeline entries may have been produced before a sign-out/account switch.
    // Recheck ownership whenever WidgetKit renders one, in addition to clearing/reloading.
    let snapshot = entry.snapshot.flatMap {
      RecollectWidgetStore.isCurrentOwner($0.ownerId) ? $0 : nil
    }
    let concealed = redaction.contains(.privacy)
    let pile = snapshot == nil ? [] : entry.pile
    let card = pile.first
    ReviewPile(
      headline: card?.question ?? (snapshot == nil ? "Sign in to start" : "Pick a first deck"),
      card: card,
      // Covers hint at their decks' subjects, so they are hidden along with the question.
      covers: covers(concealed ? [] : pile, blank: snapshot != nil && card == nil),
      revealed: entry.revealed && !concealed,
      canDeal: pile.count > 1,
      dueCount: card == nil ? nil : snapshot?.dueCount(for: entry.date),
      week: snapshot?.upcoming(from: entry.date),
      date: entry.date,
      family: family,
      bare: !showsBackground || renderingMode != .fullColor)
      .widgetURL(URL(string: card.map { "cognitioncurator://review/\($0.id)" } ?? "cognitioncurator://review"))
  }

  /// The front cover and the next two cards'.
  private func covers(_ pile: [RecollectWidgetCard], blank: Bool) -> [RecollectWidgetCover] {
    guard !pile.isEmpty else { return blank ? [.blank, .spare, .standard] : [.standard, .blank, .spare] }
    return (0..<3).reduce(into: []) { covers, index in
      let cover = pile[index % pile.count].cover ?? .standard
      covers.append(cover.ground == covers.last?.ground ? cover.shaded : cover)
    }
  }
}

private struct ReviewPile: View {
  let headline: String
  let card: RecollectWidgetCard?
  let covers: [RecollectWidgetCover]
  let revealed: Bool
  let canDeal: Bool
  let dueCount: Int?
  let week: [Int]?
  let date: Date
  let family: WidgetFamily
  let bare: Bool

  private var hasControls: Bool { family == .systemLarge && card != nil }
  private var scale: FrontCard.Scale {
    switch family {
    case .systemSmall: return .init(headline: 40, answer: 30, deckName: false)
    case .systemLarge: return .init(headline: 64, answer: 44, deckName: true)
    default: return .init(headline: 46, answer: 34, deckName: true)
    }
  }

  var body: some View {
    let small = family == .systemSmall
    let ink = Ink(covers[0], bare: bare)
    GeometryReader { geometry in
      let shelf: CGFloat = hasControls ? 92 : 0
      let height = geometry.size.height - shelf
      let edges: CGFloat = small ? 18 : 64
      let front = CGSize(width: geometry.size.width - edges, height: height)
      VStack(spacing: 0) {
        ZStack(alignment: .leading) {
          pile(width: edges, height: height).frame(maxWidth: .infinity, alignment: .trailing)
          frontCard(front)
        }
        .overlay(alignment: small ? .bottomTrailing : .topTrailing) {
          // On a small card the count would cover the answer.
          if let dueCount, !(small && revealed) { DueBadge(count: dueCount, bare: bare).padding(small ? 10 : 14) }
        }
        .frame(height: height)
        .clipped()
        if shelf > 0 { controls(ink).frame(height: shelf) }
      }
    }
    .containerBackground(for: .widget) { Color(hex: hasControls ? covers[0].deep : covers.last!.ground) }
  }

  @ViewBuilder private func pile(width: CGFloat, height: CGFloat) -> some View {
    let edges = Pile(covers: Array(covers.dropFirst()), bare: bare, width: width, height: height)
    if canDeal, family != .systemSmall {
      Button(intent: DealNextCardIntent()) { edges.contentShape(Rectangle()) }
        .buttonStyle(.plain)
        .accessibilityLabel("Another card")
    } else {
      edges.accessibilityHidden(true)
    }
  }

  @ViewBuilder private func frontCard(_ size: CGSize) -> some View {
    let front = FrontCard(headline: headline, card: card, cover: covers[0], revealed: revealed,
                          bare: bare, scale: scale, size: size)
    ZStack(alignment: .top) {
      front
      if let card {
        // Once the answer is up, only the question puts it back: the answer itself opens the card in the app.
        Button(intent: RevealAnswerIntent(cardId: card.id)) {
          Color.clear.contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .frame(height: revealed ? size.height * 0.4 : size.height)
        .accessibilityLabel(revealed ? "Hide answer" : "Show answer")
      }
    }
    .frame(width: size.width, height: size.height)
    .clipShape(UnevenRoundedRectangle(bottomTrailingRadius: 10, topTrailingRadius: 14, style: .continuous))
    .compositingGroup()
    .shadow(color: .black.opacity(bare ? 0 : 0.3), radius: 5, x: 1)
    .id(card?.id)
    .transition(.push(from: .trailing))
  }

  private func controls(_ ink: Ink) -> some View {
    HStack(spacing: 16) {
      if let week {
        Week(counts: week, date: date, ink: ink)
      } else {
        Text("\(dueCount ?? 0) due")
          .font(Font(Shelf.font(.poster, 34)))
          .foregroundStyle(ink.text)
          .frame(maxWidth: .infinity, alignment: .leading)
      }
      Link(destination: URL(string: "cognitioncurator://review")!) {
        Image(systemName: "play.fill")
          .font(.system(size: 20, weight: .bold))
          .foregroundStyle(bare ? .white : ink.ground)
          .frame(width: 52, height: 52)
          .background(bare ? .white.opacity(0.25) : ink.text, in: Circle())
      }
      .accessibilityLabel("Review")
    }
    .padding(.horizontal, 16)
  }
}

struct CognitionCuratorWidget: Widget {
  // Existing installed widgets identify this kind; do not rename during migration.
  let kind = "CognitionCuratorWidget"
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: ReviewProvider()) { ReviewWidgetView(entry: $0) }
      .configurationDisplayName("Flashcard Review")
      .description("A card a day from your decks. Tap it for the answer.")
      .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
      .contentMarginsDisabled()
  }
}

struct CognitionCuratorWidgetControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "CognitionCuratorWidgetControl", provider: CountProvider()) { count in
      ControlWidgetButton(action: LaunchReviewIntent()) {
        Label(count > 0 ? "\(count) due" : "Study", systemImage: "rectangle.stack.fill")
      }
    }
    .displayName("Review Cards")
    .description("Open Recollect to review flashcards.")
  }

  struct CountProvider: ControlValueProvider {
    var previewValue: Int { 5 }
    func currentValue() async throws -> Int { RecollectWidgetStore.read()?.dueCount ?? 0 }
  }
}

struct LaunchReviewIntent: AppIntent {
  static let title: LocalizedStringResource = "Launch Flashcard Review"
  static let description = IntentDescription("Opens the app to review flashcards")
  static let openAppWhenRun = true
  func perform() async throws -> some IntentResult {
    if let url = URL(string: "cognitioncurator://review") { try await OpenURLIntent(url).perform() }
    return .result()
  }
}

@main
struct CognitionCuratorWidgetBundle: WidgetBundle {
  var body: some Widget {
    CognitionCuratorWidget()
    CognitionCuratorWidgetControl()
  }
}
