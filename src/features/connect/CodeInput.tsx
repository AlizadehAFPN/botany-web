import { useRef, useState, type Ref } from 'react';

import { cx } from '@/ui';

import styles from './connect.module.css';

export const CODE_LENGTH = 24;
const GROUP = 4;

/** What was typed or pasted, as the letters and digits of a code: any case, dashes, Persian digits. */
export function codeCharacters(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1')
    .slice(0, CODE_LENGTH);
}

export interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  invalid?: boolean;
  disabled?: boolean;
  describedBy?: string;
  ref?: Ref<HTMLInputElement>;
}

/**
 * The field for a sync code: six groups of four cells. The cells are a picture of one ordinary
 * input lying over them, so pasting, selecting and password managers work as in any field.
 */
export function CodeInput({ value, onChange, label, invalid, disabled, describedBy, ref }: CodeInputProps) {
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The next character always goes at the end.
  const toEnd = () => {
    const length = input.current?.value.length ?? 0;
    input.current?.setSelectionRange(length, length);
  };
  const caret = focused ? Math.min(value.length, CODE_LENGTH - 1) : -1;
  return (
    <div className={cx(styles.code, invalid && styles.invalid, disabled && styles.off)}>
      <div className={styles.groups} aria-hidden>
        {Array.from({ length: CODE_LENGTH / GROUP }, (_, g) => (
          <div key={g} className={styles.group}>
            {Array.from({ length: GROUP }, (_, i) => {
              const at = g * GROUP + i;
              return (
                <span key={at} className={cx(styles.cell, at < value.length && styles.filled, at === caret && styles.caret)}>
                  {value[at]}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <input
        ref={(node) => {
          input.current = node;
          if (typeof ref === 'function') return ref(node);
          if (ref) ref.current = node;
        }}
        className={styles.input}
        value={value}
        onChange={(e) => onChange(codeCharacters(e.target.value))}
        onFocus={() => {
          setFocused(true);
          requestAnimationFrame(toEnd);
        }}
        onBlur={() => setFocused(false)}
        onClick={toEnd}
        name="sync-code"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        disabled={disabled}
        dir="ltr"
        autoComplete="off"
        autoCapitalize="characters"
        autoCorrect="off"
        spellCheck={false}
      />
    </div>
  );
}
