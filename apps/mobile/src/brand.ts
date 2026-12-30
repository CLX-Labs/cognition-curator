import { createContext } from 'react';

/**
 * Interface tokens, each as its light and dark value. theme.ts turns them into
 * colours for the platform; screens read those with `useColors`. Deck colours are
 * the same in both and live in covers.ts, with the fixed ink and white that are
 * printed on them.
 */
export const tokens = {
  /** White; black in the dark. On iOS this is the system background, raised inside a sheet. */
  background: ['#FFFFFF', '#000000'],
  /** A sheet, where the platform does not raise the background itself. */
  sheet: ['#FFFFFF', '#1C1C1E'],
  /** A control lying on a cover. */
  raised: ['#FFFFFF', '#2C2C2E'],
  surface: ['#F0F0ED', '#262628'],
  surfaceStrong: ['#E6E6E3', '#3A3A3C'],
  bar: ['#CFCFCB', '#4C4C4E'],
  ink: ['#111111', '#F5F5F2'],
  muted: ['#555555', '#B4B4AF'],
  faint: ['#757575', '#96968F'],
  /** On a surface filled with ink, which turns light in the dark. */
  onInk: ['#FFFFFF', '#111111'],
  onInkMuted: ['#D0D0D0', '#4A4A4A'],
  /** Text and symbols in the accent colour. */
  accent: ['#1D47C9', '#8FA9FF'],
  /** Filled with the accent colour, under `onFill`. */
  accentFill: ['#1D47C9', '#3F66EC'],
  danger: ['#B42318', '#FF8577'],
  dangerFill: ['#B42318', '#CF3A2C'],
  onFill: ['#FFFFFF', '#FFFFFF'],
  /** Around a cover, which a shadow cannot lift off a dark page. */
  coverEdge: ['#FFFFFF00', '#FFFFFF2E'],
  /** The launch screen. Matches the native splash in app.config.ts. */
  splash: ['#F7F5F0', '#000000'],
} as const satisfies Record<string, readonly [light: string, dark: string]>;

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
