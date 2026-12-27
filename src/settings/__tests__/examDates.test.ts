/**
 * The plant course's exam date is a default, so a browser that starts fresh studies toward it too,
 * while a date the user removed (or changed) stays as they left it.
 */
import { describe, expect, it, vi } from 'vitest';

import { examStartOf } from '@/features/flashcards/deadline';

const PLANT = 'plant-anatomy-physiology';

/** A store opened over this saved value (as the browser's local storage holds it), or over nothing. */
async function openStore(saved: unknown) {
  vi.stubGlobal('localStorage', {
    getItem: () => (saved === undefined ? null : JSON.stringify(saved)),
    setItem: () => {},
    removeItem: () => {},
  });
  // A fresh copy of the store for each saved value, so it hydrates from that value.
  vi.resetModules();
  return import('../store');
}

describe('exam date default', () => {
  it('is a real date, and the plant course has one', async () => {
    const { DEFAULT_SETTINGS } = await openStore(undefined);
    expect(Object.keys(DEFAULT_SETTINGS.examDates)).toEqual([PLANT]);
    expect(examStartOf(DEFAULT_SETTINGS.examDates[PLANT])).not.toBeNull();
  });

  it('reaches a browser with nothing saved', async () => {
    const { useSettings } = await openStore(undefined);
    expect(useSettings.getState().examDates).toEqual({ [PLANT]: '2027-01-18' });
  });

  it('reaches settings saved before exam dates existed', async () => {
    const { useSettings } = await openStore({ state: { theme: 'dark', newCardsPerDay: 50 }, version: 2 });
    expect(useSettings.getState().examDates).toEqual({ [PLANT]: '2027-01-18' });
    expect(useSettings.getState().theme).toBe('dark');
  });

  it('leaves a date the user removed removed', async () => {
    const { useSettings } = await openStore({ state: { examDates: {} }, version: 3 });
    expect(useSettings.getState().examDates).toEqual({});
  });

  it('keeps a date the user changed', async () => {
    const { useSettings } = await openStore({ state: { examDates: { [PLANT]: '2027-02-01' } }, version: 3 });
    expect(useSettings.getState().examDates).toEqual({ [PLANT]: '2027-02-01' });
  });
});
