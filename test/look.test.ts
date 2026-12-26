import { describe, expect, it } from 'vitest';
import { cssString, pageCss, paperCss, splitTitle } from '../src/lib/look';
import { buildIndex, type RawCard } from '../src/lib/model';
import { STYLE } from '../src/view/style';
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
  it('has nothing under its own title; the counts stand beside the topics in it', () => {
    expect(css.match(/\.rn-doc-header[^\n]*/g)).toEqual(['.rn-doc-header::after{content:none!important}']); // also blanks the older look's line
    expect(css).toContain('--fl-n:"2 of 3"');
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
  it('has the same paper and bar colours as the dashboard, dark and light', () => {
    const dashboard = (name: string) => [...STYLE.matchAll(new RegExp(`--${name}:(#\\w+)`, 'g'))].map((m) => m[1]);
    const [light, dark] = dashboard('paper');
    const pane = '.rn-pane:has([data-document-id="page"])';
    expect(css).toContain(`\n${pane}{--rn-clr-background-primary:${light};background:${light}}`);
    expect(css).toContain(`\nbody.dark ${pane}{--rn-clr-background-primary:${dark};background:${dark}}`);
    expect([...css.matchAll(/--fl-track:(#\w+)/g)].map((m) => m[1])).toEqual(dashboard('track'));
    expect(css).toContain('#doc-title{color:var(--fl-head)}');
  });
  it('marks its questions, and a question opened by itself, for the flashcard look (PadNav ed.js)', () => {
    expect(css).toMatch(/:is\(\[data-rem-id="q1"\][^{]*\{--fl-q:1;/);
    const card = pageCss(index(), 'q1');
    expect(card).toContain('[data-document-id="q1"]{--fl-card:1}');
    expect(card).toContain('.rn-pane:has([data-document-id="q1"]){--rn-clr-background-primary:');
    expect(card).not.toContain('data-rem-id');
  });
  it('nothing for a page without cards', () => {
    expect(pageCss(index(), 'empty')).toBe('');
    expect(pageCss(index(), 'unknown')).toBe('');
  });
});

describe('the page of a GS paper', () => {
  const pane = '.rn-pane:has([data-document-id="page"])';
  it('hides the title and the list of RemNote', () => {
    const closed = paperCss(index(), 'page');
    expect(closed).toContain('[data-document-id="page"] .rn-doc-header,[data-document-id="page"] #hierarchy-editor{display:none}');
    expect(closed).toContain(`${pane}{--rn-clr-background-primary:`);
  });
  it('touches no other page, and nothing without cards', () => {
    for (const line of paperCss(index(), 'page').split('\n')) expect(line).toContain('[data-document-id="page"]');
    expect(paperCss(index(), 'empty')).toBe('');
  });
});
