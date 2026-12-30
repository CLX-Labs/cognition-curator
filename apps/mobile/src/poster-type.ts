import { DESCENDER } from './descender';

/** Advance widths of ArchivoPoster-ExtraBold in ems, read from the font and rounded up. */
const widths: Record<string, number> = {};
for (const [width, characters] of [
  [0.14, ' '],
  [0.24, "`'’|,.:;ijl"],
  [0.28, '-–I!/\\f'],
  [0.3, 'rt'],
  [0.38, '[](){}*'],
  [0.42, '"“”_z$17svy'],
  [0.46, '02345689?JLabcdeghknopquxF'],
  [0.5, 'ESTZ'],
  [0.56, '#PVY+<=>ABRX^~CDHKNU'],
  [0.6, '&GOQ'],
  [0.68, 'wm'],
  [0.76, 'M@%W—…'],
] as const)
  for (const character of characters) widths[character] = width;
/** Room for rounding and hinting, so a line that just fits here also fits on screen. */
const SAFETY = 1.02;
/** ArchivoAnswer-ExtraBold is this much wider than the poster cut. */
export const ANSWER_WIDTH = 1.17;

function advance(character: string) {
  const known = widths[character] ?? widths[character.normalize('NFD').charAt(0)];
  if (known !== undefined) return known * SAFETY;
  return character.charCodeAt(0) > 0x2e7f ? 1.02 : 0.64;
}
/** Archivo covers Latin. Other scripts fall back to a system font that needs more leading. */
export function posterLeading(text: string) {
  return /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u20cf]/.test(text) ? 1.24 : 1.02;
}
/**
 * Poster lines are set tighter than the font's descenders, which would trim the
 * tail of a g or y on the last line. This draws it without moving anything below.
 */
export function descenderRoom(size: number) {
  const room = Math.ceil(size * DESCENDER);
  return { paddingBottom: room, marginBottom: -room };
}
const SPACE = widths[' ']! * SAFETY;
const emWidth = (word: string) =>
  Array.from(word).reduce((total, character) => total + advance(character), 0);
/** Chinese, Japanese and Korean text can break after any character. */
function breakable(text: string) {
  return text
    .replace(/([\u2e80-\uffef])/g, '$1 ')
    .split(/\s+/)
    .filter(Boolean);
}
function lineCount(text: string, room: number) {
  let lines = 0;
  for (const paragraph of text.split('\n')) {
    let used = 0;
    lines++;
    for (const word of breakable(paragraph)) {
      const width = emWidth(word);
      if (width > room) {
        // Too long for any line: it breaks inside the word.
        lines += Math.ceil(width / room) - (used ? 0 : 1);
        used = width % room;
      } else if (used && used + SPACE + width > room) {
        lines++;
        used = width;
      } else used += (used ? SPACE : 0) + width;
    }
  }
  return lines;
}

/**
 * The largest size at which text fits a box without breaking a word, never below
 * `min`. `lines` is how many lines the box holds at that size, for truncating what
 * does not fit, and `used` is how many the text needs.
 */
export function fitPoster(
  text: string,
  box: { width: number; height: number },
  { max, min, stretch = 1 }: { max: number; min: number; stretch?: number },
) {
  const leading = posterLeading(text);
  const lineHeightAt = (size: number) => Math.ceil(size * leading);
  const longest = Math.max(0, ...breakable(text).map(emWidth));
  let size = Math.max(min, Math.round(max));
  while (size > min) {
    const room = box.width / (size * stretch);
    // Compare whole lines at the height they are drawn, or the last one gets cut off.
    if (longest <= room && lineCount(text, room) * lineHeightAt(size) <= box.height) break;
    size--;
  }
  const lineHeight = lineHeightAt(size);
  return {
    size,
    lineHeight,
    lines: Math.max(1, Math.floor(box.height / lineHeight)),
    used: lineCount(text, box.width / (size * stretch)),
  };
}
