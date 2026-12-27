import { LOGO } from '../logo.gen';

export interface LogoProps {
  size?: number;
  /** The colors for where it stands: light, on the forest; or on paper. */
  tone?: 'light' | 'paper';
  className?: string;
}

/** The mark alone: a vine that circles a seed. */
export function Logo({ size = 40, tone = 'light', className }: LogoProps) {
  const [vine, leaf, vein, seed] = tone === 'light' ? ['#f7f3ec', '#a9ce84', '#d3e9ae', '#e9b562'] : ['var(--logo-vine, #3f6b3a)', '#6e9a5c', '#9cc487', '#b97a1f'];
  return (
    <svg viewBox="212 212 600 600" width={size} height={size} aria-hidden className={className} style={{ flex: 'none' }}>
      <path d={LOGO.vine} fill={vine} />
      {LOGO.ends.map(([x, y, r]) => (
        <circle key={`${x}`} cx={x} cy={y} r={r} fill={vine} />
      ))}
      <path d={LOGO.leaf} fillRule="evenodd" fill={leaf} />
      <path d={LOGO.vein} fill={vein} />
      <circle cx={LOGO.seed[0]} cy={LOGO.seed[1]} r={LOGO.seed[2]} fill={seed} />
    </svg>
  );
}
