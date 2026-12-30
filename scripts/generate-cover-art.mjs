// Original Recollect cover motifs and interface icons, drawn as SVG and exported
// as white, transparent PNGs that the app tints at runtime. Edit a drawing here,
// then run `node scripts/generate-cover-art.mjs` with the optional `sharp` export
// tool available to Node (or SHARP_PATH pointing at it). It also rewrites
// apps/mobile/src/art.ts. The app itself has no SVG dependency.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sharp = createRequire(import.meta.url)(process.env.SHARP_PATH ?? 'sharp');
const output = fileURLToPath(new URL('../apps/mobile/assets/art/', import.meta.url));

const fill = (drawing) => `<g fill="#fff">${drawing}</g>`;
const line = (drawing, width = 5) =>
  `<g fill="none" stroke="#fff" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${drawing}</g>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const ray = (cx, cy, from, to, count, start = 0) =>
  Array.from({ length: count }, (_, index) => {
    const angle = ((start + (360 / count) * index) * Math.PI) / 180;
    const at = (radius) =>
      `${(cx + Math.cos(angle) * radius).toFixed(2)} ${(cy + Math.sin(angle) * radius).toFixed(2)}`;
    return `<path d="M${at(from)}L${at(to)}"/>`;
  }).join('');

/** 100 x 60 drawings. `mark` takes the palette's mark tint and `detail` its second tint. */
const motifs = {
  arches: {
    mark: fill([0, 35, 70].map((x) => `<path d="M${x} 60V30a15 15 0 0 1 30 0v30z"/>`).join('')),
    detail: fill([7, 42, 77].map((x) => `<path d="M${x} 60V32a8 8 0 0 1 16 0v28z"/>`).join('')),
  },
  sun: { mark: fill(dot(50, 30, 17)) + line(ray(50, 30, 24, 27, 8), 5) },
  globe: {
    mark: line(
      '<circle cx="50" cy="30" r="27"/><ellipse cx="50" cy="30" rx="12" ry="27"/><path d="M23 30h54M27 17h46M27 43h46"/>',
      3,
    ),
  },
  ribs: {
    mark: line(
      '<path d="M50 4v52M46 12c-22-5-28 6-24 12M54 12c22-5 28 6 24 12M46 26c-20-4-25 6-21 12M54 26c20-4 25 6 21 12M46 40c-15-3-20 5-17 11M54 40c15-3 20 5 17 11"/>',
    ),
  },
  cup: {
    mark: line(
      '<path d="M24 20h44v18a18 18 0 0 1-18 18h-8a18 18 0 0 1-18-18zM68 25h6a8 8 0 0 1 0 16h-7M38 4v7M54 4v7"/>',
    ),
  },
  frame: {
    mark: '<path fill="#fff" fill-rule="evenodd" d="M24 4h52v52H24zM31 11v38h38V11z"/>',
    detail: fill(dot(50, 30, 12)),
  },
  sprout: {
    mark:
      fill(
        '<path d="M48 36C48 20 38 10 18 9c0 17 10 28 30 27zM52 27c0-14 9-22 28-23 0 15-10 24-28 23z"/>',
      ) + line('<path d="M50 57V30"/>'),
  },
  atom: {
    mark: line(
      [0, 60, 120]
        .map(
          (angle) =>
            `<ellipse cx="50" cy="30" rx="27" ry="10" transform="rotate(${angle} 50 30)"/>`,
        )
        .join(''),
      3.5,
    ),
    detail: fill(dot(50, 30, 5)),
  },
  bolt: { mark: fill('<path d="M58 2L27 34h19l-6 24 33-34H53z"/>') },
  flask: {
    mark: line('<path d="M43 5h14M45 5v17L28 50a4 4 0 0 0 3 6h38a4 4 0 0 0 3-6L55 22V5"/>'),
    detail: fill('<path d="M38 40h24l7 12H31z"/>'),
  },
  planet: {
    mark: fill(dot(50, 30, 18)),
    detail: line(
      '<path d="M31 37c-9 6-14 11-12 13 3 4 20-3 37-15S85 13 82 9c-2-2-9 0-18 5"/>',
      4.5,
    ),
  },
  note: {
    mark:
      fill(
        '<ellipse cx="35" cy="48" rx="10" ry="8"/><ellipse cx="66" cy="43" rx="10" ry="8"/><path d="M40 8l36-5v10l-36 5z"/>',
      ) + line('<path d="M42.500 47V12M73.500 42V8"/>'),
  },
  bubbles: {
    mark: fill(
      '<path d="M22 4h36a9 9 0 0 1 9 9v13a9 9 0 0 1-9 9H36L24 45V35h-2a9 9 0 0 1-9-9V13a9 9 0 0 1 9-9z"/>',
    ),
    detail: fill(
      '<path d="M72 22h7a8 8 0 0 1 8 8v12a8 8 0 0 1-8 8h-1v8l-10-8H54a8 8 0 0 1-8-8v-2h14a12 12 0 0 0 12-12z"/>',
    ),
  },
  bars: {
    mark: fill(
      '<rect x="16" y="34" width="14" height="26"/><rect x="52" y="20" width="14" height="40"/>',
    ),
    detail: fill(
      '<rect x="34" y="10" width="14" height="50"/><rect x="70" y="2" width="14" height="58"/>',
    ),
  },
  books: {
    mark: fill(
      '<rect x="18" y="6" width="14" height="54"/><rect x="52" y="12" width="12" height="48"/>',
    ),
    detail: fill(
      '<rect x="34" y="0" width="16" height="60"/><path d="M66 14.500l11.500-3 10 45-11.500 3.500z"/>',
    ),
  },
  screen: {
    mark: line('<rect x="16" y="5" width="68" height="44" rx="5"/><path d="M38 57h24"/>'),
    detail: line('<path d="M40 19l-9 8 9 8M60 19l9 8-9 8"/>', 5),
  },
  plane: {
    mark: fill('<path d="M12 32L88 4 66 56 48 40z"/>'),
    detail: fill('<path d="M88 4L48 40l-4 18-8-22z"/>'),
  },
  helix: {
    mark: line('<path d="M8 12c22 0 22 36 42 36s20-36 42-36"/>', 6),
    detail: line('<path d="M8 48c22 0 22-36 42-36s20 36 42 36"/>', 6),
  },
  bulb: {
    mark: fill('<path d="M50 2a20 20 0 0 1 11 36.700V44H39v-5.300A20 20 0 0 1 50 2z"/>'),
    detail: fill(
      '<rect x="39" y="47" width="22" height="5" rx="2.500"/><rect x="43" y="55" width="14" height="5" rx="2.500"/>',
    ),
  },
  nib: {
    mark: fill('<path d="M50 60L33 28 41 2h18l8 26z"/>'),
    detail: line('<path d="M50 58V32"/>', 3) + fill(dot(50, 28, 5)),
  },
  car: {
    mark: fill('<path d="M8 44V32l14-3L34 12h28l14 17 16 4v11z"/>'),
    detail: fill(
      dot(28, 46, 10) + dot(73, 46, 10) + '<path d="M39 17h9v12H31zM52 17h8l9 12H52z"/>',
    ),
  },
  tower: {
    mark: '<path fill="#fff" fill-rule="evenodd" d="M48 0h4l4 24 14 36H58a8 8 0 0 0-16 0H30l14-36zM45 32h10l-1-6h-8z"/>',
  },
  rising: {
    mark: fill('<path d="M22 44a28 28 0 0 1 56 0z"/>'),
    detail: fill(
      '<rect x="0" y="48" width="100" height="5"/><rect x="12" y="56" width="76" height="4"/>',
    ),
  },
  peaks: {
    mark: fill('<path d="M0 60L34 8l34 52z"/>'),
    detail: fill('<path d="M44 60l26-38 30 38z"/>'),
  },
  column: {
    mark: fill(
      '<path d="M50 0l36 14v5H14v-5z"/><rect x="22" y="23" width="9" height="28"/><rect x="38" y="23" width="9" height="28"/><rect x="53" y="23" width="9" height="28"/><rect x="69" y="23" width="9" height="28"/><rect x="14" y="54" width="72" height="6"/>',
    ),
  },
  sum: {
    mark: line('<path d="M10 16h22M21 5v22M66 16h24M12 38l18 18M30 38L12 56"/>', 6),
    detail: line('<path d="M66 47h24"/>', 6) + fill(dot(78, 36.5, 3.8) + dot(78, 57, 3)),
  },
  heart: {
    mark: fill(
      '<path d="M50 58C24 42 17 30 17 19A16 16 0 0 1 50 14a16 16 0 0 1 33 5c0 11-7 23-33 39z"/>',
    ),
    detail: line('<path d="M17 32h20l7-12 10 22 7-10h22"/>', 4.5),
  },
  // Abstract sets for subjects without a matching drawing.
  moons: {
    mark: fill('<path d="M0 60a25 25 0 0 1 50 0z"/><path d="M50 30a25 25 0 0 1 50 0z"/>'),
    detail: fill('<path d="M50 60a25 25 0 0 1 50 0z"/><path d="M0 30a25 25 0 0 1 50 0z"/>'),
  },
  petals: {
    mark: fill(
      '<path d="M20 0a30 30 0 0 1 30 30A30 30 0 0 1 20 0zM80 0a30 30 0 0 1-30 30A30 30 0 0 1 80 0z"/><path d="M20 60a30 30 0 0 1 30-30 30 30 0 0 1-30 30zM80 60a30 30 0 0 0-30-30 30 30 0 0 0 30 30z"/>',
    ),
    detail: fill(dot(50, 9, 6) + dot(50, 51, 6) + dot(26, 30, 6) + dot(74, 30, 6)),
  },
  steps: {
    mark: fill('<path d="M0 60V45h25V30h25V15h25V0h25v15H75v15H50v15H25v15z"/>'),
    detail: fill('<path d="M33 60V53h25V38h25V23h17v37z"/>'),
  },
  rings: {
    mark: line('<path d="M6 58a44 44 0 0 1 88 0M34 58a16 16 0 0 1 32 0"/>', 8),
    detail: line('<path d="M20 58a30 30 0 0 1 60 0"/>', 8),
  },
  waves: {
    mark: line(
      '<path d="M4 14q11.500-14 23 0t23 0 23 0 23 0M4 50q11.500-14 23 0t23 0 23 0 23 0"/>',
      8,
    ),
    detail: line('<path d="M4 32q11.500-14 23 0t23 0 23 0 23 0"/>', 8),
  },
  tiles: {
    mark: fill(
      '<path d="M0 0h30v30A30 30 0 0 1 0 0zM35 30h30V0a30 30 0 0 0-30 30zM70 0h30v30A30 30 0 0 1 70 0z"/>',
    ),
    detail: fill(
      '<circle cx="15" cy="47" r="13"/><path d="M35 34h30v26H35z"/><circle cx="85" cy="47" r="13"/>',
    ),
  },
};

/** 24 x 24 interface icons. */
const icons = {
  today: '<rect x="4" y="8" width="16" height="12" rx="2.500"/><path d="M6.500 5h11M9 2.500h6"/>',
  library: '<path d="M5 4v16M10 4v16M14.200 4.800l4.600 14.600"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  progress: '<path d="M5 20v-6M12 20V9M19 20V4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  more: '<g fill="#fff"><circle cx="5" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="19" cy="12" r="1.200"/></g>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  sliders:
    '<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>',
  check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  again: '<path d="M5 12a7 7 0 1 0 2.300-5.200M5 4v4h4"/>',
  expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  hint: '<path d="M9 18h6M10 21h4M8.500 15c-1.800-1.200-3-3-3-5.200a6.500 6.500 0 0 1 13 0c0 2.200-1.200 4-3 5.200z"/>',
  pencil: '<path d="M4 20l1-4.500L16.500 4l3.500 3.500L8.500 19z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  forward: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  spark: '<path d="M12 3l2 6.800L21 12l-7 2.200L12 21l-2-6.800L3 12l7-2.200z"/>',
  people:
    '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 2.500-6 6.500-6s6.500 2 6.500 6M16 5a3.300 3.300 0 0 1 0 6.200M18 14.600c2.300.800 3.500 2.500 3.500 5.400"/>',
  share:
    '<path d="M12 15V3.500M7.500 7.500L12 3l4.500 4.500M5 12v6.500A1.500 1.500 0 0 0 6.500 20h11a1.500 1.500 0 0 0 1.500-1.500V12"/>',
  download: '<path d="M12 4v11.500M7.500 11.500L12 16l4.500-4.500M5 20h14"/>',
  external: '<path d="M7 17L17 7M8.500 7H17v8.500"/>',
  sync: '<path d="M4.500 10A8 8 0 0 1 19 8.500M19.500 4v4.800h-4.800M19.500 14A8 8 0 0 1 5 15.500M4.500 20v-4.800h4.800"/>',
  pause: '<path d="M8.500 5v14M15.500 5v14"/>',
  image:
    '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M4 16.500l5-5 4.500 4.500 2.500-2.500 4 4"/><circle cx="15.500" cy="9.500" r="1"/>',
};

async function write(folder, name, svg, width, height) {
  await mkdir(join(output, folder), { recursive: true });
  await sharp(Buffer.from(svg), { density: 300 })
    .resize(width, height)
    .png({ palette: true, compressionLevel: 9 })
    .toFile(join(output, folder, name + '.png'));
}
const frame = (box, drawing) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box}" width="${box.split(' ')[0]}" height="${box.split(' ')[1]}">${drawing}</svg>`;

for (const [name, layers] of Object.entries(motifs))
  for (const [layer, drawing] of Object.entries(layers))
    await write('motifs', `${name}-${layer}`, frame('100 60', drawing), 1200, 720);
for (const [name, drawing] of Object.entries(icons))
  await write('icons', name, frame('24 24', line(drawing, 2.2)), 96, 96);

const camel = (text) => text.replace(/^./, (letter) => letter.toUpperCase());
const iconImports = Object.keys(icons).map((name) => [name, 'icon' + camel(name)]);
const motifImports = Object.entries(motifs).map(([name, layers]) => [
  name,
  Object.keys(layers).map((layer) => [layer, name + camel(layer)]),
]);
await writeFile(
  fileURLToPath(new URL('../apps/mobile/src/art.ts', import.meta.url)),
  [
    '// Generated by scripts/generate-cover-art.mjs. Edit the drawings there.',
    ...iconImports.map(([name, id]) => `import ${id} from '../assets/art/icons/${name}.png';`),
    ...motifImports.flatMap(([name, layers]) =>
      layers.map(([layer, id]) => `import ${id} from '../assets/art/motifs/${name}-${layer}.png';`),
    ),
    '',
    'export const iconArt = {',
    ...iconImports.map(([name, id]) => `  ${name}: ${id},`),
    '};',
    '',
    '/** Each motif is a 100 x 60 drawing in one or two tintable layers. */',
    'export const motifArt = {',
    ...motifImports.map(
      ([name, layers]) =>
        `  ${name}: { ${layers.map(([layer, id]) => `${layer}: ${id}`).join(', ')} },`,
    ),
    '};',
    '',
  ].join('\n'),
);
