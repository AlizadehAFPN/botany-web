/** Whether Tab has moved through the page since the pointer was last used. A click leaves the focus on a button as well, but there the page's own keys go on. */
let tabbing = false;
window.addEventListener(
  'keydown',
  (e) => {
    if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey) tabbing = true;
  },
  true,
);
window.addEventListener(
  'pointerdown',
  () => {
    tabbing = false;
  },
  true,
);

/** Whether this key presses the button or link that Tab has come to. The options of a question have a role, and rules of their own. */
function pressesFocused(e: KeyboardEvent): boolean {
  if (!tabbing) return false;
  const pressed = e.code === 'Space' ? 'button:not([role])' : /Enter$/.test(e.code) ? 'button:not([role]), a[href]' : null;
  return pressed !== null && document.activeElement?.matches(pressed) === true;
}

/** Whether the keyboard is writing somewhere, is at a button it is about to press, or something is open over the page. */
export function keyboardTaken(e: KeyboardEvent): boolean {
  const target = e.target;
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return true;
  return pressesFocused(e) || document.querySelector('dialog[open]') !== null;
}

/** For the `ref` of what takes the place of what was there, such as the next question: the keyboard goes on from it, no longer from the button that brought it. */
export function takeFocus(element: HTMLElement | null) {
  element?.focus({ preventScroll: true });
}
