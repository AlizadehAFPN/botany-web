/**
 * The forests behind the site: real photographs (Unsplash License), each developed for the light
 * theme (by day) and the dark one (at dusk), with a small thumbnail for Settings.
 *
 * Each comes framed three times: `wide` for a window on its side, `page` for an upright tablet and
 * `tall` for a phone. `focus` is the part of `page` that shows when the window is a little wider
 * than it (0 the top, 1 the bottom); `wide` is cut there already. `shade` deepens the shade under
 * the titles where the sky is bright. scripts/backdrops.mjs makes the files.
 */
export const BACKDROP_IDS = ['mossy-tree', 'sunbeams', 'sunlit', 'fern', 'mossy-grove', 'misty', 'boughs', 'beech', 'dappled'] as const;

export type BackdropId = (typeof BACKDROP_IDS)[number];
export type Framing = 'wide' | 'page' | 'tall';

export interface BackdropPhoto {
  id: BackdropId;
  focus: number;
  shade: number;
  thumb: string;
}

const FRAMING: Partial<Record<BackdropId, { focus?: number; shade?: number }>> = {
  'mossy-tree': { focus: 0.4 },
  sunbeams: { focus: 0.45, shade: 1.25 },
  sunlit: { focus: 0.55, shade: 1.35 },
  misty: { focus: 0.35, shade: 1.3 },
  boughs: { focus: 0.4 },
  dappled: { focus: 0.6 },
};

export const BACKDROPS: readonly BackdropPhoto[] = BACKDROP_IDS.map((id) => ({ id, focus: 0.5, shade: 1, ...FRAMING[id], thumb: `/backdrops/${id}-thumb.webp` }));

export const photoUrl = (id: BackdropId, framing: Framing, dark: boolean) => `/backdrops/${id}-${framing}-${dark ? 'dark' : 'light'}.avif`;
