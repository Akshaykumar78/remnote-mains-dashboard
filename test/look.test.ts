import { describe, expect, it } from 'vitest';
import { cssString, pageCss, splitTitle } from '../src/lib/look';
import { buildIndex, type RawCard } from '../src/lib/model';
import { rem, rev } from './base';

const REMS = [
  rem('page', null, 'Geography'), rem('doc', 'page', 'Oceans (Mains clusters)'), rem('topic', 'doc', 'Climate change (2023 · 2025)'),
  rem('q1', 'topic', 'Climate change · Theories'), rem('q2', 'topic', 'Food in the tropics (2023)'), rem('q3', 'topic', 'Why do cities flood?'), rem('empty', 'page', 'Loose notes'),
];
const card = (remId: string, ...days: string[]): RawCard => ({ _id: `c${remId}`, remId, repetitionHistory: days.map((d) => rev(d)) });
const index = (extra: RawCard[] = []) => buildIndex(REMS, [card('q1', '2027-01-01', '2027-01-04', '2027-01-07'), card('q2', '2027-01-01'), card('q3'), ...extra]);

describe('titles', () => {
  it('years and a repeated topic name are drawn apart', () => {
    expect(splitTitle('Climate change (2023 · 2025)')).toEqual([{ t: 'Climate change ', c: 'main' }, { t: '(2023 · 2025)', c: 'year' }]);
    expect(splitTitle('Climate change · Theories', 'Climate change (2023)')).toEqual([{ t: 'Climate change · ', c: 'dim' }, { t: 'Theories', c: 'main' }]);
    expect(splitTitle('Oceans (Mains clusters)')).toEqual([{ t: 'Oceans', c: 'main' }]);
    expect(splitTitle('Why do cities flood?')).toBeNull();
  });
  it('a quote or backslash cannot break the styling', () => {
    expect(cssString('a "b" \\ </style>\nc')).toBe('"a \\"b\\" \\\\ \\3c /style>\\a c"');
  });
});

describe('a folder page', () => {
  const css = pageCss(index(), 'page');
  it('says how much is seen and strong', () => {
    expect(css).toContain('2 of 3 seen, 1 strong');
    expect(css).toContain('--fl-s:33.33%;--fl-p:66.67%');
  });
  it('ticks: bright for strong, grey for seen, none for new', () => {
    expect(css).toMatch(/data-rem-id="q1"\]\{--fl-n:"seen 3×";--fl-mark:var\(--fl-tick-strong\)/);
    expect(css).toMatch(/data-rem-id="q2"\]\{--fl-n:"seen 1×";--fl-mark:var\(--fl-tick\)/);
    expect(css).not.toMatch(/data-rem-id="q3"\]\{--fl-n/);
  });
  it('uses no green and stays on its own page', () => {
    expect(css).not.toMatch(/7fc9b4|8fd6c1|3f9c86|1b6b58/i);
    expect(css.startsWith('[data-document-id="page"]{')).toBe(true);
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);
  });
  it('nothing for a page without cards or for a question', () => {
    expect(pageCss(index(), 'empty')).toBe('');
    expect(pageCss(index(), 'q1')).toBe('');
    expect(pageCss(index(), 'unknown')).toBe('');
  });
});
