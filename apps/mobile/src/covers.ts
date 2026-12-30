import type { motifArt } from './art';

/**
 * Cover definitions. Everything a deck's poster needs is derived here from the
 * deck itself, so changing a colour, a drawing or a keyword restyles the app.
 * `text` must stay readable on both `ground` and `deep` (covers.test.ts checks).
 */
export type CoverPalette = {
  label: string;
  /** Cover and review background. Also the hex stored when someone picks it. */
  ground: string;
  text: string;
  /** Main tint of the drawing. */
  mark: string;
  /** Second tint of the drawing. */
  detail: string;
  /** Darker band behind the review controls. */
  deep: string;
};
export type Motif = keyof typeof motifArt;

/** What is printed on a deck's colour. Covers look the same in light and dark. */
export const ink = '#111111';
export const white = '#FFFFFF';
export const palettes = {
  red: {
    label: 'Red',
    ground: '#CF3319',
    text: white,
    mark: '#FFB9A6',
    detail: '#8E1D0B',
    deep: '#8E1D0B',
  },
  orange: {
    label: 'Orange',
    ground: '#F78A1D',
    text: ink,
    mark: '#7A1F0A',
    detail: '#FFE3BD',
    deep: '#E27508',
  },
  yellow: {
    label: 'Yellow',
    ground: '#FFC629',
    text: ink,
    mark: '#E4512B',
    detail: '#A32D10',
    deep: '#F0B000',
  },
  green: {
    label: 'Green',
    ground: '#14532F',
    text: white,
    mark: '#9BE0B4',
    detail: '#3F9C64',
    deep: '#0C3A20',
  },
  teal: {
    label: 'Teal',
    ground: '#0B6B6B',
    text: white,
    mark: '#A5E8DF',
    detail: '#38A39B',
    deep: '#064B4B',
  },
  sky: {
    label: 'Sky',
    ground: '#93D2F5',
    text: ink,
    mark: '#1D47C9',
    detail: '#F4FBFF',
    deep: '#6FBCE8',
  },
  blue: {
    label: 'Blue',
    ground: '#1D47C9',
    text: white,
    mark: '#A9C1FF',
    detail: '#6E92F5',
    deep: '#122E8C',
  },
  violet: {
    label: 'Violet',
    ground: '#5A2A8C',
    text: white,
    mark: '#DDBBFF',
    detail: '#9D67D6',
    deep: '#3D1965',
  },
  pink: {
    label: 'Pink',
    ground: '#F7B6C8',
    text: ink,
    mark: '#A3173F',
    detail: '#E0557F',
    deep: '#EE93AD',
  },
  stone: {
    label: 'Stone',
    ground: '#E6E6E3',
    text: ink,
    mark: ink,
    detail: '#CF3319',
    deep: '#CFCFCB',
  },
} satisfies Record<string, CoverPalette>;
/** The page a finished session lands on. Every palette stands out against it. */
export const closing: CoverPalette = {
  label: 'Ink',
  ground: ink,
  text: white,
  mark: white,
  detail: '#8A8A8A',
  deep: ink,
};
/** Whether a palette is deep enough to carry white, for the status bar and buttons on it. */
export const isDeep = (palette: CoverPalette) => palette.text === white;
type PaletteName = keyof typeof palettes;
const paletteNames = Object.keys(palettes) as PaletteName[];

/** The colour every deck used to start with. It says nothing about the deck. */
const UNCHOSEN = '#E7ED9B';
/** Earlier pastel choices whose nearest hue would be misleading. */
const legacyColors: Record<string, PaletteName> = {
  '#DDD9E8': 'violet',
  '#EFD4C5': 'orange',
  '#D8E2CD': 'green',
};
/** Palettes a deck can be given, with the hue each one answers to. Stone is only ever chosen. */
const automaticPalettes: { name: PaletteName; hue: number }[] = [
  { name: 'red', hue: 10 },
  { name: 'yellow', hue: 46 },
  { name: 'blue', hue: 226 },
  { name: 'pink', hue: 344 },
  { name: 'green', hue: 134 },
  { name: 'violet', hue: 276 },
  { name: 'orange', hue: 32 },
  { name: 'teal', hue: 178 },
  { name: 'sky', hue: 202 },
];
const automaticMotifs: Motif[] = ['moons', 'petals', 'steps', 'rings', 'waves', 'tiles', 'arches'];

/** Drawings with a flat base, which rest on the review controls. The rest float. */
export const standingMotifs = new Set<Motif>([
  'arches',
  'bars',
  'books',
  'column',
  'moons',
  'peaks',
  'rings',
  'rising',
  'sprout',
  'steps',
  'tower',
]);

/** Stored as the deck's icon, so older app versions and shared copies still show it. */
export const AUTOMATIC_ICON = '📚';
export const artChoices: { icon: string; label: string; motif: Motif | null }[] = [
  { icon: AUTOMATIC_ICON, label: 'Automatic', motif: null },
  { icon: '☀️', label: 'Sun', motif: 'sun' },
  { icon: '🌍', label: 'Globe', motif: 'globe' },
  { icon: '🌱', label: 'Sprout', motif: 'sprout' },
  { icon: '☕', label: 'Cup', motif: 'cup' },
  { icon: '✈️', label: 'Plane', motif: 'plane' },
  { icon: '🎨', label: 'Frame', motif: 'frame' },
  { icon: '🎵', label: 'Music', motif: 'note' },
  { icon: '💬', label: 'Speech', motif: 'bubbles' },
  { icon: '🏛️', label: 'Column', motif: 'column' },
  { icon: '📖', label: 'Books', motif: 'books' },
  { icon: '✒️', label: 'Pen', motif: 'nib' },
  { icon: '🧮', label: 'Maths', motif: 'sum' },
  { icon: '📊', label: 'Chart', motif: 'bars' },
  { icon: '💻', label: 'Screen', motif: 'screen' },
  { icon: '💡', label: 'Light bulb', motif: 'bulb' },
  { icon: '⚡', label: 'Bolt', motif: 'bolt' },
  { icon: '⚛️', label: 'Atom', motif: 'atom' },
  { icon: '⚗️', label: 'Flask', motif: 'flask' },
  { icon: '🧬', label: 'Helix', motif: 'helix' },
  { icon: '❤️', label: 'Heart', motif: 'heart' },
  { icon: '🪐', label: 'Planet', motif: 'planet' },
  { icon: '⛰️', label: 'Mountains', motif: 'peaks' },
  { icon: '🚗', label: 'Car', motif: 'car' },
  { icon: '🧠', label: 'Rings', motif: 'rings' },
];
const iconMotifs: Record<string, Motif> = {
  ...Object.fromEntries(
    artChoices.flatMap((choice) => (choice.motif ? [[plain(choice.icon), choice.motif]] : [])),
  ),
  '🇮🇹': 'arches',
  '🇪🇸': 'sun',
  '🇫🇷': 'tower',
  '🇯🇵': 'rising',
  '🌐': 'globe',
  '🌎': 'globe',
  '🌏': 'globe',
  '💭': 'bubbles',
};

/** Whole words, or word beginnings when they end in `*`. The first match in the name wins. */
const keywords: Partial<Record<Motif, string>> = {
  arches: 'ital* rome roman* architect* latin',
  sun: 'spanish spain summer weather portug* brazil*',
  tower: 'french france paris',
  rising: 'japan* kanji hiragana katakana jlpt',
  globe: 'world geograph* capital* countr* flags map* continent* internet network*',
  ribs: 'anatom* skeleton bone* physiolog*',
  heart: 'medic* cardio* health nurs* mcat',
  cup: 'coffee espresso barista tea cafe drink* cocktail* wine',
  frame: 'art paint* design museum* photograph*',
  sprout: 'plant* garden* botan* biolog* ecolog* nature cell cells tree* flower*',
  atom: 'physic* quantum atom* nuclear science',
  bolt: 'electr* energy force*',
  flask: 'chemi* organic lab',
  planet: 'space planet* astronom* solar star stars cosm*',
  note: 'music* piano guitar chord* song* jazz',
  bubbles:
    'german* korean chinese mandarin arabic english language* vocab* phras* verb* convers* slang argu* debat*',
  bars: 'statistic* data econom* financ* business market* account* invest*',
  books: 'literat* book* novel* author* read* shakespeare',
  nib: 'writ* poet* poem* grammar gre essay*',
  screen:
    'code coding program* javascript typescript python java react sql comput* software algorithm* web linux',
  plane: 'travel* flight* aviat* airport* trip',
  helix: 'dna gene genes genetic* molecul*',
  bulb: 'idea* philosoph* psycholog* trivia jeopardy invent*',
  car: 'car cars driv* engine* automo* vehicle* traffic',
  peaks: 'mountain* geolog* hik* climb* earth',
  column: 'histor* law legal greek greece politic* civic* government myth*',
  sum: 'math* algebra calcul* geometr* arithmetic number* equation* multiplic*',
};
const keywordList = (Object.entries(keywords) as [Motif, string][]).flatMap(([motif, words]) =>
  words
    .split(' ')
    .map((word) => ({ motif, prefix: word.endsWith('*'), word: word.replace('*', '') })),
);

function plain(icon: string) {
  // Emoji may arrive with or without the variation selector.
  return icon.replace(/\uFE0F/g, '').trim();
}
function hash(text: string) {
  let value = 0;
  for (const character of text) value = (value * 31 + character.charCodeAt(0)) | 0;
  return value >>> 0;
}
function channels(color: string) {
  return [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)) as [number, number, number];
}
function hue(color: string): number | null {
  if (!/^#[a-f0-9]{6}$/i.test(color)) return null;
  const [r, g, b] = channels(color);
  const high = Math.max(r, g, b);
  const spread = high - Math.min(r, g, b);
  if (spread < 16) return null;
  const sector =
    high === r
      ? ((g - b) / spread + 6) % 6
      : high === g
        ? (b - r) / spread + 2
        : (r - g) / spread + 4;
  return sector * 60;
}

function paletteFor(color: string | null | undefined, id: string): CoverPalette {
  const stored = (color ?? '').toUpperCase();
  const exact = paletteNames.find((name) => palettes[name].ground === stored);
  if (exact) return palettes[exact];
  const legacy = legacyColors[stored];
  if (legacy) return palettes[legacy];
  const target = stored === UNCHOSEN ? null : hue(stored);
  if (target === null)
    return palettes[automaticPalettes[hash(id) % automaticPalettes.length]!.name];
  // Any other stored colour keeps its family, in a tone that carries poster type.
  const distance = (palette: { hue: number }) => {
    const gap = Math.abs(palette.hue - target);
    return Math.min(gap, 360 - gap);
  };
  return palettes[
    automaticPalettes.reduce((best, palette) =>
      distance(palette) < distance(best) ? palette : best,
    ).name
  ];
}

function motifFromName(name: string): Motif | null {
  const words = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/);
  for (const word of words) {
    const found = keywordList.find((entry) =>
      entry.prefix ? word.startsWith(entry.word) : word === entry.word,
    );
    if (found) return found.motif;
  }
  return null;
}
function isEmoji(icon: string) {
  const point = icon.codePointAt(0) ?? 0;
  return (
    point >= 0x1f000 || (point >= 0x2600 && point <= 0x27bf) || (point >= 0x2b00 && point <= 0x2bff)
  );
}

export type CoverSource = {
  id: string;
  name: string;
  color?: string | null;
  icon?: string | null;
};
export type Cover = { palette: CoverPalette; motif: Motif | null; emoji: string | null };

/** The same deck always gets the same cover, on every device. */
export function coverFor({ id, name, color, icon }: CoverSource): Cover {
  const palette = paletteFor(color, id);
  const chosen = plain(icon ?? '');
  const known = iconMotifs[chosen];
  if (known) return { palette, motif: known, emoji: null };
  if (chosen !== plain(AUTOMATIC_ICON) && isEmoji(chosen))
    return { palette, motif: null, emoji: icon!.trim() };
  return {
    palette,
    motif: motifFromName(name) ?? automaticMotifs[hash(id + '.') % automaticMotifs.length]!,
    emoji: null,
  };
}

/** Relative luminance contrast, 1 to 21. */
export function contrast(first: string, second: string) {
  const luminance = (color: string) => {
    const [r, g, b] = channels(color).map((value) => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [low, high] = [luminance(first), luminance(second)].sort((a, b) => a - b) as [
    number,
    number,
  ];
  return (high + 0.05) / (low + 0.05);
}
