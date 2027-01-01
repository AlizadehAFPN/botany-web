import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { create } from 'zustand';

import { t } from '@/i18n/fa';

import { Button } from './Button';
import { cx } from './cx';
import styles from './Dialog.module.css';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface DialogProps {
  children: ReactNode;
  onClose: () => void;
  label: string;
  className?: string;
  style?: CSSProperties;
}

/** A window over the page, on the browser's own dialog: Escape and a click beside it close it, and focus stays in it. */
export function Dialog({ children, onClose, label, className, style }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  // Open before the effects of what is in it, which may want to measure or to take the focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
      // In a list the focus starts at the entry one is at, not at the first.
      dialog.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
    }
    const cancel = (e: Event) => {
      e.preventDefault();
      close.current();
    };
    dialog.addEventListener('cancel', cancel);
    return () => {
      dialog.removeEventListener('cancel', cancel);
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      data-paper
      aria-label={label}
      className={cx(styles.dialog, className)}
      style={style}
      onMouseDown={(e) => {
        // On the shade itself: the dialog's own box covers everything else in it.
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onClose();
      }}>
      {children}
    </dialog>
  );
}

interface Question {
  title: string;
  message?: string;
  confirm: string;
  cancel?: string;
  danger?: boolean;
}

interface Asked extends Question {
  answer: (yes: boolean) => void;
}

const useConfirmStore = create<{ asked: Asked | null }>(() => ({ asked: null }));

/** Asks before something that cannot be taken back; resolves to whether the answer was yes. */
export function confirm(question: Question): Promise<boolean> {
  useConfirmStore.getState().asked?.answer(false);
  return new Promise((resolve) => {
    useConfirmStore.setState({
      asked: {
        ...question,
        answer: (yes) => {
          useConfirmStore.setState({ asked: null });
          resolve(yes);
        },
      },
    });
  });
}

/** Sits once, at the root: shows what `confirm` asks. */
export function ConfirmHost() {
  const asked = useConfirmStore((s) => s.asked);
  if (!asked) return null;
  return (
    <Dialog key={asked.title} label={asked.title} onClose={() => asked.answer(false)}>
      <div className={styles.confirm}>
        <Text as="h2" variant="title" weight="extrabold">
          {asked.title}
        </Text>
        {asked.message ? (
          <Text as="p" variant="label" color="muted">
            {asked.message}
          </Text>
        ) : null}
        <div className={styles.actions}>
          <Button variant={asked.danger ? 'solidDanger' : 'primary'} onClick={() => asked.answer(true)} autoFocus>
            {asked.confirm}
          </Button>
          <Button variant="outline" onClick={() => asked.answer(false)}>
            {asked.cancel ?? t.common.cancel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

interface Toast {
  id: number;
  text: string;
  icon: IconName;
}

const useToastStore = create<{ toasts: Toast[] }>(() => ({ toasts: [] }));
let lastToast = 0;

/** A short word at the foot of the page, gone after a moment. */
export function toast(text: string, icon: IconName = 'checkmark-circle'): void {
  const id = ++lastToast;
  useToastStore.setState((s) => ({ toasts: [...s.toasts.slice(-1), { id, text, icon }] }));
  setTimeout(() => useToastStore.setState((s) => ({ toasts: s.toasts.filter((one) => one.id !== id) })), 3200);
}

export function ToastHost() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className={styles.toasts} role="status">
      {toasts.map((one) => (
        <div key={one.id} className={styles.toast}>
          <Icon name={one.icon} size={18} />
          {one.text}
        </div>
      ))}
    </div>
  );
}
