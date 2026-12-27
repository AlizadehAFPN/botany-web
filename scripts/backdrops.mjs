/**
 * Makes the site's backdrop pictures from the phone app's (assets/images/backdrops there):
 *
 *   node scripts/backdrops.mjs ../Botany/assets/images/backdrops
 *
 * For each forest, by day and at dusk: `wide` for a window on its side (a band of the 3:4 picture,
 * placed by its `focus`), `page` for an upright tablet, `tall` for a phone; and a thumbnail.
 * All photographs are under the Unsplash License.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';

const FOCUS = { 'mossy-tree': 0.4, sunbeams: 0.45, sunlit: 0.55, fern: 0.5, 'mossy-grove': 0.5, misty: 0.35, boughs: 0.4, beech: 0.5, dappled: 0.6 };
const from = process.argv[2];
const to = path.join(import.meta.dirname, '..', 'public', 'backdrops');
await mkdir(to, { recursive: true });

const avif = { quality: 58, effort: 5 };
await Promise.all(
  Object.entries(FOCUS).map(async ([id, focus]) => {
    for (const light of ['light', 'dark']) {
      const page = path.join(from, `${id}-tablet-${light}.jpg`);
      const { width, height } = await sharp(page).metadata();
      // 4:3, the least wide window that takes it; a wider one shows a band of this.
      const band = Math.round(width * 0.75);
      await sharp(page)
        .extract({ left: 0, top: Math.round((height - band) * focus), width, height: band })
        .avif(avif)
        .toFile(path.join(to, `${id}-wide-${light}.avif`));
      await sharp(page).resize({ width: 1500 }).avif(avif).toFile(path.join(to, `${id}-page-${light}.avif`));
      await sharp(path.join(from, `${id}-${light}.jpg`)).avif(avif).toFile(path.join(to, `${id}-tall-${light}.avif`));
    }
    await sharp(path.join(from, `${id}-tablet-light.jpg`)).resize({ width: 320, height: 240, fit: 'cover', position: 'centre' }).webp({ quality: 78 }).toFile(path.join(to, `${id}-thumb.webp`));
  }),
);
