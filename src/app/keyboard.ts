/** Whether the keyboard is writing somewhere, or something is open over the page. */
export function keyboardTaken(e: KeyboardEvent): boolean {
  const target = e.target;
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return true;
  return document.querySelector('dialog[open]') !== null;
}
