import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { FormulaText } from '../components/FormulaText';

describe('FormulaText', () => {
  const html = (text: string) => renderToStaticMarkup(createElement(FormulaText, { text }));
  const words = (markup: string) => markup.replace(/<[^>]+>/g, '');

  it('keeps the marks of a formula around its parts, so that the comma after it stays after it', () => {
    const text = 'رابطهٔ (\u2066y = (a + b) × (c + d)\u2069)، بعد';
    const markup = html(text);
    expect(markup).toContain('<bdi dir="ltr">\u2066y');
    expect(markup).toContain('\u2069</bdi>)،</span>');
    expect(words(markup)).toBe(text);
  });

  it('leaves text without a formula as it is', () => {
    expect(html('یک جملهٔ فارسی')).toBe('یک جملهٔ فارسی');
    expect(html('یون \u2066Ca²⁺\u2069 است')).toBe('یون \u2066Ca²⁺\u2069 است');
  });
});
