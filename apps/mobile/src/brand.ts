import { createContext } from 'react';

/** Interface tokens. Deck colours live in covers.ts. */
export const colors = {
  background: '#FFFFFF',
  surface: '#F0F0ED',
  surfaceStrong: '#E6E6E3',
  bar: '#CFCFCB',
  line: '#E3E3DF',
  ink: '#111111',
  muted: '#555555',
  faint: '#757575',
  onInk: '#FFFFFF',
  onInkMuted: '#D0D0D0',
  accent: '#1D47C9',
  danger: '#B42318',
};

export const radius = { cover: 10, control: 14, sheet: 28 };
export const gutter = 20;

/**
 * Static Archivo instances; see assets/fonts/README.md. Archivo is for covers,
 * questions, page titles and figures. Everything else is the system font.
 */
export const fonts = {
  /** Wide. Page titles. */
  display: 'ArchivoDisplay-ExtraBold',
  /** Slightly condensed. Answers and figures. */
  answer: 'ArchivoAnswer-ExtraBold',
  /** Condensed. Covers and questions. */
  poster: 'ArchivoPoster-ExtraBold',
};

export const TypographyContext = createContext(false);
