import type { ReactNode } from 'react';

import { Columns, Page } from '@/app/Page';
import styles from '@/features/guide/components/guide.module.css';
import { KindsCard } from '@/features/quiz/components/KindsCard';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Divider, IconTile, type IconName, SectionHeader, Surface, Text, type Tone } from '@/ui';

const STEPS = ['course', 'read', 'review', 'exam'] as const;

interface Entry {
  icon: IconName;
  tone: Tone;
  title: string;
  text: string;
}

/** The four main pages, each with its icon in the site's menu. */
const PLACES: readonly Entry[] = [
  { icon: 'sunny', tone: 'accent', title: t.tabs.today, text: t.guide.places.today },
  { icon: 'library', tone: 'primary', title: t.tabs.library, text: t.guide.places.library },
  { icon: 'checkbox', tone: 'info', title: t.tabs.exams, text: t.guide.places.exams },
  { icon: 'stats-chart', tone: 'success', title: t.tabs.progress, text: t.guide.places.progress },
];

const USES: readonly Entry[] = [
  { icon: 'ribbon', tone: 'info', title: t.uses.mock, text: t.courseExams.mockHint },
  { icon: 'create', tone: 'primary', title: t.uses.practice, text: t.courseExams.practiceHint },
  { icon: 'options', tone: 'accent', title: t.uses.custom, text: t.courseExams.customHint },
];

/**
 * How the site works, on one page: the four steps of studying with it, where everything is, what
 * «تستی» and «تشریحی» are, the three ways to work with questions, how results are worked out, and
 * the two kinds of review. Reached from the settings and from the first steps on Today.
 */
export function GuidePage() {
  return (
    <Page title={t.guide.title} heading={t.guide.title} crumbs={[{ label: t.settings.title, to: '/settings' }]} ask={false}>
      <Columns
        lead={
          <>
            <SectionHeader title={t.guide.how} />
            <Surface className={styles.rows}>
              {STEPS.map((step, i) => (
                <Row key={step} mark={<span className={styles.number}>{faDigits(i + 1)}</span>} title={t.guide.steps[step].title} text={t.guide.steps[step].text} />
              ))}
            </Surface>
            <SectionHeader title={t.guide.where} />
            <Entries entries={PLACES} />
            <SectionHeader title={t.guide.cards} />
            <Lines lines={t.guide.cardLines} />
          </>
        }>
        <SectionHeader title={t.guide.kinds} />
        <KindsCard />
        <SectionHeader title={t.guide.uses} />
        <Entries entries={USES} />
        <SectionHeader title={t.guide.results} />
        <Lines lines={t.guide.resultLines} />
      </Columns>
    </Page>
  );
}

const Row = ({ mark, title, text }: { mark: ReactNode; title: string; text: string }) => (
  <div className={styles.row}>
    {mark}
    <div className="grow">
      <Text as="h3" weight="bold">
        {title}
      </Text>
      <Text as="p" variant="label" color="muted">
        {text}
      </Text>
    </div>
  </div>
);

const Entries = ({ entries }: { entries: readonly Entry[] }) => (
  <Surface className={styles.rows}>
    {entries.map((entry, i) => (
      <div key={entry.title} className={styles.rows}>
        {i > 0 ? <Divider /> : null}
        <Row mark={<IconTile icon={entry.icon} tone={entry.tone} size={44} />} title={entry.title} text={entry.text} />
      </div>
    ))}
  </Surface>
);

const Lines = ({ lines }: { lines: readonly string[] }) => (
  <Surface>
    <ul className={styles.lines}>
      {lines.map((line) => (
        <Text as="li" key={line} variant="label">
          {line}
        </Text>
      ))}
    </ul>
  </Surface>
);
