/** Approximate advance widths of ArchivoPoster-ExtraBold, in ems. */
const narrow = new Set("iljtfrI.,:;'’!|()[]- ".split(''));
const wide = new Set('mwMW@%—'.split(''));
/** ArchivoAnswer-ExtraBold is this much wider than the poster cut. */
export const ANSWER_WIDTH = 1.15;

function advance(character: string) {
  if (narrow.has(character)) return 0.27;
  if (wide.has(character)) return 0.72;
  const code = character.charCodeAt(0);
  if (code > 0x2e7f) return 1.02;
  if (code > 0x24f) return 0.62;
  return character === character.toUpperCase() && character !== character.toLowerCase()
    ? 0.55
    : 0.46;
}
/** Archivo covers Latin. Other scripts fall back to a system font that needs more leading. */
export function posterLeading(text: string) {
  return /[^\u0000-\u024f\u1e00-\u1eff\u2000-\u20cf]/.test(text) ? 1.24 : 1.02;
}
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
      } else if (used && used + 0.15 + width > room) {
        lines++;
        used = width;
      } else used += (used ? 0.15 : 0) + width;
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
  const longest = Math.max(0, ...breakable(text).map(emWidth));
  let size = Math.max(min, Math.round(max));
  while (size > min) {
    const room = box.width / (size * stretch);
    if (longest <= room && lineCount(text, room) * size * leading <= box.height) break;
    size--;
  }
  const lineHeight = Math.ceil(size * leading);
  return {
    size,
    lineHeight,
    lines: Math.max(1, Math.floor(box.height / lineHeight)),
    used: lineCount(text, box.width / (size * stretch)),
  };
}
