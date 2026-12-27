import { t } from '@/i18n/fa';
import { cx, Icon, IconButton } from '@/ui';

import { toggleAsk, useAskOpen } from '../focus';
import styles from './AskButton.module.css';

/** Opens the ask panel about the page on screen; it is on every page. */
export function AskButton({ look = 'pill' }: { look?: 'pill' | 'plain' | 'paper' }) {
  const open = useAskOpen();
  if (look !== 'pill') return <IconButton look={look} icon="chatbubbles-outline" label={t.ask.title} onClick={toggleAsk} expanded={open} size={look === 'plain' ? 44 : 42} />;
  return (
    <button type="button" className={cx(styles.pill, open && styles.open)} onClick={toggleAsk} aria-expanded={open} title={`${t.ask.title} (A)`}>
      <Icon name={open ? 'chatbubbles' : 'chatbubbles-outline'} size={18} />
      {t.ask.button}
    </button>
  );
}
