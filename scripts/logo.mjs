/**
 * Makes the logo's light versions from the phone app's drawing (assets/images/logo.svg there):
 * the site's icon, and the mark alone (vine, leaf, seed) as paths for src/ui/components/Logo.tsx.
 *
 *   node scripts/logo.mjs ../Botany/assets/images/logo.svg
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const svg = await readFile(process.argv[2], 'utf8');

/** The drawing is made of very short lines: points closer to the line between their neighbours than this go. */
const TOLERANCE = 0.55;

function simplify(points) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  let far = 0;
  let at = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const d = a === b || (a[0] === b[0] && a[1] === b[1])
      ? Math.hypot(x - a[0], y - a[1])
      : Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length;
    if (d > far) [far, at] = [d, i];
  }
  if (far <= TOLERANCE) return [a, b];
  return [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))];
}

const compact = (d) =>
  d
    .split(/(?=M)/)
    .map((part) => {
      const points = [...part.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
      return `M${simplify(points).map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L')}${/z/i.test(part) ? 'Z' : ''}`;
    })
    .join('');

const paths = [...svg.matchAll(/<path d="([^"]+)"[^>]*?fill="([^"]+)"/g)].map((m) => ({ d: compact(m[1]), fill: m[2] }));
const circles = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="([^"]+)"/g)].map((m) => ({ cx: +m[1], cy: +m[2], r: +m[3], fill: m[4] }));
const [vine, leaf, vein] = paths;
const seed = circles[circles.length - 1];
const ends = circles.slice(0, -1);
if (!vine || !leaf || !vein || !seed) throw new Error('not the drawing this script knows');

const round = (n) => Math.round(n * 10) / 10;
await writeFile(
  path.join(root, 'src/ui/logo.gen.ts'),
  `// Written by scripts/logo.mjs from the phone app's logo. Do not edit.
/** The mark in a 1024 × 1024 box: the vine that circles the seed, its leaf, and the seed. */
export const LOGO = {
  vine: '${vine.d}',
  ends: ${JSON.stringify(ends.map((c) => [round(c.cx), round(c.cy), round(c.r)]))},
  leaf: '${leaf.d}',
  vein: '${vein.d}',
  seed: ${JSON.stringify([round(seed.cx), round(seed.cy), round(seed.r)])},
} as const;
`,
);

const defs = svg.match(/<linearGradient[\s\S]*?<\/radialGradient>/)[0];
await writeFile(
  path.join(root, 'public/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>${defs.replace(/\n\s*/g, '')}</defs><rect width="1024" height="1024" rx="232" fill="url(#bg)"/><rect width="1024" height="1024" rx="232" fill="url(#glow)"/><g transform="translate(512 512) scale(1.16) translate(-512 -512)"><path d="${vine.d}" fill="${vine.fill}"/>${ends.map((c) => `<circle cx="${round(c.cx)}" cy="${round(c.cy)}" r="${round(c.r)}" fill="${c.fill}"/>`).join('')}<path d="${leaf.d}" fill-rule="evenodd" fill="${leaf.fill}"/><path d="${vein.d}" fill="${vein.fill}"/><circle cx="${round(seed.cx)}" cy="${round(seed.cy)}" r="${round(seed.r)}" fill="${seed.fill}"/></g></svg>\n`,
);
