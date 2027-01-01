import { useState } from 'react';

import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useChapterProgress } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { randomSeed } from '@/lib/random';
import { Button, confirm, HeroCard, HeroChip, SegmentedControl, Text } from '@/ui';

import { useCourseExams, useLastAnswers, useStartExam } from '../hooks';
import { kindOfCourse } from '../kinds';
import { mockConfig, mockPlans, type MockReach } from '../mock';
import styles from './quiz.module.css';

/**
 * A course's mock exam, the main thing on its page of exams: what it will be, what it is made
 * from (the chapters read, or all of them, where that is a choice), and the one button that
 * starts it or goes on with the one left open.
 */
export function MockCard({ course }: { course: Course }) {
  const catalog = useCatalog();
  const progress = useChapterProgress();
  const answers = useLastAnswers().data;
  const exams = useCourseExams(course.id);
  const { start, busy } = useStartExam();
  const [picked, setPicked] = useState<MockReach | null>(null);
  if (!progress.data || !answers || !exams) return null;
  const plans = mockPlans(catalog, course.id, progress.data);
  if (!plans) return null;

  const kind = kindOfCourse(course.id);
  const plan = plans[plans.choice && picked ? picked : plans.first];
  const unfinished = exams.open.find((a) => a.use === 'mock');
  const begin = async () => {
    if (!(await confirm({ title: t.courseExams.confirmTitle, message: t.courseExams.confirm[kind](plan.count, plan.minutes), confirm: t.courseExams.go, cancel: t.common.cancel }))) return;
    await start(mockConfig(plan, plans.mark, answers, randomSeed()), t.exams.nameOf(t.uses.mock, course.title));
  };

  return (
    <HeroCard pattern="plots" seed={4} className={styles.mock}>
      <div>
        <HeroChip icon="time-outline">{t.courseExams.mockPlan(plan.count, plan.minutes)}</HeroChip>
      </div>
      <div>
        <Text as="h2" variant="headline" weight="extrabold" color="onHero">
          {t.uses.mock}
        </Text>
        <Text as="p" variant="label" color="onHeroMuted">
          {t.courseExams.mockHint}
        </Text>
        <Text as="p" variant="label" color="onHeroMuted">
          {t.kinds.how[kind]}
        </Text>
      </div>
      {unfinished ? (
        <Button to={`/exam/${unfinished.id}`} icon="play" size="lg" variant="onHero" full>
          {t.courseExams.mockResume}
        </Button>
      ) : (
        <>
          {plans.choice ? (
            <SegmentedControl
              label={t.builder.scope}
              options={[
                { value: 'read', label: t.courseExams.reach.read },
                { value: 'all', label: t.courseExams.reach.all },
              ]}
              value={plan.reach}
              onChange={setPicked}
            />
          ) : null}
          <Button icon="ribbon" size="lg" variant="onHero" loading={busy} onClick={() => void begin()} full>
            {t.courseExams.mockStart}
          </Button>
        </>
      )}
    </HeroCard>
  );
}
