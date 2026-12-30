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

**The Shelf.** Every deck has a real cover, and covers carry the app. Interface chrome is white, ink and one gray surface; colour comes from decks. There are no bordered cards, uppercase mono labels, or decorative patterns.

### Type and colour

Archivo is the only typeface, in three widths: expanded for screen titles, normal for interface text, condensed for covers, questions and large figures. Files, axis values and the licence are in `apps/mobile/assets/fonts`. Fonts load at runtime through the existing Expo font module, so the installed iOS runtime is preserved for OTA delivery. The app icon and native splash are unchanged.

Interface tokens (colours, radii, font roles) are in `apps/mobile/src/brand.ts`. Ink fills mark a selection; blue `#1D47C9` marks the one main action on a page.

### Covers

`apps/mobile/src/covers.ts` holds everything that defines a cover: ten palettes, the drawing each icon and subject keyword maps to, and the choices offered in the cover editor. A cover is derived from the deck, so the same deck looks the same on every device.

- **Colour.** An exact palette colour is used as chosen. Older or shared colours snap to the nearest palette by hue, so any stored colour carries poster type at 4.5:1 or better. Decks with the former default colour get a stable palette from their ID. New decks save the colour that was on screen.
- **Drawing.** A chosen icon wins, then a keyword in the deck's name, then an abstract drawing from the ID. An unfamiliar emoji is part of the deck, so it is drawn at poster size. Icons are still stored as emoji, which keeps shared copies and older app versions compatible.
- **Photo.** The photo fills the lower half and the title stays on the palette colour above it.
- **Title.** `poster-type.ts` picks the largest size that fits without breaking a word, and truncates only at the minimum size.

Drawings and interface icons are SVG sources in `scripts/generate-cover-art.mjs`, exported as white PNGs that the app tints. Run it with the optional `sharp` tool after editing a drawing. All of them are original, decorative and hidden from assistive technology.

### Navigation

Today, Library, Create and Progress are tabs. The account screen, still titled “You”, opens from the avatar on Today. Library has a Discover side for the marketplace; `/marketplace` links open it. A bar with everything due stays docked above the tabs on Today and Library, and hides when nothing is due.

### Welcome and loading

Sign-in shows a shelf of covers running off both edges above one promise and the Apple button. An empty library offers starter subjects as covers: tapping one opens Create with its topic filled in. The launch screen repeats the native splash, so startup reads as one screen, and adds a spinner only after 0.7 seconds.

### Review

Review takes the deck's colour full screen, with a progress segment per card. The question is the tap target; its answer rises under it as a white sheet so both stay visible, and two large rating areas appear with it.

- Tap to show or hide the answer; this never records a rating.
- Swipe right to remember. A scheduled review saves `good` and advances.
- Swipe left when unsure. A scheduled review saves `again` and advances.
- While dragging, a label names the outcome before release. Swipes also work before the answer is shown.
- Practice anytime includes cards that are not due yet. Each response updates the review schedule, just like daily review; missed cards do not repeat in the same session.
- Rating areas show when the card comes back. “Not sure” schedules the next review in 3 days. “I remember” starts at 7 days and grows with repeated recall. Historical v1 review events retain their original scheduling rules when replayed.
- Accessible card actions provide the same choices without gestures.

Short or vertical drags, cancelled gestures, and multiple fingers do not record a response. Saves are guarded against duplicate actions, and a failed save keeps the current card available for retry. Library synchronization preserves the session queue and current face. Reduced motion disables the answer's rise, the tilt and the spring.

There is no scroll responder around the card. Text is sized to the space and bounded without going below the user's text size; the drawing gives way before a question shrinks. “Read in full,” hints, and context open a separate reading view, and the card menu leads to editing. Swipes and ratings are disabled while either is open, and closing it returns to the same card and face.

Each saved response gives an explicit native haptic: one firm impact for remembered, two light impacts 140 ms apart for unsure. Revealing an answer or opening a hint gives a separate selection tick; hiding the answer, reading the full text, and closing reading stay silent. A new interaction cancels any remaining pulse, and feedback stops when review loses focus or the app backgrounds. Device feedback never delays saving, revealing, or advancing.

A small “Remembered” or “Review later” badge floats above the controls for half a second, without moving content or delaying the next card. Reduced motion keeps this cue stationary. There is no saving banner or intermediate saved screen. Cancelled gestures, failed saves, and a session that has already closed produce no confirmation feedback.

The rated card flies off in the direction of its answer while the next one steps forward. The next card is already live underneath, so nothing waits for the movement. If a save fails, the card returns.

### Finishing

A finished session ends on ink, the same colour as the bar that started it. The last deck's colour lifts away, the reviewed decks' posters land back on a shelf, the count ticks up as they settle, and the last lines say when these cards return, read from the schedules just saved. Up to five posters are shown. The way out works from the first frame. The page is `session-complete.tsx`; its numbers come from `session-summary.ts`.

Smaller endings share the gesture (`landing-shelf.tsx`): cards kept after generation land on a shelf in Create, and a deck that was just made or downloaded sets its drawing down once.

### Motion

`motion.tsx` holds every shared movement and its timing, built on React Native's Animated with the native driver. Motion only decorates a state that has already changed. It never holds back a touch, a save or the next screen.

- Covers, buttons and choices give slightly under the finger.
- Covers on Today and Library arrive one after another, once. Search results and later changes simply appear.
- Forecast and progress bars grow from their baseline, and review segments fill.
- The active tab settles, the review bar rises when it returns, checks pop and switches slide.

With Reduce Motion on, everything appears in its final place, and presses dim instead of shrinking. There are no added haptics beyond review's own.

### Forecast

Today shows cards coming due over the next seven days (`forecast.ts`). Overdue cards count today, paused decks are left out, and each card appears once because its date after the next review is not known yet.

In You, Edit profile changes the account name and photo. Photos are cropped to a square, resized to 512 px, and saved as small private JPEGs.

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
