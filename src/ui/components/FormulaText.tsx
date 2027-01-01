import { Fragment, type ReactNode } from 'react';

import { splitFormulas, type Formula } from '@/ui/bidi';

import styles from './FormulaText.module.css';

export interface FormulaTextProps {
  text: string;
  /** Shows a piece of the text, where more is to be seen in it than its words (the ones a search matched). */
  render?: (piece: string) => ReactNode;
}

/** Where a formula may go on in the next line. */
const Cut = () => <span className={styles.cut}> </span>;

/** A part longer than this (in characters) is words or a list, not a formula: it wraps at any space. */
const LONG = 24;

/**
 * Text whose formulas are kept whole: one that does not fit in the rest of a line goes to the next,
 * together with the brackets and the comma around it. One wider than a whole line is cut where a
 * hand would cut it (see splitFormulas).
 */
export function FormulaText({ text, render = (piece) => piece }: FormulaTextProps): ReactNode {
  // Most texts have no formula in them.
  if (!text.includes('\u2069')) return render(text);
  return splitFormulas(text).map((piece, i) =>
    typeof piece === 'string' ? (
      <Fragment key={i}>{render(piece)}</Fragment>
    ) : (
      <span key={i} className={styles.word}>
        {piece.map((part, j) => (typeof part === 'string' ? <Fragment key={j}>{render(part)}</Fragment> : <FormulaView key={j} formula={part} render={render} />))}
      </span>
    ),
  );
}

/** The invisible marks a formula stands between in the text. */
const MARKS = /[\u2066-\u2069]/g;

/**
 * The marks go around the parts, never into one: a part is a box of its own, and with one mark in it
 * the other stays open to the end of the line, where it takes the comma after the formula to its front.
 */
function FormulaView({ formula, render }: { formula: Formula; render: (piece: string) => ReactNode }) {
  const show = (marked: string) => {
    const piece = marked.replace(MARKS, '');
    return piece.length > LONG ? <span className={styles.loose}>{render(piece)}</span> : render(piece);
  };
  const withCuts = (pieces: ReactNode[]) =>
    pieces.map((piece, i) => (
      <Fragment key={i}>
        {i > 0 ? <Cut /> : null}
        {piece}
      </Fragment>
    ));
  return (
    <bdi dir="ltr">
      {'\u2066'}
      {withCuts(formula.map((part) => (part.length > 1 ? <span className={styles.part}>{withCuts(part.map(show))}</span> : show(part[0]))))}
      {'\u2069'}
    </bdi>
  );
}
