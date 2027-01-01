/**
 * Search and ask, in the browser itself: a question in everyday words («هسته چند غشا داره») is
 * answered with the passage of the notes that says it, which opens the chapter right there. Chapters
 * are found by their title, and flashcards by what they ask and answer.
 *
 * The same search is a window over any page (⌘K) and a page of its own (/search).
 */
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';

import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Chapter, Flashcard } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Button, cx, Divider, EmptyState, Icon, IconButton, Kbd, Pill, Text } from '@/ui';
import { detectDirection, joinPunctuation, keepTermsTogether, type Direction } from '@/ui/bidi';
import { FormulaText } from '@/ui/components/FormulaText';
import { RichContent } from '@/ui/rich/RichContent';

import { answerIndex, findAnswers, NO_ANSWERS, type AnswerIndex, type PassageAnswer } from '../answers';
import { encodeTarget, lineText, type Line, type Passage } from '../passages';
import { markWords } from '../persian';
import { buildIndex, fold, MIN_QUERY, plainText, search } from '../search';
import styles from './Search.module.css';

const chapterPath = (chapterId: string) => `/chapter/${chapterId}`;
/** Opens the chapter at the passage: it is scrolled into view and lit for a moment. */
const passagePath = (passage: Passage) => `${chapterPath(passage.chapterId)}?focus=${encodeTarget(passage.target)}`;

export function Search({ page = false, onGo, initial = '', onAsked }: { page?: boolean; onGo?: () => void; initial?: string; /** What is asked now, a moment behind the typing. */ onAsked?: (query: string) => void }) {
  const catalog = useCatalog();
  const [query, setQuery] = useState(initial);
  // Typing stays smooth: the results follow a moment behind the field.
  const deferred = useDeferredValue(query);
  const asked = deferred.trim().length >= MIN_QUERY;
  useEffect(() => {
    if (!onAsked) return;
    const handle = setTimeout(() => onAsked(query.trim()), 400);
    return () => clearTimeout(handle);
  }, [query, onAsked]);
  const field = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);

  // The index of every passage is built once per catalog, just after the field is up, so it takes typing at once.
  const [index, setIndex] = useState<AnswerIndex | null>(null);
  useEffect(() => {
    const handle = setTimeout(() => setIndex(answerIndex(catalog)), 60);
    return () => clearTimeout(handle);
  }, [catalog]);
  const titles = useMemo(() => buildIndex(catalog), [catalog]);
  const starters = useMemo(() => examples(catalog), [catalog]);

  const answers = useMemo(() => (index && asked ? findAnswers(index, deferred) : NO_ANSWERS), [index, asked, deferred]);
  const chapters = useMemo(
    () => (asked ? search(titles, deferred).chapterIds.flatMap((id) => catalog.chapter(id) ?? []) : []),
    [asked, titles, deferred, catalog],
  );
  const cards = answers.cards.flatMap((c) => catalog.card(c.cardId) ?? []);
  const [top, ...elsewhere] = answers.passages;
  const nothing = asked && index !== null && !top && chapters.length === 0 && cards.length === 0;
  // A chapter's own title typed in full asks for the chapter, not for a sentence with its words.
  const titleFirst = chapters.some((chapter) => fold(chapter.title) === fold(deferred));

  /** The arrows move through the results; Enter in the field opens the first of them. */
  const onKeyDown = (e: KeyboardEvent) => {
    const stops = [...(results.current?.querySelectorAll<HTMLElement>('[data-stop]') ?? [])];
    const at = stops.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      stops[Math.min(stops.length - 1, at + 1)]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (at <= 0) field.current?.focus();
      else stops[at - 1].focus();
    } else if (e.key === 'Enter' && document.activeElement === field.current) {
      e.preventDefault();
      stops[0]?.click();
    }
  };

  const chapterList =
    chapters.length > 0 ? (
      <>
        <h3 className={styles.label}>{t.search.chapters}</h3>
        <div className={styles.list} data-paper>
          {chapters.map((chapter) => (
            <ChapterResult key={chapter.id} chapter={chapter} onGo={onGo} />
          ))}
        </div>
      </>
    ) : null;

  return (
    // The keys are handled for everything inside: the field and the results alike.
    <div role="search" className="col" style={{ minHeight: 0, gap: page ? 16 : 0, flex: page ? undefined : 1 }} onKeyDown={onKeyDown}>
      <div className={cx(styles.field, page && styles.pageField)} data-paper={page || undefined}>
        <Icon name="search" size={21} />
        <input
          ref={field}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.search.placeholder}
          aria-label={t.search.title}
          autoFocus
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        {query ? (
          <IconButton
            look="plain"
            icon="close-circle"
            label={t.search.clear}
            size={38}
            onClick={() => {
              setQuery('');
              field.current?.focus();
            }}
          />
        ) : page ? null : (
          <Kbd>Esc</Kbd>
        )}
      </div>

      <div ref={results} className={page ? styles.pageResults : styles.results}>
        {!asked ? (
          <div className={styles.start}>
            <Text as="p" variant="label" color="muted" className="balance" style={{ maxWidth: 480 }}>
              {t.search.hint}
            </Text>
            {starters.length > 0 ? (
              <div className={styles.chips}>
                {starters.map((text) => (
                  <button key={text} type="button" data-stop className={styles.chip} onClick={() => setQuery(text)}>
                    {text}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : nothing ? (
          <EmptyState bare={!page} icon="search" tone="neutral" title={t.search.none} message={t.search.noneMessage} fill />
        ) : null}

        {titleFirst ? chapterList : null}

        {top ? (
          <>
            <h3 className={styles.label}>{t.search.answer}</h3>
            <TopAnswer answer={top} onGo={onGo} />
          </>
        ) : null}

        {titleFirst ? null : chapterList}

        {elsewhere.length > 0 ? (
          <>
            <h3 className={styles.label}>{t.search.elsewhere}</h3>
            {elsewhere.map((answer) => (
              <Link
                key={`${answer.passage.chapterId}#${encodeTarget(answer.passage.target)}`}
                to={passagePath(answer.passage)}
                onClick={onGo}
                data-stop
                data-paper
                className={cx(styles.card, styles.link)}>
                <PlaceLine passage={answer.passage} />
                <MarkedLine line={answer.passage.lines[answer.line]} dir={passageDirection(answer.passage)} matched={answer.matched} lines={4} />
              </Link>
            ))}
          </>
        ) : null}

        {cards.length > 0 ? (
          <>
            <h3 className={styles.label}>{t.search.cards}</h3>
            {cards.map((card) => (
              <CardResult key={card.id} card={card} onGo={onGo} />
            ))}
          </>
        ) : null}
      </div>
      {page ? null : (
        <div className={styles.foot}>
          <span className="row" style={{ gap: 6 }}>
            <Kbd>↵</Kbd> {t.search.keys.open}
          </span>
          <span className="row" style={{ gap: 6 }}>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> {t.search.keys.move}
          </span>
        </div>
      )}
    </div>
  );
}

/** What a question opens or ends with that is not part of it: «طبق جزوه، …». */
const LEAD = /^\s*طبق جزوه،\s*|\s+$/g;

/** A few questions to start from, taken from the flashcards' own short questions: the same all day, others the next day. */
function examples(catalog: Catalog, count = 4): string[] {
  const fronts = catalog
    .cardsIn(catalog.allChapterIds())
    .map((card) => plainText(card.front).replace(LEAD, ''))
    .filter((text) => /[؟?]$/.test(text) && text.length <= 34 && !/[0-9۰-۹A-Za-z\u2066«»()،]/.test(text) && !/^(بند|تعریف)\s/.test(text));
  const unique = [...new Set(fronts)];
  const day = Math.floor(Date.now() / 86_400_000);
  const picked = new Set<string>();
  for (let i = 0; picked.size < Math.min(count, unique.length) && i < 400; i++) picked.add(unique[(day * 7 + i * 37) % unique.length]);
  return [...picked];
}

/** How many lines of a long passage the answer shows. */
const SHOWN_LINES = 6;

/** The answer: where it is in the notes, the passage with the line that answers set apart, and the way there. */
function TopAnswer({ answer, onGo }: { answer: PassageAnswer; onGo?: () => void }) {
  const catalog = useCatalog();
  const { passage, line, matched } = answer;
  // A long passage (a list of names, a table) is shown around the line that answers.
  const from = Math.max(0, Math.min(line - 2, passage.lines.length - SHOWN_LINES));
  const to = Math.min(passage.lines.length, from + SHOWN_LINES);
  const dir = passageDirection(passage);
  const image = passage.image ? catalog.image(passage.image.asset) : undefined;
  return (
    <div className={cx(styles.card, styles.answer)} data-paper>
      <PlaceLine passage={passage} />
      {passage.title ? (
        <Text variant="label" weight="bold" bidi style={{ color: 'var(--primary-strong)' }}>
          {passage.title}
        </Text>
      ) : null}
      {image ? <img src={image.uri} alt={passage.image?.alt ?? ''} className={styles.picture} /> : null}
      {passage.lead && from === 0 ? <MarkedLine line={passage.lead} dir={dir} matched={matched} muted /> : null}
      <div className={styles.lines}>
        {passage.lines.slice(from, to).map((text, i) => (
          <MarkedLine key={from + i} line={text} dir={dir} matched={matched} best={from + i === line} muted={from + i !== line} />
        ))}
        {to < passage.lines.length ? (
          <Text variant="caption" color="faint">
            {t.search.continues}
          </Text>
        ) : null}
      </div>
      <Link to={passagePath(passage)} onClick={onGo} data-stop className="row" style={{ alignSelf: 'flex-start', gap: 8, padding: '7px 16px', borderRadius: 99, background: 'var(--primary)', color: 'var(--on-primary)', fontWeight: 700, fontSize: 'var(--t-label)' }}>
        <Icon name="book-outline" size={17} />
        {t.search.openAt}
      </Link>
    </div>
  );
}

/** Where a passage is: its chapter, and the section it is in. */
function PlaceLine({ passage }: { passage: Passage }) {
  const catalog = useCatalog();
  const chapter = catalog.chapter(passage.chapterId);
  const section = passage.heading[passage.heading.length - 1];
  const where = [chapter?.title, section && section !== chapter?.title ? section : undefined].filter(Boolean).join(' › ');
  return (
    <span className={styles.place}>
      <Icon name="bookmark-outline" size={14} />
      <span className="one-line">{chapter ? `${chapterLabel(chapter)}${t.common.sep}${where}` : where}</span>
    </span>
  );
}

/**
 * A passage reads in one direction, the one most of its text has: an item of a Persian list that is
 * only «DNA» stays in the list's place, as it does in the chapter.
 */
function passageDirection(passage: Passage): Direction {
  return detectDirection([passage.lead, ...passage.lines].flatMap((line) => (line ? [lineText(line)] : [])).join(' '));
}

/** One line of a passage, the words the question matched marked in sunlight gold. */
function MarkedLine({ line, dir, matched, best, muted, lines }: { line: Line; dir: Direction; matched: ReadonlySet<string>; best?: boolean; muted?: boolean; lines?: number }) {
  const marker = line.marker === undefined ? '' : line.marker === 'bullet' ? '•' : `${dir === 'rtl' ? faDigits(line.marker) : line.marker}.`;
  return (
    <p
      dir={dir}
      className={cx(styles.line, best && styles.best, muted && styles.other, lines && 'clamp')}
      style={{ paddingInlineStart: line.depth > 0 ? 14 * line.depth : undefined, ...(lines ? { '--lines': lines } : null) } as React.CSSProperties}>
      {marker ? <span className={styles.marker}>{marker} </span> : null}
      {joinPunctuation(line.runs).map((run, r) => {
        const text = <FormulaText text={keepTermsTogether(run.text)} render={(piece) => markWords(piece, matched).map((part, i) => (part.mark ? <mark key={i}>{part.text}</mark> : part.text))} />;
        return <span key={r}>{run.bold ? <strong>{text}</strong> : text}</span>;
      })}
    </p>
  );
}

function ChapterResult({ chapter, onGo }: { chapter: Chapter; onGo?: () => void }) {
  const catalog = useCatalog();
  const course = catalog.course(chapter.courseId);
  const book = catalog.bookOf(chapter.id);
  return (
    <Link to={chapterPath(chapter.id)} onClick={onGo} data-stop className={styles.row}>
      <span className="col grow">
        <Text weight="semibold" bidi>
          {chapter.title}
        </Text>
        <Text variant="caption" color="muted">
          {[course?.title, book?.title, chapterLabel(chapter)].filter(Boolean).join(t.common.sep)}
        </Text>
      </span>
      <Icon name="chevron-forward" size={16} />
    </Link>
  );
}

/** A flashcard that matched: its question, and on a click its answer, with the way to its chapter. */
function CardResult({ card, onGo }: { card: Flashcard; onGo?: () => void }) {
  const catalog = useCatalog();
  const [open, setOpen] = useState(false);
  const chapter = catalog.chapter(card.chapterId);
  return (
    <div data-paper className={cx(styles.card, styles.link)} role="button" tabIndex={0} data-stop aria-expanded={open} style={{ cursor: 'pointer' }}
      onClick={() => setOpen((v) => !v)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        setOpen((v) => !v);
      }}>
      <span className={styles.place}>
        <Icon name="albums-outline" size={14} />
        <span className="one-line grow">{chapter?.title}</span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={15} />
      </span>
      <RichContent blocks={card.front} compact />
      {open ? (
        <>
          <Divider />
          <div>
            <Pill tone="accent" size="sm">
              {t.review.answer}
            </Pill>
          </div>
          <RichContent blocks={card.back} compact />
          {chapter ? (
            <Button to={chapterPath(chapter.id)} variant="tonal" size="sm" icon="book-outline" style={{ alignSelf: 'flex-start' }} onClick={(e) => { e.stopPropagation(); onGo?.(); }}>
              {t.search.openChapter}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
