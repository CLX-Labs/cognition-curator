import archivoAnswer from '../assets/fonts/ArchivoAnswer-ExtraBold.ttf';
import archivoDisplay from '../assets/fonts/ArchivoDisplay-ExtraBold.ttf';
import archivoPoster from '../assets/fonts/ArchivoPoster-ExtraBold.ttf';
import { fonts } from './brand';

/** Loaded before the first screen. */
export const appFonts: Record<string, number> = {
  [fonts.display]: archivoDisplay,
  [fonts.answer]: archivoAnswer,
  [fonts.poster]: archivoPoster,
};
