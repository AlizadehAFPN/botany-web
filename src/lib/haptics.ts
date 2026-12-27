import { getSettings } from '@/settings/store';

/** Whether this device can vibrate for a page (Android phones; not iOS, not computers). */
export const canVibrate = typeof navigator !== 'undefined' && 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches;

/** A short vibration that respects the user's setting; nothing where the device cannot. */
function run(pattern: number | number[]) {
  if (canVibrate && getSettings().haptics) navigator.vibrate(pattern);
}

export const haptics = {
  tap: () => run(6),
  impact: () => run(12),
  success: () => run([12, 60, 18]),
  error: () => run([24, 50, 24]),
};
