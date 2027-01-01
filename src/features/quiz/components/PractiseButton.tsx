import { useNavigate } from 'react-router';

import type { OpenQuestion } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { Button, type ButtonProps } from '@/ui';

import { useCreateExam, useLastAnswers } from '../hooks';
import { PRACTICE_SIZE, practiceConfig, practiceSet } from '../likely';

/** Starts a sitting of practice over these questions: ten of them, each marked as soon as it is written. */
export function PractiseButton({ title, questions, label, ...look }: { title: string; questions: readonly OpenQuestion[]; label: (n: number) => string } & Pick<ButtonProps, 'size' | 'variant' | 'className'>) {
  const answers = useLastAnswers().data;
  const create = useCreateExam();
  const navigate = useNavigate();
  const start = async () => {
    if (!answers) return;
    const id = await create.mutateAsync({ config: practiceConfig(practiceSet(questions, answers)), title: t.likely.practiceTitle(title) });
    if (id) void navigate(`/exam/${id}`);
  };
  return (
    <Button icon="create-outline" loading={create.isPending} disabled={!answers} onClick={() => void start()} {...look}>
      {label(Math.min(PRACTICE_SIZE, questions.length))}
    </Button>
  );
}
