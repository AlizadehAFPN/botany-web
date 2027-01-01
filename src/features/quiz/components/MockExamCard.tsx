import { Link, useNavigate } from 'react-router';

import { useCatalog } from '@/catalog/store';
import { useChapterProgress } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { Button, confirm, Icon, IconTile, Pill, Surface, Text } from '@/ui';

import { outOf20 } from '../grading';
import { useAttempts, useCreateExam } from '../hooks';
import { mockConfig, mockPlan } from '../mock';

export interface MockExamCardProps {
  /** The volume's chapters. */
  chapterIds: readonly string[];
  /** The volume's scope (encoded): it marks the volume's mock exams. */
  scope: string;
  /** The volume's name, for the exam's title. */
  title: string;
  /** The course's name, where the cards of several courses stand together. */
  course?: string;
}

export const gradeTone = (score: number) => (score >= 0.8 ? 'success' : score >= 0.5 ? 'warning' : 'danger');

/** A volume's mock exam: the professor's kind of exam, tried at home, from the chapters read so far. Picks up an unfinished one, and shows how the last one went. */
export function MockExamCard({ chapterIds, scope, title, course }: MockExamCardProps) {
  const catalog = useCatalog();
  const progress = useChapterProgress();
  const attempts = useAttempts();
  const create = useCreateExam();
  const navigate = useNavigate();
  if (!progress.data || !attempts.data) return null;

  const plan = mockPlan(catalog, chapterIds, progress.data);
  const mine = attempts.data.filter((a) => a.mock === scope);
  const open = mine.find((a) => a.finishedAt === null);
  const last = mine.find((a) => a.finishedAt !== null && a.score !== null);
  const name = course ? t.mock.titleOf(course) : t.mock.title;
  const start = async () => {
    if (!(await confirm({ title: name, message: t.mock.confirmMessage(plan.count, plan.minutes), confirm: t.mock.go, cancel: t.common.cancel }))) return;
    const id = await create.mutateAsync({ config: mockConfig(plan, scope), title: t.mock.examTitle(title) });
    if (id) void navigate(`/exam/${id}`);
  };

  return (
    <Surface className="col" style={{ display: 'flex', gap: 14 }}>
      <div className="row" style={{ gap: 14 }}>
        <IconTile icon="ribbon" tone="accent" size={48} />
        <div className="grow">
          <Text as="h2" weight="bold" bidi className="balance">
            {name}
          </Text>
          <Text as="p" variant="caption" color="muted">
            {t.mock.about}
          </Text>
        </div>
      </div>
      {open ? (
        <Button to={`/exam/${open.id}`} icon="play" full>
          {t.mock.resume}
        </Button>
      ) : plan.count > 0 ? (
        <>
          <Button icon="ribbon" variant="tonal" loading={create.isPending} onClick={() => void start()} full>
            {t.mock.start}
          </Button>
          <Text as="p" variant="caption" color="muted" center>
            {t.mock.plan(plan.count, plan.chapterIds.length, plan.minutes)}
          </Text>
        </>
      ) : (
        <Text as="p" variant="caption" color="muted">
          {t.mock.notYet}
        </Text>
      )}
      {last?.score != null ? (
        <Link to={`/exam/${last.id}/result`} className="row" style={{ gap: 8 }}>
          <Text variant="caption" color="muted" className="grow">
            {t.mock.last}
          </Text>
          <Pill tone={gradeTone(last.score)}>{t.exam.outOf20(outOf20(last.score))}</Pill>
          <Icon name="chevron-forward" size={16} style={{ color: 'var(--text-faint)' }} />
        </Link>
      ) : null}
    </Surface>
  );
}
