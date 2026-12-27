/**
 * Tells the other open tabs that something changed, so each shows the same progress and the
 * same courses. They share one database; only what is on screen has to be read again.
 */
export type Change = 'progress' | 'courses';

const NAME = 'botany';
let channel: BroadcastChannel | null | undefined;

function open(): BroadcastChannel | null {
  if (channel === undefined) channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAME);
  return channel;
}

export function announce(change: Change): void {
  open()?.postMessage(change);
}

/** Calls `listener` when another tab announces a change; returns how to stop listening. */
export function onAnnounced(listener: (change: Change) => void): () => void {
  const from = open();
  if (!from) return () => {};
  const receive = (event: MessageEvent<Change>) => listener(event.data);
  from.addEventListener('message', receive);
  return () => from.removeEventListener('message', receive);
}
