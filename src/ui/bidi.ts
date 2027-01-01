/**
 * Text direction helpers. The app layout is right-to-left, but content may be
 * Persian, English or mixed. Each paragraph takes the direction of the script most
 * of its letters are written in, so a Persian sentence that happens to start with
 * an English term (DNA, TEM, …) still reads right-to-left. Text in parentheses is
 * left out of the count: it is usually a glossary term, as in
 * «فضای بین‌سلولی (intercellular space)».
 */
export type Direction = 'rtl' | 'ltr';

const RTL_CHAR = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const LTR_CHAR = /[A-Za-zÀ-ɏͰ-ϿЀ-ӿ]/;

export const appDirection: Direction = 'rtl';

/**
 * Direction of the script most letters are written in, not counting text in
 * parentheses (unless that is all there is). A tie goes to the first letter's
 * script; text with no letters at all (digits, symbols) gets `fallback`.
 *
 * Text inside a directional isolate (U+2066 to U+2068 … U+2069) never counts: the
 * content marks formulas and symbols in Persian sentences that way, as in
 * «یون ⁦S²⁻⁩ هجده الکترون دارد», and they must not turn the sentence around.
 * A line that is nothing but isolates (a formula on its own) gets `fallback`.
 */
export function detectDirection(text: string, fallback: Direction = appDirection): Direction {
  const open = withoutIsolates(text);
  if (open !== text && !hasLetter(open)) return fallback;
  const outside = withoutParentheses(open);
  if (outside !== open && hasLetter(outside)) return countDirection(outside, fallback);
  return countDirection(open, fallback);
}

const ISOLATE = /[⁦-⁨][^⁦-⁩]*(?:⁩|$)/g;

function withoutIsolates(text: string): string {
  return text.replace(ISOLATE, ' ');
}

const PARENTHESIZED = /\([^()]*\)/g;

function withoutParentheses(text: string): string {
  let out = text;
  for (let prev = ''; prev !== out; ) {
    prev = out;
    out = out.replace(PARENTHESIZED, ' ');
  }
  return out;
}

function hasLetter(text: string): boolean {
  for (const ch of text) if (RTL_CHAR.test(ch) || LTR_CHAR.test(ch)) return true;
  return false;
}

function countDirection(text: string, fallback: Direction): Direction {
  let rtl = 0;
  let ltr = 0;
  let first: Direction | null = null;
  for (const ch of text) {
    if (RTL_CHAR.test(ch)) {
      rtl++;
      first ??= 'rtl';
    } else if (LTR_CHAR.test(ch)) {
      ltr++;
      first ??= 'ltr';
    }
  }
  if (rtl !== ltr) return rtl > ltr ? 'rtl' : 'ltr';
  return first ?? fallback;
}

const PARENTHESIZED_TERM = /\(([A-Za-z][A-Za-z0-9.\- ]*)\)/g;

/**
 * Joins the words of an English term in parentheses with non-breaking spaces, so
 * «غشای پلاسمایی (plasma membrane)» never wraps between "plasma" and "membrane" —
 * in a right-to-left line that split puts each half and parenthesis on a different line.
 */
export function keepTermsTogether(text: string): string {
  return text.replace(PARENTHESIZED_TERM, (term) => term.replace(/ /g, '\u00A0'));
}

/**
 * A formula in the parts a line too narrow for it is cut in, as a hand would cut it: before a sign
 * of relation, «(8.4 × 10⁻³) ÷ 2» and below it «= 4.2 × 10⁻³ mol»; and only a part that is still
 * too wide before an operator.
 */
export type Formula = string[][];

/** A word of a text with the formulas in it, such as «(H₂O + CO₂)،»: where the whole fits in a line, it stands on one. */
export type FormulaWord = (string | Formula)[];

/** What no space divides and has a formula in it. */
const FORMULA_WORD = /[^ \n\u2066-\u2069]*(?:[\u2066-\u2068][^\u2066-\u2069]*\u2069[^ \n\u2066-\u2069]*)+/g;
const FORMULA = /([\u2066-\u2068][^\u2066-\u2069]*\u2069)/;
/** A formula no line is ever cut in: letters and digits side by side, as in «H₂O» or «Ca²⁺». */
const ONE_PIECE = /^[\u2066-\u2068][\p{L}\p{M}\p{N}⁺⁻₊₋.٫]*\u2069$/u;

const RELATION = / (?=[=≈≠∝<>≤≥→⇌↔])/;
/** «4.2 × 10⁻³» is one number, in Persian digits too, and is not cut at its sign. */
const OPERATOR = / (?=[+−×÷±·](?!\s(?:10|۱۰)[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻])|\/ )/;
/** A part no longer than this (in characters) fits in any line, and in any column of a table. */
const SHORT = 16;

/**
 * Takes a text apart into plain text and the words with a formula in them that a line could be cut
 * in. In a right-to-left paragraph such a formula goes on at the far end of the next line, and its
 * two halves are hard to read as one.
 */
export function splitFormulas(text: string): (string | FormulaWord)[] {
  const pieces: (string | FormulaWord)[] = [];
  let plain = '';
  let end = 0;
  for (const match of text.matchAll(FORMULA_WORD)) {
    plain += text.slice(end, match.index);
    end = match.index + match[0].length;
    const word = match[0].split(FORMULA).filter((part) => part !== '');
    if (word.every((part) => !FORMULA.test(part) || ONE_PIECE.test(part))) {
      plain += match[0];
      continue;
    }
    if (plain) pieces.push(plain);
    plain = '';
    pieces.push(word.map((part) => (FORMULA.test(part) ? formulaParts(part) : part)));
  }
  plain += text.slice(end);
  if (plain) pieces.push(plain);
  return pieces;
}

function formulaParts(formula: string): Formula {
  return formula.split(RELATION).map((part) => (part.length > SHORT ? part.split(OPERATOR) : [part]));
}

/** Punctuation that stands right after a formula, and right before one. */
const AFTER = /^[^\s\u2066-\u2069\p{L}\p{N}]+/u;
const BEFORE = /[(«[]+$/;

/**
 * Gives a formula the punctuation that stands right against it, where the two are in different runs
 * of a line («**H₂O + CO₂**،» is a bold run and a plain one): a comma left to the next run could
 * open the next line by itself.
 */
export function joinPunctuation<T extends { text: string }>(runs: readonly T[]): readonly T[] {
  if (runs.length < 2 || !runs.some((run) => run.text.includes('\u2069'))) return runs;
  const joined = runs.map((run) => ({ ...run }));
  for (let i = 1; i < joined.length; i++) {
    const [before, after] = [joined[i - 1], joined[i]];
    if (before.text.endsWith('\u2069')) {
      const mark = AFTER.exec(after.text)?.[0] ?? '';
      before.text += mark;
      after.text = after.text.slice(mark.length);
    } else if (/^[\u2066-\u2068]/.test(after.text)) {
      const mark = BEFORE.exec(before.text)?.[0] ?? '';
      before.text = before.text.slice(0, before.text.length - mark.length);
      after.text = mark + after.text;
    }
  }
  return joined.filter((run) => run.text !== '');
}
