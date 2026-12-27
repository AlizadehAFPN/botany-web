import { motion } from 'motion/react';
import { Link, useLocation } from 'react-router';

import { t } from '@/i18n/fa';
import { Icon } from '@/ui';

import { NAV, sectionOf } from './nav';
import styles from './Root.module.css';

/** The main pages on a phone, within reach of the thumb. */
export function TabBar() {
  const section = sectionOf(useLocation().pathname);
  return (
    <nav data-glass className={styles.tabs} aria-label={t.shell.main}>
      {NAV.map((item) => {
        const current = item.to === section;
        return (
          <Link key={item.to} to={item.to} className={styles.tab} aria-current={current ? 'page' : undefined}>
            {current ? <motion.span layoutId="tab" className={styles.indicator} transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} /> : null}
            <Icon name={current ? item.active : item.icon} size={22} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
