import type { CSSProperties } from 'react';

import { GLYPHS, ICONS, type GlyphName, type IconName } from '../icons.gen';

export type { GlyphName, IconName };

/**
 * Icons that point somewhere, drawn for left-to-right pages: mirrored here, where reading goes the
 * other way. Media icons (play) are not, as on phones.
 */
const DIRECTIONAL = new Set<string>(['chevron-back', 'chevron-forward', 'arrow-back', 'arrow-forward', 'arrow-undo', 'arrow-redo', 'log-out-outline', 'return-down-back', 'list', 'list-outline']);

interface MarkProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/** An interface icon, in the color of the text around it. */
export function Icon({ name, size = 20, className, style }: MarkProps & { name: IconName }) {
  return (
    <svg
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden
      className={className}
      style={{ flex: 'none', ...(DIRECTIONAL.has(name) ? { transform: 'scaleX(-1)' } : null), ...style }}
      // Our own drawings, written into icons.gen.ts by scripts/icons.mjs.
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

/** A pictorial mark: a sprout, a flask, a flower. */
export function Glyph({ name, size = 22, className, style }: MarkProps & { name: GlyphName }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden className={className} style={{ flex: 'none', ...style }}>
      <path d={GLYPHS[name]} />
    </svg>
  );
}
