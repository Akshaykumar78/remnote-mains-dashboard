import { render, unmountComponentAtNode } from 'react-dom';
import { act as step } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { settle, setTier } from '../src/lib/choices';
import type { Snapshot } from '../src/lib/model';
import { tierOf, type Saved } from '../src/lib/plan';
import { Dashboard, type Actions } from '../src/view/Dashboard';
import { rev, snap, topic } from './base';

const DAY = '2027-01-11';
const SPEC = { 'GS-2/Polity/Federalism': 25, 'GS-2/Polity/Judiciary': 24, 'GS -1/Geography/Tides': 10 };
let host: HTMLElement;
let act: Record<keyof Actions, ReturnType<typeof vi.fn>>;
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  act = { start: vi.fn(), review: vi.fn(), open: vi.fn(), size: vi.fn(), swap: vi.fn(), wrote: vi.fn(), pass: vi.fn() };
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});
const show = (s: Snapshot, saved: Saved = {}) => {
  const full = settle(s, saved);
  step(() => void render(<Dashboard snap={s} saved={full} plan={full.plan!} act={act as unknown as Actions} />, host));
  return full;
};
const text = () => (host.querySelector('main')?.textContent ?? '').replace(/\s+/g, ' ');
const click = (name: string) => {
  const b = [...host.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === name || x.textContent?.trim() === name);
  if (!b) throw new Error(`no button ${name}`);
  step(() => void b.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};

describe('the dashboard', () => {
  it('opens with one topic, one button and the day', () => {
    const s = snap(DAY, SPEC);
    show(s);
    expect(text()).toContain('141 days to 1 June 2027');
    expect(text()).toContain('Start withFederalism');
    expect(text()).toContain('0 of 50 cards today');
    click('Start 50 cards');
    expect(act.start).toHaveBeenCalledWith(topic(s, 'Federalism').id);
  });
  it('every button does its one thing', () => {
    const s = snap(DAY, SPEC, { 'Tides-0': { h: [rev('2027-01-10', 0)], next: DAY } });
    show(s);
    click('Long 75');
    expect(act.size).toHaveBeenCalledWith('long');
    click('Swap Judiciary');
    expect(act.swap).toHaveBeenCalledWith(topic(s, 'Judiciary').id);
    click('Start Tides');
    expect(act.review).toHaveBeenCalledWith(topic(s, 'Tides'));
    click('Tides');
    expect(act.open).toHaveBeenLastCalledWith(topic(s, 'Tides').id);
    step(() => void [...host.querySelectorAll('.papers .row')].find((x) => x.textContent?.startsWith('GS 2'))?.dispatchEvent(new MouseEvent('click', { bubbles: true })));
    expect(act.open).toHaveBeenLastCalledWith('GS-2');
  });
  it('shows a finished day without a backlog', () => {
    const s = snap(DAY, { 'GS-2/Polity/Rights': 2 }, { 'Rights-0': { h: [rev(DAY)], next: '2027-02-01' }, 'Rights-1': { h: [rev(DAY)], next: '2027-02-01' } });
    show(s);
    expect(text()).toContain('Done for today2 cards');
    expect(text()).toContain('Nothing carries over');
  });
  it('gives a question to write once a topic is finished', () => {
    const s = snap(DAY, { 'GS-2/Polity/Preamble': 1, 'GS-2/Polity/Rights': 5 }, { 'Preamble-0': { h: [rev('2027-01-10')], next: '2027-02-01' } });
    show(s);
    expect(text()).toContain('Write one answer');
    click('I wrote it');
    expect(act.wrote).toHaveBeenCalledTimes(1);
  });
  describe('a long question', () => {
    const s = snap(DAY, { 'GS-2/Polity/Preamble': 1, 'GS-2/Polity/Rights': 5 }, { 'Preamble-0': { h: [rev('2027-01-10')], next: '2027-02-01' } });
    const tall = (px: number) => vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(px);
    beforeEach(() => void vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(99));
    afterEach(() => vi.restoreAllMocks());
    const names = () => [...host.querySelectorAll('.write button')].map((b) => b.textContent?.trim());
    it('can be read to the end whenever it is cut off, whatever its length', () => {
      tall(124);
      show(s);
      click('Read all');
      expect(host.querySelector('.q')?.className).toBe('q whole');
      click('Less');
      expect(host.querySelector('.q')?.className).toBe('q');
    });
    it('has no such button when all of it is on screen', () => {
      tall(99);
      show(s);
      expect(names()).not.toContain('Read all');
    });
  });
  it('an empty base does not break it', () => {
    show(snap(DAY, {}));
    expect(text()).toContain('No cards yet');
  });
});

describe('one screen', () => {
  it('long lists stay inside their column', () => {
    const spec = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`GS-2/Polity/Topic ${i}`, 4]));
    show(snap(DAY, spec));
    expect(host.querySelectorAll('.today .rows .row')).toHaveLength(5);
    click('8 more');
    expect(host.querySelector('.today .rows')?.className).toBe('rows all');
    expect(host.querySelectorAll('.today .rows .row')).toHaveLength(13);
  });
  it('has no topic table', () => {
    show(snap(DAY, SPEC));
    expect(text()).not.toMatch(/Priority|topics$/);
  });
});

describe('choices', () => {
  it('a new priority changes today at once and keeps what was done', () => {
    const s = snap(DAY, SPEC);
    const saved = settle(s, {});
    const up = setTier(s, saved, { subject: 'GS -1/Geography', topics: ['GS -1/Geography/Tides'] }, 'must');
    expect(tierOf(topic(s, 'Tides'), up)).toBe('must');
    const down = setTier(s, up, { subject: 'GS-2/Polity', topics: [] }, 'light');
    expect(down.plan?.blocks[0].id).toBe('GS -1/Geography/Tides');
  });
  it('settling twice changes nothing', () => {
    const s = snap(DAY, SPEC);
    const once = settle(s, {});
    expect(settle(s, once)).toBe(once);
  });
});
