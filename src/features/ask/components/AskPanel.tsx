import { useEffect } from 'react';
import { useLocation } from 'react-router';

import { useBackCloses } from '@/app/overlays';
import { useCatalog } from '@/catalog/store';
import { t } from '@/i18n/fa';
import { confirm, Icon, IconButton, Text } from '@/ui';
import { usePhone } from '@/ui/media';

import { closeAsk, useAskOpen, useCurrentFocus } from '../focus';
import { threadOf, useAskChat } from '../store';
import styles from './AskPanel.module.css';
import { Conversation } from './Conversation';

/**
 * Questions about the page beside it. The panel stays open from page to page and follows them: each
 * page of the notes keeps its own conversation. On a phone it covers the page, and going to another closes it.
 */
export function AskPanel() {
  const open = useAskOpen();
  const phone = usePhone();
  const { pathname } = useLocation();
  useEffect(() => {
    if (phone) closeAsk();
  }, [pathname, phone]);
  // On a phone it is over the page, so going back closes it.
  useBackCloses(closeAsk, open && phone);
  return open ? <Panel /> : null;
}

function Panel() {
  const catalog = useCatalog();
  const focus = useCurrentFocus();
  const { exchanges, clear } = useAskChat(focus);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) closeAsk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const confirmClear = async () => {
    if (await confirm({ title: t.ask.clearTitle, message: t.ask.clearMessage, confirm: t.ask.clearConfirm, danger: true })) clear();
  };
  return (
    <aside data-paper className={styles.panel} aria-label={t.ask.title}>
      <div className={styles.head}>
        <Icon name="chatbubbles" size={20} />
        <Text as="h2" weight="bold" className="grow">
          {t.ask.title}
        </Text>
        {exchanges.length > 0 ? <IconButton look="plain" icon="trash-outline" label={t.ask.clear} onClick={() => void confirmClear()} size={40} /> : null}
        <IconButton look="plain" icon="close" label={t.common.close} onClick={closeAsk} size={40} />
      </div>
      <Conversation key={threadOf(catalog, focus)} focus={focus} />
    </aside>
  );
}
