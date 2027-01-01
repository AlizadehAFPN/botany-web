import type { To } from 'react-router';

import { useCatalog } from '@/catalog/store';
import { reviewPath } from '@/features/library/components/Study';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { useSettings } from '@/settings/store';
import { Button, cx, Glyph, Surface, Text } from '@/ui';

import { useGuide } from '../hooks';
import type { GuideStep } from '../steps';
import styles from './guide.module.css';

/**
 * «از کجا شروع کنم؟»: the first steps, ticked off as they are done, with a button for the next
 * one. It leaves by itself once all are done, or when it is put away; the full guide stays in
 * the settings.
 */
export function StartCard() {
  const catalog = useCatalog();
  const guide = useGuide();
  const dismissed = useSettings((s) => s.guideDismissed);
  const update = useSettings((s) => s.update);
  const empty = catalog.courses.length === 0;
  // With no course there is nothing else on the page, so it stays whatever was chosen before.
  if (!guide || guide.next === null || (dismissed && !empty)) return null;

  const ways: Record<GuideStep, To> = {
    course: '/courses',
    // With one course there is nothing to choose: straight to its shelf.
    read: catalog.courses.length === 1 ? `/course/${catalog.courses[0].id}` : '/library',
    review: reviewPath('all', 'due'),
    exam: '/exams',
  };

  return (
    <Surface className={styles.start}>
      <div>
        <Text as="h2" variant="headline" weight="extrabold">
          {t.guide.start}
        </Text>
        <Text as="p" variant="label" color="muted">
          {guide.done > 0 ? t.guide.progress(guide.done, guide.steps.length) : t.guide.startHint}
        </Text>
      </div>
      <ol className={styles.steps}>
        {guide.steps.map(({ step, done }, i) => {
          const current = step === guide.next;
          return (
            <li key={step} className={cx(styles.step, done && styles.done, current && styles.current)}>
              <span className={styles.mark}>{done ? <Glyph name="check-bold" size={16} /> : faDigits(i + 1)}</span>
              <div className="grow">
                <Text as="h3" weight={current ? 'bold' : 'semibold'} color={done ? 'muted' : 'text'}>
                  {t.guide.steps[step].title}
                </Text>
                {/* Before the first course every step says what it is; after it, only the one to do now. */}
                {done || (!empty && !current) ? null : (
                  <Text as="p" variant="label" color="muted">
                    {t.guide.steps[step].text}
                  </Text>
                )}
                {current ? (
                  <Button to={ways[step]} icon="arrow-forward" iconAfter variant={empty ? 'primary' : 'tonal'} className={styles.action}>
                    {t.guide.steps[step].action}
                  </Button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      <div className={styles.foot}>
        <Button to="/guide" variant="ghost" size="sm" icon="help-circle-outline">
          {t.guide.more}
        </Button>
        {empty ? null : (
          <Button variant="ghost" size="sm" onClick={() => update({ guideDismissed: true })}>
            {t.guide.dismiss}
          </Button>
        )}
      </div>
    </Surface>
  );
}
