/** Joins class names, leaving out what is not set. */
export const cx = (...names: (string | 0 | false | null | undefined)[]): string => names.filter(Boolean).join(' ');
