import { describe, expect, it } from 'vitest';

import { detectDirection, joinPunctuation, keepTermsTogether, splitFormulas } from '../bidi';

describe('detectDirection', () => {
  it('reads a Persian sentence right-to-left even when it starts with an English term', () => {
    expect(detectDirection('DNA هسته همراه با هیستون (که با هم ارتباط نزدیک دارند)')).toBe('rtl');
    expect(detectDirection('TEM: میکروسکوپ الکترونی گذاره')).toBe('rtl');
  });

  it('keeps Persian text with English terms inside right-to-left', () => {
    expect(detectDirection('از کلمهٔ Cella به معنی «فضای میان‌تهی»')).toBe('rtl');
  });

  it('does not count an English glossary term in parentheses', () => {
    expect(detectDirection('فضاهای بین‌سلولی (intercellular space)')).toBe('rtl');
    expect(detectDirection('چوب‌پنبه‌ای شدن (suberification)')).toBe('rtl');
    expect(detectDirection('(intercellular space)')).toBe('ltr');
  });

  it('reads English text left-to-right, even with a Persian word in it', () => {
    expect(detectDirection('C5H10O5')).toBe('ltr');
    expect(detectDirection('Allium cepa (پیاز)')).toBe('ltr');
  });

  it('breaks a tie by the first letter', () => {
    expect(detectDirection('ab سل', 'rtl')).toBe('ltr');
    expect(detectDirection('سل ab', 'ltr')).toBe('rtl');
  });

  it('does not count formulas set apart in directional isolates', () => {
    const iso = (s: string) => `⁦${s}⁩`;
    expect(detectDirection(`ب) ${iso('1.6022 × 10⁻¹⁹ ÷ 6.64 × 10⁻²⁴ = 2.41 × 10⁴ C/g')}`)).toBe('rtl');
    expect(detectDirection(`| تامسون | ${iso('evH = eE → v = E/H')} | ${iso('e/m = E/rH²')} |`)).toBe('rtl');
    expect(detectDirection(iso('x = (m₂ − M) / (m₂ − m₁)'), 'rtl')).toBe('rtl');
    expect(detectDirection(iso('Ze²/r² = mv²/r'), 'ltr')).toBe('ltr');
    expect(detectDirection(`Allium cepa ${iso('n = 8')}`, 'rtl')).toBe('ltr');
  });

  it('falls back when there are no letters', () => {
    expect(detectDirection('1-2 (3)', 'rtl')).toBe('rtl');
    expect(detectDirection('', 'ltr')).toBe('ltr');
  });
});

describe('keepTermsTogether', () => {
  it('joins the words of an English term in parentheses', () => {
    expect(keepTermsTogether('غشای پلاسمایی (plasma membrane) یا پلاسمالما')).toBe(
      'غشای پلاسمایی (plasma\u00A0membrane) یا پلاسمالما',
    );
  });

  it('leaves Persian text in parentheses and other spaces alone', () => {
    const text = 'دیواره (به تعبیر کتاب «قشر اولیهٔ سلول») ساخته می‌شود';
    expect(keepTermsTogether(text)).toBe(text);
  });
});

describe('splitFormulas', () => {
  const iso = (s: string) => `\u2066${s}\u2069`;

  it('sets a formula apart from the words around it', () => {
    expect(splitFormulas(`غلظت سدیم ${iso('1000 × 23 = 23000')} است`)).toEqual(['غلظت سدیم ', [[['\u20661000 × 23'], ['= 23000\u2069']]], ' است']);
  });

  it('keeps the brackets and the punctuation that stand right against it with it', () => {
    expect(splitFormulas(`یون (${iso('n + 1')})، بعد`)).toEqual(['یون ', ['(', [['\u2066n + 1\u2069']], ')،'], ' بعد']);
  });

  it('leaves a formula no line is cut in as plain text', () => {
    const text = `یون ${iso('Ca²⁺')} و (${iso('H₂O')})، بعد`;
    expect(splitFormulas(text)).toEqual([text]);
    expect(splitFormulas('یک جملهٔ فارسی')).toEqual(['یک جملهٔ فارسی']);
    expect(splitFormulas('')).toEqual([]);
  });

  it('keeps one that holds a slash, brackets side by side or a space', () => {
    for (const formula of ['m/s', '[H⁺][OH⁻]', '10\u00A0mL', '0.50 g']) expect(splitFormulas(iso(formula))).toEqual([[[[iso(formula)]]]]);
  });

  it('cuts a long part before an operator, but never a number before its power of ten', () => {
    expect(splitFormulas(iso('z = (7.0 × 10⁻³) ÷ (2.5 × 10⁻⁸) ≈ 2.8 × 10⁵'))).toEqual([
      [[['\u2066z'], ['= (7.0 × 10⁻³)', '÷ (2.5 × 10⁻⁸)'], ['≈ 2.8 × 10⁵\u2069']]],
    ]);
  });

  it('knows a decimal number and a power of ten in Persian digits', () => {
    const text = `عدد ${iso('۱٫۲۵')} است`;
    expect(splitFormulas(text)).toEqual([text]);
    expect(splitFormulas(iso('x = ۲٫۵ × ۱۰⁻⁴ + ۳٫۵ × ۱۰⁻⁴'))).toEqual([[[['\u2066x'], ['= ۲٫۵ × ۱۰⁻⁴', '+ ۳٫۵ × ۱۰⁻⁴\u2069']]]]);
  });

  it('loses nothing but the spaces it cuts at', () => {
    const text = `الف ${iso('a + b = c')}، ب (${iso('x / y / z + 1000 × 2000 → 3')}): ج`;
    const whole = splitFormulas(text)
      .map((piece) => (typeof piece === 'string' ? piece : piece.map((part) => (typeof part === 'string' ? part : part.map((p) => p.join(' ')).join(' '))).join('')))
      .join('');
    expect(whole).toBe(text);
  });
});

describe('joinPunctuation', () => {
  const formula = '\u2066H₂O + CO₂\u2069';
  const texts = (runs: string[]) => joinPunctuation(runs.map((text) => ({ text }))).map((run) => run.text);

  it('gives a formula the mark after it, and the bracket before it', () => {
    expect(texts([`حاصل ${formula}`, '، بعد'])).toEqual([`حاصل ${formula}،`, ' بعد']);
    expect(texts(['مواد (', formula, ') و بعد'])).toEqual(['مواد ', `(${formula})`, ' و بعد']);
    expect(texts([formula, '.'])).toEqual([`${formula}.`]);
  });

  it('leaves words, spaces and runs without a formula alone', () => {
    expect(texts([formula, ' و بعد'])).toEqual([formula, ' و بعد']);
    expect(texts([formula, 'ها'])).toEqual([formula, 'ها']);
    const runs = [{ text: 'یک' }, { text: '، دو' }];
    expect(joinPunctuation(runs)).toBe(runs);
  });
});
