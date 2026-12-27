import { useState, type CSSProperties } from 'react';

import { useBackdrop } from '@/features/backdrop/hooks';
import { photoUrl } from '@/features/backdrop/photos';
import { useMedia } from '@/ui/media';
import { useDark } from '@/ui/theme/mode';

import styles from './Scene.module.css';

/**
 * The forest behind every page: the photograph chosen in Settings, by day in the light theme and at
 * dusk in the dark one. It stands still while pages scroll over it, and a new one fades in over the last.
 */
export function Scene() {
  const { photo } = useBackdrop();
  const dark = useDark();
  const tall = useMedia('(max-aspect-ratio: 3/5)');
  const upright = useMedia('(max-aspect-ratio: 6/5)');
  const framing = tall ? 'tall' : upright ? 'page' : 'wide';
  const url = photoUrl(photo.id, framing, dark);
  // The photographs on the page: the one before stays under the new one until that has loaded and faded in.
  const [layers, setLayers] = useState([url]);
  if (layers[layers.length - 1] !== url) setLayers([...layers.slice(-1), url]);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());

  const top = Math.min(0.92, (dark ? 0.62 : 0.56) * photo.shade);
  return (
    <div aria-hidden className={styles.scene}>
      {layers.map((src) => (
        <img
          key={src}
          src={src}
          alt=""
          decoding="async"
          fetchPriority="high"
          className={`${styles.photo} ${loaded.has(src) ? styles.shown : ''}`}
          style={{ objectPosition: framing === 'page' ? `50% ${photo.focus * 100}%` : undefined }}
          onLoad={() => setLoaded((done) => new Set(done).add(src))}
        />
      ))}
      <div className={styles.veil} style={{ '--top': top, '--all': dark ? 0.16 : 0.1 } as CSSProperties} />
    </div>
  );
}
