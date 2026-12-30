import archivoAnswer from '../assets/fonts/ArchivoAnswer-ExtraBold.ttf';
import archivoDisplay from '../assets/fonts/ArchivoDisplay-ExtraBold.ttf';
import archivoPoster from '../assets/fonts/ArchivoPoster-ExtraBold.ttf';
import symbolsFilled from '../assets/fonts/MaterialSymbols-Filled.ttf';
import symbolsOutlined from '../assets/fonts/MaterialSymbols-Outlined.ttf';
import { fonts } from './brand';

/** Outlined is only for tabs that are not selected. */
export const symbolFonts = {
  filled: 'MaterialSymbols-Filled',
  outlined: 'MaterialSymbols-Outlined',
};

/** Loaded before the first screen, icons included, so none of them pops in later. */
export const appFonts: Record<string, number> = {
  [fonts.display]: archivoDisplay,
  [fonts.answer]: archivoAnswer,
  [fonts.poster]: archivoPoster,
  [symbolFonts.filled]: symbolsFilled,
  [symbolFonts.outlined]: symbolsOutlined,
};
