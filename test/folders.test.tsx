import { render, unmountComponentAtNode } from 'react-dom';
import { act as step } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setTier, settle } from '../src/lib/choices';
import { columns, factsOf } from '../src/lib/folders';
import { pageCss } from '../src/lib/look';
import { buildIndex, snapshotOf } from '../src/lib/model';
import { tierOf, type Saved } from '../src/lib/plan';
import { FolderHead } from '../src/view/FolderHead';
import { STYLE } from '../src/view/style';
import { at, base, rev } from './base';

const DAY = '2027-01-11';
const b = base({ 'GS-2/Polity/Judiciary': 4, 'GS-2/Polity/Rights': 2, 'GS-2/Governance/Civil servants': 3 }, {
  'Judiciary-0': { h: [rev('2027-01-05'), rev('2027-01-07')], next: DAY },
  'Judiciary-1': { h: [rev('2027-01-07')], next: DAY },
  'Rights-0': { h: [rev('2027-01-10', 0)], next: DAY },
});
const index = buildIndex(b.rems, b.cards);
const snap = snapshotOf(index, at(DAY));

describe('folders', () => {
  it('adds up every level', () => {
    const f = factsOf(index, snap, {});
    expect(f.get('GS-2/Polity/Judiciary')).toMatchObject({ topics: ['GS-2/Polity/Judiciary'], subject: undefined, each: 1.5, last: '2027-01-07', tier: 'must', paper: false });
    expect(f.get('GS-2/Polity')).toMatchObject({ subject: 'GS-2/Polity', each: 1.3, last: '2027-01-10', tier: 'must', paper: false });
    expect(f.get('GS-2')).toMatchObject({ paper: true, tier: 'must' });
    expect(f.get('GS-2')?.topics).toHaveLength(3);
    expect(f.get('Judiciary-0')).toBeUndefined();
  });
  it('a topic, or its whole subject, can move; the subject then says Mixed', () => {
    const saved = settle(snap, {});
    const one = setTier(snap, saved, factsOf(index, snap, saved).get('GS-2/Polity/Rights')!, 'light');
    expect(factsOf(index, snap, one).get('GS-2/Polity')?.tier).toBeNull();
    const all = setTier(snap, one, factsOf(index, snap, one).get('GS-2/Polity')!, 'should');
    expect(all.tiers).toEqual({ 'GS-2/Polity': 'should' });
    expect(snap.topics.filter((t) => t.subject === 'Polity').every((t) => tierOf(t, all) === 'should')).toBe(true);
  });
  it('a mixed folder moved by hand can go back to its own order', () => {
    const g = base({ 'GS -1/Geography/Syllabus/Tides': 30, 'GS -1/Geography/Syllabus/Heat waves (2013 · 2020)': 30 });
    const i = buildIndex(g.rems, g.cards);
    const s = snapshotOf(i, at(DAY));
    const folder = (saved: Saved) => factsOf(i, s, saved).get('GS -1/Geography/Syllabus')!;
    const before = settle(s, {});
    expect(folder(before)).toMatchObject({ tier: null, chosen: false });
    const moved = setTier(s, before, folder(before), 'must');
    expect(folder(moved)).toMatchObject({ tier: 'must', chosen: true });
    const reset = setTier(s, moved, folder(moved));
    expect(folder(reset)).toMatchObject({ tier: null, chosen: false });
  });
  it('a subject goes back too, with everything chosen inside it', () => {
    const chosen = (saved: Saved) => factsOf(index, snap, saved).get('GS-2/Polity')!;
    const one = setTier(snap, settle(snap, {}), factsOf(index, snap, {}).get('GS-2/Polity/Rights')!, 'light');
    expect(chosen(one).chosen).toBe(true);
    expect(setTier(snap, one, chosen(one)).tiers).toEqual({});
    const all = setTier(snap, one, chosen(one), 'should');
    expect(chosen(all).chosen).toBe(true);
    expect(setTier(snap, all, chosen(all)).tiers).toEqual({});
  });
  it('a row says PYQs, times seen, last seen and priority', () => {
    const f = factsOf(index, snap, {});
    const row = (id: string) => f.get(id) && columns(f.get(id)!, snap.day);
    expect(row('GS-2/Polity/Judiciary')).toEqual({ pyqs: '19 PYQs', rest: ['seen 1.5×', '4 days ago', 'Must'] });
    expect(row('GS-2/Governance/Civil servants')?.rest).toEqual(['', '', 'Must']);
  });
  it('those columns reach the page, and stay away when the planner is off', () => {
    const plain = (id: string | null) => id && id.replace(/\W/g, '-'); // RemNote's own ids are plain letters and digits
    const i = buildIndex(b.rems.map((r) => ({ ...r, id: plain(r.id)!, parent: plain(r.parent) })), b.cards.map((c) => ({ ...c, remId: plain(c.remId)! })));
    const s = snapshotOf(i, at(DAY));
    const f = factsOf(i, s, {});
    const css = pageCss(i, 'GS-2-Polity', (id) => f.get(id) && columns(f.get(id)!, s.day));
    expect(css).toContain('--fl-q:"19 PYQs";--fl-r:"seen 1.5×\\9 4 days ago\\9 Must"');
    expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length);
    expect(pageCss(i, 'GS-2-Polity')).not.toContain('--fl-r:"');
  });
  describe('the line under a title', () => {
    let host: HTMLElement;
    beforeEach(() => void (host = document.body.appendChild(document.createElement('div'))));
    afterEach(() => {
      unmountComponentAtNode(host);
      host.remove();
    });
    const start = vi.fn(), back = vi.fn(), tier = vi.fn();
    const show = (id: string, saved: Saved = {}, planner = true) =>
      step(() => void render(<FolderHead head={{ ...index.total(id), due: true, day: DAY, planner, facts: factsOf(index, snap, saved).get(id) }} start={start} back={back} tier={tier} />, host));
    const button = (name: string) => [...host.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent) === name);
    const press = (name: string) => step(() => void button(name)?.dispatchEvent(new MouseEvent('click', { bubbles: true })));

    it('starts, goes back and moves the priority; a whole paper has no arrows', () => {
      show('GS-2/Polity');
      expect(host.textContent).toContain('seen 1.3× · last seen yesterday · 1 weak');
      ['Start', 'Dashboard', 'Move to Should'].forEach(press);
      expect([start, back].map((x) => x.mock.calls.length)).toEqual([1, 1]);
      expect(tier).toHaveBeenCalledWith('should');
      show('GS-2');
      expect(host.querySelector('.tier')).toBeNull();
    });
    it('leads back to the dashboard from a page inside a topic too', () => {
      show('a heading in a topic');
      expect(button('Dashboard')).toBeDefined();
      show('a heading in a topic', {}, false);
      expect(button('Dashboard')).toBeUndefined();
    });
    it('offers Reset only after a priority was chosen here', () => {
      show('GS-2/Polity');
      expect(button('Reset')).toBeUndefined();
      show('GS-2/Polity', { tiers: { 'GS-2/Polity/Rights': 'light' } });
      press('Reset');
      expect(tier).toHaveBeenLastCalledWith();
      show('GS-2', { tiers: { 'GS-2/Polity/Rights': 'light' } });
      expect(button('Reset')).toBeUndefined();
    });
    it('keeps its facts at the normal page width', () => {
      const [, width] = /@media\(max-width:(\d+)px\)\{[^@]*\.md-head \.facts\{display:none\}/.exec(STYLE)!;
      expect(+width).toBeLessThanOrEqual(520); // RemNote's page is about 750 wide
    });
  });
});
