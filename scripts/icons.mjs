/**
 * Writes src/ui/icons.gen.ts: the drawings of the icons the site uses, taken from Ionicons
 * (interface icons) and Material Design Icons (pictorial glyphs), the same two sets as the
 * phone app. Add a name here and run `npm run icons`.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

import * as mdi from '@mdi/js';

const ICONS = `
add sunny moon expand ribbon options create time help-circle hand-left-outline chatbubbles chatbubbles-outline bookmark-outline bookmark stop-circle-outline cut-outline flame flame-outline flag flag-outline calendar
trash image text contrast list-circle-outline pulse pulse-outline school desktop-outline finger-print-outline create-outline trophy-outline
enter-outline albums albums-outline alert-circle alert-circle-outline arrow-back arrow-forward arrow-redo arrow-undo arrow-up arrow-down book
book-outline bulb bulb-outline calendar-outline checkbox checkbox-outline checkmark checkmark-circle checkmark-circle-outline checkmark-done chevron-back chevron-down
chevron-forward chevron-up close close-circle cloud-done-outline cloud-download-outline cloud-offline-outline copy-outline contrast-outline document-text document-text-outline ellipse-outline
ellipsis-horizontal expand-outline eye-outline eye-off-outline flash-outline flask flask-outline help-circle-outline home home-outline hourglass hourglass-outline image-outline
images-outline information-circle key-outline keypad-outline leaf leaf-outline library library-outline link-outline list list-outline locate-outline
lock-closed-outline log-out-outline menu-outline moon-outline open-outline options-outline pencil-outline phone-portrait-outline play radio-button-on radio-button-off refresh
remove remove-circle remove-circle-outline repeat return-down-back ribbon-outline scan-outline school-outline search search-outline settings-outline share-outline
shield-checkmark-outline shuffle sparkles sparkles-outline stats-chart stats-chart-outline star star-outline stop stopwatch-outline sunny-outline swap-horizontal
sync text-outline time-outline timer-outline trash-outline tv-outline volume-high-outline warning warning-outline water
`.trim().split(/\s+/);

const GLYPHS = `
bullseye-arrow land-plots school molecule flask dna bacteria virus mushroom ladybug bee grass layers-triple sprinkler-variant water weather-partly-cloudy earth greenhouse seed barley
carrot fruit-cherries flower-tulip pine-tree spa microscope sprout tractor egg fish cow food-apple chart-bell-curve function-variant atom leaf map
chart-line human-male-board laptop translate script-text run brain target tree check-bold pencil-outline text-search text-box-search cards-outline book-open-page-variant
book-open-variant fire clipboard-text-outline file-question-outline trophy-outline white-balance-sunny seed-outline notebook-outline bookshelf cards leaf-maple
`.trim().split(/\s+/);

const root = path.join(import.meta.dirname, '..');
const camel = (name) => 'mdi' + name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());

const icons = await Promise.all(
  ICONS.map(async (name) => {
    const svg = await readFile(path.join(root, 'node_modules/ionicons/dist/svg', `${name}.svg`), 'utf8');
    return [name, svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')];
  }),
);
const glyphs = GLYPHS.map((name) => {
  const d = mdi[camel(name)];
  if (!d) throw new Error(`no glyph ${name}`);
  return [name, d];
});

const table = (entries) => entries.map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n');
await writeFile(
  path.join(root, 'src/ui/icons.gen.ts'),
  `// Written by scripts/icons.mjs from Ionicons (MIT) and Material Design Icons (Apache 2.0). Do not edit.
/** Interface icons: what goes inside a 512 × 512 <svg>. */
export const ICONS = {
${table(icons)}
} as const;

/** Pictorial glyphs: one path each, 24 × 24. */
export const GLYPHS = {
${table(glyphs)}
} as const;

export type IconName = keyof typeof ICONS;
export type GlyphName = keyof typeof GLYPHS;
`,
);
console.log(`${icons.length} icons, ${glyphs.length} glyphs`);
