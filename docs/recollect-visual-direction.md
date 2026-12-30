# Recollect: for the curious

The website is **artful and editorial**, with expressive typography and asymmetric layouts. The mobile app follows its own direction, **The Shelf**, described under [Mobile app](#mobile-app).

## Website visual language

- Warm paper, near-black typography, cobalt, and a restrained yellow accent.
- Manrope for bold headlines, labels, body copy, and controls; Instrument Serif for a few large, expressive words. Monospace labels provide quiet navigation and section indexes.
- Thin rules and generous space organize content. The hero pairs oversized type with an original sculptural image presented like a collected object.
- A cobalt practice section makes the actual card interaction the focus. A dark signup section gives the primary next step clear emphasis.
- Motion is limited to hover and focus feedback, with reduced-motion support. No autoplay video, scroll hijacking, or temporary success banners.

| Token            | Value     |
| ---------------- | --------- |
| Paper            | `#f0eee6` |
| Ink              | `#20221e` |
| Muted text       | `#65685f` |
| Cobalt           | `#343ae7` |
| Yellow           | `#e7ed9b` |
| Artwork backdrop | `#ddd9e8` |

## Mobile app

**The Shelf, as a native app.** Every deck has a real cover, and covers carry the app. Everything around them is the system's: its bars, sheets, menus, forms, symbols and type. It is a fun app, not a reading app.

### Rules

- **System first.** Use Expo UI (SwiftUI on iOS, Material 3 on Android) or a system presentation for any control. Draw with React Native only what the system does not have: covers, the review card and its gesture, posters and the session finish.
- **One page, one job.** A page that is not a list is `fixed`: one composition sized to the space between the bars, on every supported phone. Only lists scroll.
- **Show it.** Prefer a number, ring, cover, symbol or colour to a sentence. A page has at most one line of explanation. VoiceOver labels say in words what the picture shows.
- **Required wording stays.** Consent, privacy, legal and destructive wording is complete and unchanged in meaning. It lives in section footers, sheets and system alerts, next to the control it describes.

### Type and colour

Archivo, in three cuts, is for covers and questions (condensed), page titles (expanded) and figures and answers. Interface text is the system font. Files and the licence are in `apps/mobile/assets/fonts`; they load at runtime.

Interface tokens are in `apps/mobile/src/brand.ts`. Chrome is white, ink and one gray surface; blue `#1D47C9` marks the one main action and the current tab. On a deck's colour the main action takes the deck's text colour.

### Light and dark

The app follows the system. **You → Appearance** can hold it on Light or Dark; the choice is kept on the device, not in the account (`appearance.ts`).

- **Tokens carry both values.** Each colour in `brand.ts` is a light and dark pair. Screens read it with `useColors`, or `createStyles` for a style sheet (`theme.ts`), and never ask which appearance is on. On iOS the system resolves the pair where it is drawn. On Android the hook renders the component again, so a review or a draft survives the change. Only the status bar, the navigation theme and the launch image are chosen in code.
- **The dark page is black.** It uses the system background, so sheets come up in the system's raised gray and match the forms beside them.
- **Text and fills differ.** `accent` and `danger` are for words, symbols and lines, and turn lighter in the dark. `accentFill` and `dangerFill` sit under white text (`onFill`) and stay deep. A surface filled with `ink` turns light, so its text is `onInk`, never white.
- **Covers do not change.** What is printed on a deck's colour uses the fixed `ink` and `white` from `covers.ts`. In the dark a hairline (`coverEdge`) keeps deep greens and violets apart from the page, where a shadow cannot.
- **Controls on a pale deck stay legible in the dark.** Round buttons on it keep light glass. The navigation bar's symbols are ink while the deck's colour is behind them, and the system's once the page has scrolled up.
- **The review answer follows the appearance.** The question keeps the deck's colour, and the answer sheet and its controls are white or black.
- **The session finish is ink in both.**

The native splash has a dark version in `app.config.ts`, with the same background as `splash` in `brand.ts`. It follows the system, because it is drawn before the app can read a saved choice.

### Structure

| Piece                                              | File                     | Built with                                           |
| -------------------------------------------------- | ------------------------ | ---------------------------------------------------- |
| Tab bar                                            | `app/(tabs)/_layout.tsx` | expo-router native tabs, with what is due as a badge |
| Navigation bar, toolbar, menus, search             | `header.tsx`             | native stack and `Stack.Toolbar`                     |
| Buttons, segmented control, pull-down menus        | `controls.tsx`           | Expo UI                                              |
| Form pages: account, settings, sharing, publishing | `form.tsx`               | Expo UI `Form`                                       |
| Sheets over a page                                 | `sheet.tsx`              | Expo UI `BottomSheet` with detents                   |
| Sheets that are pages                              | `sheet-routes.ts`        | native stack `modal` and `formSheet`                 |
| Long press on a cover                              | `context-menu.tsx`       | Expo UI `ContextMenu`                                |
| Recall ring and weekly bars                        | `insight-panels.tsx`     | Expo UI `Chart` (Swift Charts)                       |
| Icons                                              | `icon.tsx`               | SF Symbols; Material Symbols on Android              |

Controls are Liquid Glass from iOS 26. From iOS 18.4 the same controls use the bordered styles, and the navigation bar gets a blurred background. SwiftUI islands inside React Native pages ignore safe areas, because React Native has already placed them.

Tests replace these at the module boundary with `test/native-doubles.ts`.

### Android

The same Shelf in Material 3. Screens are shared; a control that differs has an `*.android.tsx` beside the iOS file with the same exports, and types come from the iOS file. Screens do not check the platform.

- **Controls** are Jetpack Compose through `@expo/ui/jetpack-compose`: buttons, segmented buttons, menus, switches, text fields, bottom sheets and dialogs. `ComposeHost` in `compose.android.tsx` seeds Material with the app's blue, and every container has a token, so neither the default purple nor the wallpaper's colours appear.
- **Bars.** The navigation bar is native, outlined at rest and filled when selected. The top app bar (`header.android.tsx`) is drawn in the page, so it is there from the first frame. It takes the deck's colour on a cover, and search opens inside it.
- **Forms** are groups of rows with one rounded outline (`form.android.tsx`).
- **Back.** The system's back leaves search, a sheet or a menu first, then a tab returns to Today. With unsaved edits it asks, as the cross does.
- **Menus** cannot nest in Material, so a named group opens in place of the others. A long press on a cover opens its menu.
- **Haptics** are Android's own confirm, reject and click effects.
- **Icons** are Material Symbols Rounded. `scripts/generate-android-symbols.py` cuts the ones named in `symbols.ts` into a small font for React Native and vector drawables for Compose. Run it after changing an Android name.
- **Launcher and splash.** The adaptive icon is the app icon scaled to the mask, with a single-colour version for themed icons. The splash uses the round-cornered image, because Android crops it to a circle.

`services.ts` says what the platform offers around the app. Android has no Sign in with Apple, token purchases, original iOS library or widget, so those controls are left out and account deletion points to the iPhone app.

### Covers

`apps/mobile/src/covers.ts` holds everything that defines a cover: ten palettes, the drawing each icon and subject keyword maps to, and the choices offered in the cover editor. A cover is derived from the deck, so the same deck looks the same on every device.

- **Colour.** An exact palette colour is used as chosen. Older or shared colours snap to the nearest palette by hue, so any stored colour carries poster type at 4.5:1 or better. Decks with the former default colour get a stable palette from their ID. New decks save the colour that was on screen.
- **Drawing.** A chosen icon wins, then a keyword in the deck's name, then an abstract drawing from the ID. An unfamiliar emoji is part of the deck, so it is drawn at poster size. Icons are still stored as emoji, which keeps shared copies and older app versions compatible.
- **Photo.** The photo fills the lower half and the title stays on the palette colour above it.
- **Title.** `poster-type.ts` picks the largest size that fits without breaking a word, and truncates only at the minimum size.
- **Mark.** A cover has no caption. Its corner carries the number of cards due, or a symbol: paused, saved only on this device, in your library.

Drawings are SVG sources in `scripts/generate-cover-art.mjs`, exported as white PNGs that the app tints. Run it with the optional `sharp` tool after editing a drawing. All of them are original, decorative and hidden from assistive technology.

### Pages

- **Welcome.** Three full-colour pages to swipe: a fan of covers, the swipe gesture, and rests that get longer. The Apple button is on all of them, so there is nothing to skip. Privacy, support and the version are behind one button.
- **Today.** One big cover at a time, the week as bars, one button. An empty library offers starter subjects the same way.
- **Library.** Covers in a grid, or a shelf per category. System search, pull to refresh, long press for a deck's menu. Discover is the other segment.
- **Create.** The topic is typed onto the cover it will become. Where the cards go and how many are two menus; a new topic always starts a new deck. AI permission is asked in a sheet the first time, before anything is sent. Suggestions are cards side by side: tap to keep or leave, pencil to edit.
- **Progress.** A recall ring, four figures as small covers, the weeks as bars. On iOS the range is a glass pill beside the title (`pour-choices.tsx`) that pours into a drop per range; Android keeps its segmented row. Card by card is its own list.
- **Deck.** The cover, two figures, review, and one line per card with the time until it returns.
- **Writing a card.** The question on the deck's colour, the answer on the page, as in review.
- **You.** A system settings page. Sync issues, recovery, AI permission, version and account deletion are pages of their own.

### Review

Review takes the deck's colour full screen, with a progress segment per card. The question is the tap target; its answer rises under it as a sheet so both stay visible, and two rating buttons appear with it.

- Tap to show or hide the answer; this never records a rating.
- Swipe right to remember. A scheduled review saves `good` and advances.
- Swipe left when unsure. A scheduled review saves `again` and advances.
- While dragging, a label names the outcome before release. Swipes also work before the answer is shown.
- Practice anytime includes cards that are not due yet. Each response updates the review schedule, just like daily review; missed cards do not repeat in the same session.
- Rating buttons show when the card comes back. “Not sure” schedules the next review in 3 days. “I remember” starts at 7 days and grows with repeated recall. Historical v1 review events retain their original scheduling rules when replayed.
- Accessible card actions provide the same choices without gestures.

Short or vertical drags, cancelled gestures, and multiple fingers do not record a response. Saves are guarded against duplicate actions, and a failed save keeps the current card available for retry. Library synchronization preserves the session queue and current face. Reduced motion disables the answer's rise, the tilt and the spring.

There is no scroll responder around the card. Text is sized to the space and bounded without going below the user's text size; the drawing gives way before a question shrinks. The whole text, hints and context open in a sheet of the deck's colour. Swipes and ratings are disabled while it is open, and closing it returns to the same card and face.

Each saved response gives an explicit native haptic: one firm impact for remembered, two light impacts 140 ms apart for unsure. Revealing an answer or opening a hint gives a separate selection tick; hiding the answer, reading the full text, and closing reading stay silent. A new interaction cancels any remaining pulse, and feedback stops when review loses focus or the app backgrounds. Device feedback never delays saving, revealing, or advancing.

A small “Remembered” or “Review later” badge floats above the controls for half a second, without moving content or delaying the next card. Reduced motion keeps this cue stationary. The rated card flies off in the direction of its answer while the next one steps forward, already live underneath. If a save fails, the card returns.

### Finishing

A finished session is one fixed page on ink. The last deck's colour lifts away, the reviewed decks' posters land back on a shelf, the count ticks up, and under the shelf the cards wait in small stacks, one for each day they come back. The stacks are read from the schedules just saved. Each has its decks' colours, the number of cards on top and the day below. Up to four fit; later days share the last one.

A session with every card remembered throws a handful of confetti in the covers' colours.

The way out appears after 0.7 seconds (`EXIT_DELAY` in `session-complete.tsx`). A quick second tap on the last “I remember” lands where that button is, and used to close the page before it was seen.

### Motion

`motion.tsx` holds shared movement and its timing, built on React Native's Animated with the native driver. Motion only decorates a state that has already changed. It never holds back a touch, a save or the next screen.

- Covers give under the finger, lean as they pass in the carousel, and arrive one after another once.
- Bars grow from their baseline and review segments fill.
- On iOS, the Progress ring, figures and weeks move to the new range.
- Blank cards are dealt while suggestions are written.

With Reduce Motion on, everything appears in its final place, and presses dim instead of shrinking.

### Widget

The iOS widget is a small pile of the app's cards. In front is a poster with today's question in place of a deck's name, its drawing standing on the edge of a sheet tucked underneath. The next decks' cards fan out behind it, and the count from the cover's corner lies on top, as a tick when nothing is due.

- **Tap the card** and the sheet rises with the answer under the question, as in review. Tap the question to put it back, or the answer to open that card in the app.
- **Tap the pile** (medium and large) and the card behind comes forward. Decks take turns, so the colours change.
- **Large** adds Today's week of bars and a play button on the deck's darker colour.

Nothing on the widget records a review. The answer needs an unlocked device, and it goes back at midnight with the day's new question.

The app sends finished covers and the forecast (`widget-card.ts`), so Swift repeats no palette or keyword. Signed out, the pile is blue; an empty library's is yellow. As in review, the drawing gives way before a question gets small. Covers do not change in the dark, and the answer sheet follows the appearance. Where the system removes the background, as in tinted and clear Home Screens and StandBy, everything is white in a few strengths. The Control Center button uses the Today tab's symbol.

### Forecast

Today shows cards coming due over the next seven days (`forecast.ts`). Overdue cards count today, paused decks are left out, and each card appears once because its date after the next review is not known yet.

### References

App Store screenshots of [Imprint](https://apps.apple.com/app/id1482780647) (courses as colour covers with one-line labels), [Duolingo](https://apps.apple.com/app/id570060128) (one task and one button per page, progress along the top) and [Elevate](https://apps.apple.com/app/id875063456) (one visual on a full-colour page) informed how much each page says. No artwork or layout is copied.

## Website shapes and patterns

Three original geometric motifs bring a collected, printed quality to the website, inspired by [Book of Shapes](https://bookofshapes.com/): **Weave** (cobalt arcs on yellow), **Flow** (curving lines on lilac) and **Orbit** (yellow and paper rings on cobalt). SVG originals and compact retina PNGs live together in `apps/landing/assets/patterns`. The mobile app no longer uses them.

The reference site's [license](https://bookofshapes.com/license) permits use of its generated patterns in products, with exceptions for three named recreations. Recollect's geometry is original; it does not use those recreations or the site's source code.

## References and original art

### Editorial website experiment

The website preview on `enhancement/editorial-website-preview` explores the
[Elaya landing-page showcase](https://x.com/elayadesigns/status/2114049200749175174)
and its [open design reference](https://github.com/elayadesign/ai-design-skills).
The useful principles are a clear promise, one primary next step, a tangible
product demonstration, and a deliberate visual composition. The reference's
fixed font, layout, and motion prescriptions are not project requirements.

The hero now pairs expressive serif typography with an interactive cobalt card
poster. Six original geometric covers present the official starter collection
like small printed books. Each cover opens matching sample cards in the hero;
the artwork is a website study and has not replaced the marketplace's app covers.
The signup remains an availability waitlist until a verified public Apple link
exists. There are no invented testimonials, popularity counts, or learning results.

These changes are isolated to the website preview for visual review. Mobile
adoption follows a selected direction and should keep practice controls quick,
readable and stable. No new animation framework, analytics, or native dependency
is introduced.

The [Promptsites gallery](https://www.promptsites.co/), including its [learning card presentation](https://www.promptsites.co/prompt/bite-sized-courses) and [editorial compositions](https://www.promptsites.co/prompt/prisma-landing), informed the use of depth, type scale, and visual hierarchy. The Recollect layout, copy, code, and hero illustration are original.

The hero asset is `apps/landing/assets/curiosity-sculpture.png`, generated with the **built-in imagegen tool**, on a transparent background. The existing `app-icon.png` is preserved unchanged.

Final image prompt:

> Use case: stylized-concept. Asset type: original 3D hero illustration for Recollect, a friendly flashcard learning app. Create one premium sculptural still life of a small fan of thick, blank, rounded flashcard tiles, playfully suspended in space with a glossy cobalt-blue looping ribbon threading around them and a soft sculptural asterisk. Main tile is buttery yellow, two supporting tiles pale lavender and warm white, one small pistachio-green sphere. Make it feel like an art-directed collectible object: tactile matte paper and rubber, polished blue enamel, a touch of chrome reflection, beautifully soft studio shadows and ambient occlusion. Orthographic three-quarter camera, strong depth and crisp silhouettes, large central composition filling most of a square frame with room around the entire sculpture, all objects fully visible. Isolated on a genuinely transparent background, no floor, no environment. This is an image asset to sit on a lilac webpage, not a screenshot of a website. No words, letters, numbers, logos, devices, people, watermarks, or extra scattered objects. Warm, curious, sophisticated, playful.
