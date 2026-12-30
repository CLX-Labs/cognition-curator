import { createContext } from 'react';
import { DynamicColorIOS, Platform, PlatformColor, type ColorValue } from 'react-native';

/**
 * Interface tokens, each with its light and dark value. The system resolves them
 * where they are drawn, so screens never ask which appearance is on. Deck colours
 * are the same in both and live in covers.ts, with the fixed ink and white that
 * are printed on them.
 */
const ios = Platform.OS === 'ios';
// Android stays light until its interface is chosen.
const adaptive = (light: string, dark: string): ColorValue =>
  ios ? DynamicColorIOS({ light, dark }) : light;

export const colors = {
  /** White; black in the dark, and the system's raised gray inside a sheet. */
  background: ios ? PlatformColor('systemBackground') : '#FFFFFF',
  /** A control lying on a cover. */
  raised: adaptive('#FFFFFF', '#2C2C2E'),
  surface: adaptive('#F0F0ED', '#262628'),
  surfaceStrong: adaptive('#E6E6E3', '#3A3A3C'),
  bar: adaptive('#CFCFCB', '#4C4C4E'),
  ink: adaptive('#111111', '#F5F5F2'),
  muted: adaptive('#555555', '#B4B4AF'),
  faint: adaptive('#757575', '#96968F'),
  /** On a surface filled with ink, which turns light in the dark. */
  onInk: adaptive('#FFFFFF', '#111111'),
  onInkMuted: adaptive('#D0D0D0', '#4A4A4A'),
  /** Text and symbols in the accent colour. */
  accent: adaptive('#1D47C9', '#8FA9FF'),
  /** Filled with the accent colour, under `onFill`. */
  accentFill: adaptive('#1D47C9', '#3F66EC'),
  danger: adaptive('#B42318', '#FF8577'),
  dangerFill: adaptive('#B42318', '#CF3A2C'),
  onFill: '#FFFFFF',
  /** Around a cover, which a shadow cannot lift off a dark page. */
  coverEdge: adaptive('#FFFFFF00', '#FFFFFF2E'),
  /** The launch screen. Matches the native splash in app.config.ts. */
  splash: adaptive('#F7F5F0', '#000000'),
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
