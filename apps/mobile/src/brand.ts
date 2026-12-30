import { createContext } from 'react';

/** Interface tokens. Deck colours live in covers.ts. */
export const colors = {
  background: '#FFFFFF',
  surface: '#EFEFEC',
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

export const radius = { cover: 6, control: 12, action: 14, sheet: 22 };
export const gutter = 20;

/** Static Archivo instances; see assets/fonts/README.md. */
export const fonts = {
  regular: 'Archivo-Regular',
  medium: 'Archivo-Medium',
  bold: 'Archivo-Bold',
  extraBold: 'Archivo-ExtraBold',
  /** Wide. Screen titles. */
  display: 'ArchivoDisplay-ExtraBold',
  /** Slightly condensed. Answers, figures and rating labels. */
  answer: 'ArchivoAnswer-ExtraBold',
  /** Condensed. Covers and questions. */
  poster: 'ArchivoPoster-ExtraBold',
};

export const TypographyContext = createContext(false);
