import { useEffect, useMemo, useRef, useState } from 'react';

import type { RichText } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { Icon, Text } from '@/ui';
import { headingId, inlineText } from '@/ui/rich/RichContent';

import styles from './reader.module.css';

export interface Heading {
  id: string;
  level: number;
  title: string;
}

/** The headings of a chapter, in order, with the ids they have on the page. */
export function useHeadings(blocks: RichText, anchors: string): Heading[] {
  return useMemo(
    () =>
      blocks.flatMap((block, i) =>
        block.type === 'heading' && block.level <= 3 ? [{ id: headingId(anchors, i), level: block.level, title: inlineText(block.content) }] : [],
      ),
    [blocks, anchors],
  );
}

/** Below this line of the window, a heading has not been reached yet. */
const REACHED = 0.32;

/** The heading whose part is on the screen: the last one above the upper third. -1 before the first. */
export function useHeadingInView(headings: readonly Heading[]): number {
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      const line = window.innerHeight * REACHED;
      // At the very end the last part is the one being read, however short it is.
      const atEnd = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      let last = -1;
      headings.forEach((heading, i) => {
        const top = document.getElementById(heading.id)?.getBoundingClientRect().top;
        if (top !== undefined && (top <= line || atEnd)) last = i;
      });
      setCurrent(last);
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
  }, [headings]);
  return current;
}

/** The chapter's headings on a stem; the one being read is its leaf. */
export function Contents({ headings, current, onGo }: { headings: readonly Heading[]; current: number; onGo?: () => void }) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => {
    // Keeps the heading being read in sight in a long list, without moving the page.
    const box = list.current;
    const entry = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !entry) return;
    box.scrollTo({ top: entry.offsetTop - box.clientHeight / 2 + entry.offsetHeight / 2, behavior: 'smooth' });
  }, [current]);
  return (
    <nav ref={list} aria-label={t.chapter.contents} className={styles.entries}>
      <div className={styles.stem}>
        {headings.map((heading, i) => (
          <button
            key={heading.id}
            type="button"
            dir="auto"
            className={styles.entry}
            data-level={heading.level}
            data-passed={i < current || undefined}
            aria-current={i === current ? 'location' : undefined}
            onClick={() => {
              onGo?.();
              document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}>
            {heading.title}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function ContentsCard({ headings, current }: { headings: readonly Heading[]; current: number }) {
  if (headings.length < 2) return null;
  return (
    <div data-glass className={styles.toc}>
      <Text as="h2" variant="label" weight="bold" className={styles.tocTitle}>
        <Icon name="list" size={17} />
        {t.chapter.contents}
      </Text>
      <Contents headings={headings} current={current} />
    </div>
  );
}
