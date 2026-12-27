import { useEffect, useState } from 'react';

import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { cx } from '@/ui';
import { LOGO } from '@/ui/logo.gen';

import styles from './LaunchIntro.module.css';

/** Seen in this tab already: coming back to the site or reloading it does not play it again. */
const SEEN = 'botany.intro';
const LENGTH = 2800;

const [CX, CY] = LOGO.seed;
/** The circle the vine follows, from its tail counter-clockwise to the leaf: what uncovers it as it grows. */
const R = 254;
const at = (degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return `${CX + R * Math.sin(a)} ${CY - R * Math.cos(a)}`;
};
const SWEEP = `M${at(-26)} A${R} ${R} 0 1 0 ${at(62)}`;
/** Where the leaf joins the vine; it unfolds from there. */
const LEAF_BASE = `${LOGO.ends[1][0]}px ${LOGO.ends[1][1]}px`;

function shouldPlay(): boolean {
  if (!features.launchIntro) return false;
  try {
    return sessionStorage.getItem(SEEN) === null;
  } catch {
    return false;
  }
}

/**
 * The logo coming to life when the site is opened, as in the phone app: the seed beats once, the
 * vine grows round it (the circle of review), the leaf unfolds and the name rises. A click or any
 * key skips it.
 */
export function LaunchIntro() {
  const [stage, setStage] = useState<'playing' | 'leaving' | 'done'>(() => (shouldPlay() ? 'playing' : 'done'));
  useEffect(() => {
    if (stage === 'done') return;
    try {
      sessionStorage.setItem(SEEN, '1');
    } catch {
      // Without storage it simply plays again next time.
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => setStage('done'), stage === 'leaving' ? 300 : still ? 1000 : LENGTH);
    const skip = () => setStage((s) => (s === 'playing' ? 'leaving' : s));
    window.addEventListener('keydown', skip);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', skip);
    };
  }, [stage]);
  if (stage === 'done') return null;
  return (
    <button type="button" tabIndex={-1} className={cx(styles.intro, stage === 'leaving' && styles.leaving)} onClick={() => setStage('leaving')} aria-label={`${t.appName}. ${t.intro.skip}`}>
      <span className={styles.mark}>
        <span className={styles.glow} />
        <svg viewBox="212 212 600 600" aria-hidden style={{ position: 'relative' }}>
          <mask id="vine-growing" maskUnits="userSpaceOnUse" x="150" y="150" width="724" height="724">
            <path d={SWEEP} pathLength={1} fill="none" stroke="#fff" strokeWidth={130} className={styles.sweep} />
          </mask>
          <circle cx={CX} cy={CY} r={R + 24} fill="none" stroke="#a9ce84" strokeWidth={5} className={styles.ripple} />
          <g mask="url(#vine-growing)" fill="#f7f3ec">
            <path d={LOGO.vine} />
            {LOGO.ends.map(([x, y, r]) => (
              <circle key={x} cx={x} cy={y} r={r} />
            ))}
          </g>
          <g className={styles.leaf} style={{ transformOrigin: LEAF_BASE }}>
            <path d={LOGO.leaf} fillRule="evenodd" fill="#a9ce84" />
            <path d={LOGO.vein} fill="#d3e9ae" />
          </g>
          <circle cx={CX} cy={CY} r={LOGO.seed[2]} fill="#e9b562" className={styles.seed} />
        </svg>
      </span>
      <span className={styles.name}>{t.appName}</span>
      <span className={styles.tagline}>{t.intro.tagline}</span>
    </button>
  );
}
