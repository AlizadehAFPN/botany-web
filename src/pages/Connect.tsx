import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router';

import { useCatalog } from '@/catalog/store';
import type { BookKind } from '@/catalog/types';
import { CodeInput, CODE_LENGTH } from '@/features/connect/CodeInput';
import styles from '@/features/connect/connect.module.css';
import { useConnect } from '@/features/connect/useConnect';
import { coverSize } from '@/features/library/bookArt';
import { BookCover } from '@/features/library/components/BookCover';
import { useConnected, useSyncStore } from '@/features/sync/store';
import { t } from '@/i18n/fa';
import { Button, Glyph, Icon, Logo, Spinner, Text, type GlyphName } from '@/ui';

const POINT_GLYPHS: readonly GlyphName[] = ['book-open-page-variant', 'cards-outline', 'check-bold'];

/** The first page, before this browser is connected: the forest, and one field for the sync code. */
export function ConnectPage() {
  const connected = useConnected();
  const catalog = useCatalog();
  const { stage, error, clearError, connect, prepare } = useConnect();
  // Connected already (the page was opened by its address), or everything has come.
  if (stage === 'ready' || (stage === 'code' && connected)) return <Navigate to={stage === 'ready' && catalog.courses.length === 0 ? '/courses' : '/'} replace />;
  return (
    <main data-scene className={styles.page}>
      <title>{`${t.connect.title} — ${t.appName}`}</title>
      <div className={styles.brand}>
        <Logo size={46} />
        {t.appName}
      </div>
      <div className={styles.words}>
        <Text as="h1" variant="hero" weight="extrabold" className="balance">
          {t.connect.welcome}
        </Text>
        <Text as="p" color="muted">
          {t.connect.lead}
        </Text>
        <ul className={styles.points}>
          {t.connect.points.map((point, i) => (
            <li key={point}>
              <span>
                <Glyph name={POINT_GLYPHS[i]} size={22} />
              </span>
              {point}
            </li>
          ))}
        </ul>
      </div>
      <div data-paper className={styles.sheet}>
        {stage === 'preparing' || stage === 'failed' ? <Preparing failed={stage === 'failed'} retry={() => void prepare()} /> : <CodeForm busy={stage === 'checking'} error={error} clearError={clearError} connect={connect} />}
      </div>
    </main>
  );
}

function CodeForm({ busy, error, clearError, connect }: { busy: boolean; error: string | null; clearError: () => void; connect: (code: string) => Promise<void> }) {
  const [code, setCode] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // On a phone this would bring up the keyboard over the page before it has been read.
    if (matchMedia('(pointer: fine)').matches) input.current?.focus({ preventScroll: true });
  }, []);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void connect(code);
  };
  return (
    <form className={styles.form} onSubmit={submit}>
      <span className={styles.key}>
        <Icon name="key-outline" size={28} />
      </span>
      <div>
        <Text as="h2" variant="headline" weight="extrabold">
          {t.connect.codeTitle}
        </Text>
        <Text as="p" variant="label" color="muted">
          {t.connect.private}
        </Text>
      </div>
      <CodeInput
        ref={input}
        value={code}
        onChange={(next) => {
          setCode(next);
          if (error) clearError();
        }}
        label={t.sync.codeLabel}
        invalid={!!error}
        disabled={busy}
        describedBy="code-help"
      />
      {error ? (
        <p role="alert" className={styles.error}>
          <Icon name="alert-circle" size={18} />
          {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" full loading={busy} disabled={code.length < CODE_LENGTH} icon="enter-outline">
        {t.connect.submit}
      </Button>
      <p id="code-help" className={styles.help}>
        <Icon name="phone-portrait-outline" size={20} />
        {t.connect.codeHelp}
      </p>
    </form>
  );
}

const BOOKS: readonly { kind: BookKind; color?: string; glyph: GlyphName }[] = [
  { kind: 'book', color: '#A8553A', glyph: 'dna' },
  { kind: 'jozve', glyph: 'leaf' },
  { kind: 'book', color: '#2F6F8A', glyph: 'flask' },
  { kind: 'glossary', color: '#7A4E86', glyph: 'text-search' },
];

/** While the first sync runs: books come to the shelf one after another. */
function Preparing({ failed, retry }: { failed: boolean; retry: () => void }) {
  const phase = useSyncStore((s) => s.phase);
  const error = useSyncStore((s) => s.error);
  return (
    <div className={styles.preparing} role="status">
      <div className={styles.shelf} aria-hidden>
        <div className={styles.books}>
          {BOOKS.map((book, i) => (
            <span key={i} style={{ width: coverSize(book.kind, 58).width, animationDelay: `${i * 0.22}s`, animationPlayState: failed ? 'paused' : undefined }}>
              <BookCover book={{ id: `book-${i}`, courseId: 'connect', title: '', kind: book.kind, color: book.color }} glyph={book.glyph} mini />
            </span>
          ))}
        </div>
        <div className={styles.plank} />
      </div>
      <Text as="h2" variant="headline" weight="extrabold">
        {failed ? t.connect.failed : t.connect.preparing}
      </Text>
      {failed ? (
        <>
          <Text as="p" color="muted">
            {t.sync.errors[error ?? 'server']}
          </Text>
          <Button icon="refresh" onClick={retry}>
            {t.common.retry}
          </Button>
        </>
      ) : (
        <p className={styles.preparingSteps}>
          <Spinner size={18} />
          {phase === 'courses' ? t.connect.preparingCourses : t.connect.preparingProgress}
        </p>
      )}
    </div>
  );
}
