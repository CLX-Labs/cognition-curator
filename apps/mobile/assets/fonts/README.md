# Brand fonts

Archivo is bundled so the app's covers and titles work offline and can be delivered as an Expo update. Copyright and the SIL Open Font License are in `Archivo-LICENSE.txt`.

Each file is a static instance of the official variable font, [`Archivo[wdth,wght].ttf`](https://github.com/google/fonts/tree/main/ofl/archivo) from Google Fonts, cut with fontTools (`fontTools.varLib.instancer`) at these axis values:

| File                       | Width | Weight | Used for                               |
| -------------------------- | ----- | ------ | -------------------------------------- |
| `ArchivoDisplay-ExtraBold` | 115   | 800    | Screen titles                          |
| `ArchivoAnswer-ExtraBold`  | 80    | 800    | Answers, figures, rating labels        |
| `ArchivoPoster-ExtraBold`  | 68    | 800    | Covers, questions, the largest numbers |

`app/_layout.tsx` loads them with the existing Expo font module, and `src/brand.ts` names their roles. Interface text is the system font; a role passed to the shared `Text` component as `fontFamily` uses Archivo. The app needs no native font config plugin; `plugins/withRecollectWidget.cjs` bundles the poster and answer cuts with the iOS widget. Archivo covers Latin and Vietnamese; other scripts fall back to the system font.
