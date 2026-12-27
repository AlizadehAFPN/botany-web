/**
 * A picture over the whole window: the wheel, a pinch or a double click zooms (1–5×), dragging moves
 * it, Escape or a click beside it closes it. On a numbered figure a click on a number shows its name.
 */
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';

import { useBackCloses } from '@/app/overlays';
import { useCatalog } from '@/catalog/store';
import type { FigureLabel } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { labelAt } from '@/lib/figure';
import { haptics } from '@/lib/haptics';
import { cx } from '@/ui/components/cx';
import { Icon } from '@/ui/components/Icon';
import { Text } from '@/ui/components/Text';

import styles from './ImageViewer.module.css';
import { FigureRing, NumberBadge } from './InteractiveFigure';
import { closeImage, useLightbox, type OpenImage } from './lightbox';

const MAX = 5;
const DOUBLE = 2.5;

interface View {
  scale: number;
  x: number;
  y: number;
}
const WHOLE: View = { scale: 1, x: 0, y: 0 };

export function ImageViewerHost() {
  const image = useLightbox((s) => s.image);
  return image ? <ImageViewer key={image.asset} image={image} /> : null;
}

function ImageViewer({ image }: { image: OpenImage }) {
  const catalog = useCatalog();
  const source = catalog.image(image.asset);
  const figure = image.figure ? catalog.figure(image.asset) : undefined;
  const dialog = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [natural, setNatural] = useState<{ width: number; height: number } | null>(figure ?? null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [view, setView] = useState(WHOLE);
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState<FigureLabel | null>(null);
  useBackCloses(closeImage);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    return () => element?.close();
  }, []);
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setRoom({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // As large as the room allows, but a small picture not blown up more than twice.
  const fit = natural ? Math.min(room.width / natural.width, room.height / natural.height, 2) : 0;
  const size = { width: (natural?.width ?? 0) * fit, height: (natural?.height ?? 0) * fit };

  /** Keeps a zoomed picture from being dragged past its edges. */
  const settle = ({ scale, x, y }: View): View => {
    const s = Math.min(MAX, Math.max(1, scale));
    const maxX = Math.max(0, (size.width * s - room.width) / 2);
    const maxY = Math.max(0, (size.height * s - room.height) / 2);
    return { scale: s, x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
  };
  /** A point of the window, measured from the middle of the stage. */
  const fromMiddle = (clientX: number, clientY: number) => {
    const box = stage.current!.getBoundingClientRect();
    return { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 };
  };
  /** Zooms while the point under the pointer stays under it. */
  const zoomAt = (scale: number, clientX?: number, clientY?: number) =>
    setView((v) => {
      const at = clientX === undefined || clientY === undefined ? { x: 0, y: 0 } : fromMiddle(clientX, clientY);
      const s = Math.min(MAX, Math.max(1, scale));
      return settle({ scale: s, x: at.x - ((at.x - v.x) * s) / v.scale, y: at.y - ((at.y - v.y) * s) / v.scale });
    });

  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  useEffect(() => {
    wheel.current = (e) => {
      e.preventDefault();
      setLive(true);
      zoomAt(view.scale * Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0022)), e.clientX, e.clientY);
    };
  });
  useEffect(() => {
    // Not through React, whose wheel listeners cannot keep the page from scrolling.
    const element = stage.current;
    const listener = (e: WheelEvent) => wheel.current(e);
    element?.addEventListener('wheel', listener, { passive: false });
    return () => element?.removeEventListener('wheel', listener);
  }, []);

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 1) moved.current = false;
  };
  const move = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!moved.current && !other && Math.hypot(now.x - before.x, now.y - before.y) < 5) return;
    moved.current = true;
    setLive(true);
    if (other) {
      const ratio = Math.hypot(now.x - other.x, now.y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y));
      zoomAt(view.scale * ratio, (now.x + other.x) / 2, (now.y + other.y) / 2);
    } else {
      setView((v) => settle({ ...v, x: v.x + now.x - before.x, y: v.y + now.y - before.y }));
    }
    pointers.current.set(e.pointerId, now);
  };
  const up = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    setLive(false);
    if (moved.current || e.type === 'pointercancel') return;
    const p = fromMiddle(e.clientX, e.clientY);
    const x = (p.x - view.x) / view.scale + size.width / 2;
    const y = (p.y - view.y) / view.scale + size.height / 2;
    if (x < 0 || y < 0 || x > size.width || y > size.height) return closeImage();
    if (!figure) return;
    const hit = labelAt(figure, x / fit, y / fit, fit * view.scale) ?? null;
    if (hit) haptics.tap();
    setSelected(hit);
  };

  return (
    <dialog
      ref={dialog}
      className={styles.viewer}
      aria-label={image.caption || t.figure.fullScreen}
      onCancel={(e) => {
        e.preventDefault();
        closeImage();
      }}
      onKeyDown={(e) => {
        if (e.key === '+' || e.key === '=') zoomAt(view.scale * 1.5);
        if (e.key === '-') zoomAt(view.scale / 1.5);
        if (e.key === '0') setView(WHOLE);
      }}>
      <div className={styles.tools}>
        <button type="button" className={styles.tool} aria-label={t.common.close} title={t.common.close} onClick={closeImage}>
          <Icon name="close" size={22} />
        </button>
        <span className="grow" />
        <button type="button" className={styles.tool} aria-label={t.figure.zoomOut} title="کوچک‌تر" disabled={view.scale <= 1} onClick={() => zoomAt(view.scale / 1.6)}>
          <Icon name="remove" size={22} />
        </button>
        <button type="button" className={styles.tool} aria-label={t.figure.zoomIn} title="بزرگ‌تر" disabled={view.scale >= MAX} onClick={() => zoomAt(view.scale * 1.6)}>
          <Icon name="add" size={22} />
        </button>
      </div>
      <div
        ref={stage}
        className={cx(styles.stage, view.scale > 1 && (live ? styles.panning : styles.zoomed))}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onDoubleClick={(e) => (view.scale > 1 ? setView(WHOLE) : zoomAt(DOUBLE, e.clientX, e.clientY))}>
        {source ? (
          <div className={cx(styles.frame, live && styles.live)} style={{ width: size.width || undefined, height: size.height || undefined, transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}>
            <img src={source.uri} alt={image.caption ?? ''} draggable={false} onLoad={(e) => setNatural(figure ?? { width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })} />
            {figure && selected ? <FigureRing key={selected.n} figure={figure} label={selected} /> : null}
          </div>
        ) : (
          <Text>{t.common.notFound}</Text>
        )}
      </div>
      {image.caption || figure ? (
        <div className={styles.foot} dir="rtl">
          {image.caption ? (
            <Text as="p" variant={figure ? 'caption' : 'label'} color="inherit" bidi style={figure ? { opacity: 0.75 } : undefined}>
              {image.caption}
            </Text>
          ) : null}
          {figure ? (
            <div aria-live="polite" className={styles.answer}>
              {selected ? (
                <>
                  <NumberBadge n={selected.n} active />
                  <Text variant="title" weight="bold" color="inherit" bidi>
                    {selected.name}
                  </Text>
                </>
              ) : (
                <Text variant="caption" color="inherit" style={{ opacity: 0.75 }}>
                  {t.figure.viewerHint}
                </Text>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
