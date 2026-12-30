# Brand fonts

Archivo is bundled so the app's typography works offline and can be delivered as an Expo update. Copyright and the SIL Open Font License are in `Archivo-LICENSE.txt`.

Each file is a static instance of the official variable font, [`Archivo[wdth,wght].ttf`](https://github.com/google/fonts/tree/main/ofl/archivo) from Google Fonts, cut with fontTools (`fontTools.varLib.instancer`) at these axis values:

| File                       | Width | Weight | Used for                               |
| -------------------------- | ----- | ------ | -------------------------------------- |
| `Archivo-Regular`          | 100   | 400    | Body text                              |
| `Archivo-Medium`           | 100   | 500    | Long answers, quiet labels             |
| `Archivo-Bold`             | 100   | 700    | Labels, buttons, section headings      |
| `Archivo-ExtraBold`        | 100   | 800    | Text that asks for weight 800          |
| `ArchivoDisplay-ExtraBold` | 115   | 800    | Screen titles                          |
| `ArchivoAnswer-ExtraBold`  | 80    | 800    | Answers, figures, rating labels        |
| `ArchivoPoster-ExtraBold`  | 68    | 800    | Covers, questions, the largest numbers |

`app/_layout.tsx` loads them with the existing Expo font module, and `src/brand.ts` names their roles. The shared `Text` component maps `fontWeight` to a file, or uses the role passed as `fontFamily`. No native font config plugin is required. Archivo covers Latin and Vietnamese; other scripts fall back to the system font.
