import { useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { resetProgress, useDb } from '@/db/database';
import { queryKeys, useNow } from '@/db/queries';
import { announce } from '@/db/tabs';
import { RETENTION_OPTIONS } from '@/features/flashcards/scheduler';
import { SEARCH_KEYS } from '@/features/search/components/SearchPalette';
import { BackdropPicker, ThemePicker } from '@/features/settings/Appearance';
import styles from '@/features/settings/settings.module.css';
import { closeSession } from '@/features/sync/api';
import { useSyncStatusText } from '@/features/sync/status';
import { useConnected, useSyncStore } from '@/features/sync/store';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { faDigits, faPercent } from '@/lib/format';
import { canVibrate, haptics } from '@/lib/haptics';
import { JALALI_MONTHS, jalaliOfDayKey } from '@/lib/jalali';
import { useSettings, type ExamFeedback } from '@/settings/store';
import { Button, confirm, Divider, type IconName, IconTile, Kbd, ListRow, Logo, SectionHeader, SegmentedControl, type SegmentOption, Stepper, Surface, Text, toast, ToggleRow, type Tone } from '@/ui';

const FEEDBACK_OPTIONS: readonly SegmentOption<ExamFeedback>[] = [
  { value: 'immediate', label: t.builder.feedbackImmediate },
  { value: 'end', label: t.builder.feedbackEnd },
];

const RETENTION_SEGMENTS: readonly SegmentOption<number>[] = RETENTION_OPTIONS.map((value) => ({ value, label: faPercent(value) }));

// A version is not a decimal number: its dots stay dots.
const APP_VERSION = __APP_VERSION__.split('.').map(faDigits).join('.');

/** What one comes here for most first (sync, and the courses), then how the site looks, how it schedules study, and the data in this browser. */
export function SettingsPage() {
  return (
    <Page title={t.settings.title} heading={t.settings.title} crumbs={[{ label: t.tabs.today, to: '/' }]} ask={false}>
      <Columns
        lead={
          <>
            <Account />
            <Appearance />
            <Shortcuts />
          </>
        }>
        <StudySettings />
        {features.exams ? <ExamDefaults /> : null}
        <Data />
      </Columns>
      <About />
    </Page>
  );
}

/** Sync, the course list and the guide to the site: each a page of its own. */
function Account() {
  const catalog = useCatalog();
  const connected = useConnected();
  const failed = useSyncStore((s) => s.status === 'error');
  const status = useSyncStatusText(useNow());
  return (
    <>
      <SectionHeader title={t.settings.account} />
      <Surface padding="6px 22px" className={styles.rows}>
        <ListRow
          title={t.sync.title}
          subtitle={status}
          leading={<IconTile icon={connected ? 'cloud-done-outline' : 'cloud-offline-outline'} tone={failed ? 'danger' : connected ? 'success' : 'info'} size={44} />}
          to="/sync"
        />
        <Divider />
        <ListRow title={t.courses.title} subtitle={t.settings.coursesCount(catalog.totals.courses)} leading={<IconTile icon="library-outline" size={44} />} to="/courses" />
        <Divider />
        <ListRow title={t.guide.title} subtitle={t.guide.settingsHint} leading={<IconTile icon="help-circle-outline" tone="accent" size={44} />} to="/guide" />
      </Surface>
    </>
  );
}

function Appearance() {
  const textScale = useSettings((s) => s.textScale);
  const update = useSettings((s) => s.update);
  return (
    <>
      <SectionHeader title={t.settings.appearance} />
      <Surface className={styles.group}>
        <Field icon="contrast" tone="primary" label={t.settings.theme}>
          <ThemePicker />
        </Field>
        <Divider />
        <Field icon="image" tone="success" label={t.settings.backdrop}>
          <BackdropPicker />
        </Field>
        <Divider />
        <Field
          icon="text"
          tone="accent"
          label={t.settings.textSize}
          inline={<Stepper label={t.settings.textSize} value={textScale} min={0.8} max={1.6} step={0.1} format={faPercent} onChange={(value) => update({ textScale: value })} />}>
          {/* A line of lesson text at the chosen size. */}
          <div className={styles.sample} style={{ '--text-scale': textScale } as React.CSSProperties}>
            <Text variant="reading">{t.settings.textSample}</Text>
          </div>
        </Field>
      </Surface>
    </>
  );
}

function StudySettings() {
  const { newCardsPerDay, desiredRetention, haptics: vibrate, update } = useSettings();
  return (
    <>
      <SectionHeader title={t.settings.study} />
      <Surface className={styles.group}>
        <Field
          icon="albums"
          tone="success"
          label={t.settings.newPerDay}
          description={t.settings.newPerDayHint}
          inline={<Stepper typed label={t.settings.newPerDay} value={newCardsPerDay} min={0} max={200} step={5} onChange={(value) => update({ newCardsPerDay: value })} />}
        />
        <Divider />
        <ExamDatesRow />
        <Divider />
        <Field icon="pulse" tone="info" label={t.settings.retention} description={t.settings.retentionHint}>
          <SegmentedControl label={t.settings.retention} options={RETENTION_SEGMENTS} value={desiredRetention} onChange={(value) => update({ desiredRetention: value })} />
        </Field>
        {canVibrate ? (
          <>
            <Divider />
            <div className={styles.fieldRow}>
              <IconTile icon="phone-portrait-outline" tone="clay" size={40} />
              <div className="grow">
                <ToggleRow label={t.settings.haptics} value={vibrate} onChange={(value) => update({ haptics: value })} />
              </div>
            </div>
          </>
        ) : null}
      </Surface>
    </>
  );
}

/** The exam dates of the courses, each a short Persian date; opens their page. */
function ExamDatesRow() {
  const catalog = useCatalog();
  const examDates = useSettings((s) => s.examDates);
  const dates = catalog.courses.flatMap((course) => {
    const date = examDates[course.id];
    if (!date) return [];
    const j = jalaliOfDayKey(date);
    return [`${course.title}: ${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`];
  });
  return (
    <div style={{ marginBlock: -12 }}>
      <ListRow title={t.examDates.title} subtitle={t.examDates.settingsSummary(dates)} leading={<IconTile icon="calendar" tone="accent" size={40} />} to="/exam-dates" />
    </div>
  );
}

/** What a new exam starts from. */
function ExamDefaults() {
  const { examQuestionCount, examTimeLimit, examFeedback, update } = useSettings();
  return (
    <>
      <SectionHeader title={t.settings.examDefaults} />
      <Surface className={styles.group}>
        <Field
          icon="list"
          tone="info"
          label={t.builder.count}
          inline={<Stepper typed label={t.builder.count} value={examQuestionCount} min={5} max={100} step={5} onChange={(value) => update({ examQuestionCount: value })} />}
        />
        <Divider />
        <Field
          icon="timer-outline"
          tone="warning"
          label={t.builder.timeLimit}
          description={examTimeLimit === 0 ? t.builder.noLimit : t.common.minutes(examTimeLimit)}
          inline={<Stepper label={t.builder.timeLimit} value={examTimeLimit} min={0} max={180} step={5} format={(v) => (v === 0 ? '∞' : faDigits(v))} onChange={(value) => update({ examTimeLimit: value })} />}
        />
        <Divider />
        <Field icon="checkmark-done" tone="success" label={t.builder.feedback}>
          <SegmentedControl label={t.builder.feedback} options={FEEDBACK_OPTIONS} value={examFeedback} onChange={(value) => update({ examFeedback: value })} />
        </Field>
      </Surface>
    </>
  );
}

function Data() {
  const catalog = useCatalog();
  const db = useDb();
  const queryClient = useQueryClient();
  const connected = useConnected();

  const reset = async () => {
    const sure = await confirm({
      title: t.settings.resetConfirmTitle,
      message: connected ? t.settings.resetConfirmMessageSynced : t.settings.resetConfirmMessage,
      confirm: t.common.delete,
      cancel: t.common.cancel,
      danger: true,
    });
    if (!sure) return;
    // Disconnected first: otherwise the next sync would bring everything back from the server.
    useSyncStore.getState().disconnect();
    // Without internet the cookie stays; nothing here uses it until a code is entered again.
    if (connected) await closeSession().catch(() => undefined);
    await resetProgress(db);
    announce('progress');
    await queryClient.invalidateQueries({ queryKey: queryKeys.progress });
    haptics.success();
    toast(t.settings.resetDone);
  };

  return (
    <>
      <SectionHeader title={t.settings.data} />
      <Surface className={styles.group}>
        <Field
          icon="leaf"
          tone="primary"
          label={t.settings.contentVersion}
          description={t.settings.contentStats(catalog.totals.courses, catalog.totals.cards, catalog.totals.questions)}
          inline={
            <Text variant="caption" color="muted" style={{ direction: 'ltr', fontFamily: 'var(--mono)', userSelect: 'all' }}>
              {catalog.contentHash}
            </Text>
          }
        />
        <Button icon="trash" variant="danger" onClick={() => void reset()} full>
          {t.settings.resetProgress}
        </Button>
      </Surface>
    </>
  );
}

/** The keys that do what the buttons do, for who has a keyboard. */
function Shortcuts() {
  return (
    <div className={`col ${styles.keyboard}`} style={{ gap: 'var(--gap)' }}>
      <SectionHeader title={t.settings.shortcuts.title} />
      <Surface className={styles.group}>
        {t.settings.shortcuts.groups.map((group, i) => (
          <div key={group.title} className="col" style={{ gap: 12 }}>
            {i > 0 ? <Divider /> : null}
            <Text as="h3" variant="caption" weight="bold" color="primary">
              {group.title}
            </Text>
            <div className={styles.keys}>
              {group.keys.map(([label, ...keys]) => (
                <div key={label} className={styles.key}>
                  <span>{label}</span>
                  <span>
                    {keys.map((key) => (
                      <Kbd key={key}>{key === 'search' ? SEARCH_KEYS : key}</Kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Surface>
    </div>
  );
}

/** The site's mark, quietly at the end of the page. */
function About() {
  return (
    <footer className={styles.about}>
      <Logo size={44} />
      <div>
        <Text as="p" weight="bold" style={{ direction: 'ltr', textAlign: 'start' }}>
          {t.appName}
        </Text>
        <Text as="p" variant="caption" color="muted">
          {`${t.intro.tagline}${t.common.sep}${t.settings.version(APP_VERSION)}`}
        </Text>
      </div>
    </footer>
  );
}

/** A labelled setting. `inline` sits beside the label; `children` go below it. */
function Field({ icon, tone, label, description, inline, children }: { icon: IconName; tone: Tone; label: string; description?: string; inline?: ReactNode; children?: ReactNode }) {
  return (
    <div className={styles.field}>
      <div className={styles.fieldRow}>
        <IconTile icon={icon} tone={tone} size={40} />
        <div className="grow">
          <Text as="p" weight="semibold">
            {label}
          </Text>
          {description ? (
            <Text as="p" variant="caption" color="muted">
              {description}
            </Text>
          ) : null}
        </div>
        {inline}
      </div>
      {children}
    </div>
  );
}
