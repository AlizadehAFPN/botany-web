import { useEffect, useRef, type RefObject } from 'react';

import { t } from '@/i18n/fa';

import styles from './reader.module.css';

/** A thin line at the top of the window that grows as the text in `of` is read. */
export function ReadingLine({ of }: { of: RefObject<HTMLElement | null> }) {
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = of.current?.getBoundingClientRect();
      if (!box || !line.current) return;
      // Nothing at the top of the page, whole when the end of the text comes into sight.
      const start = window.scrollY + box.top;
      const length = Math.max(1, start + box.height - window.innerHeight);
      const share = Math.min(1, Math.max(0, window.scrollY / length));
      line.current.style.setProperty('--read', share.toFixed(4));
      line.current.setAttribute('aria-valuenow', String(Math.round(share * 100)));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [of]);
  return <div ref={line} role="progressbar" aria-label={t.chapter.readingProgress} aria-valuemin={0} aria-valuemax={100} className={styles.line} />;
}
