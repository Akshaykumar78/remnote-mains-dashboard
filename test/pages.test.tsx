import { render, unmountComponentAtNode } from 'react-dom';
import { act as step } from 'react-dom/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deckOf, settle, tick, type Saved } from '../src/lib/day';
import { headOf } from '../src/lib/heads';
import { lineOf } from '../src/lib/syllabus';
import type { Topic } from '../src/lib/model';
import { Dashboard, type Actions } from '../src/view/Dashboard';
import { GsPage } from '../src/view/GsPage';
import { STYLE } from '../src/view/style';
import { rev, snap } from './base';

const DAY = '2027-01-11';
const SPEC = { 'GS -1/Geography/Lakes': 25, 'GS-2/Polity/Federalism': 25, 'GS-2/Polity/Rights': 5, 'GS - 3/Agriculture/Subsidies': 25, 'Ethics/Attitude': 3 };
const READ = { 'Federalism-0': { h: [rev('2027-01-08', 0)], next: '2027-01-09' }, 'Federalism-1': { h: [rev('2027-01-08')], next: '2027-03-01' } };
let host: HTMLElement;
let act: Record<keyof Actions, ReturnType<typeof vi.fn>>;
beforeEach(() => {
  host = document.body.appendChild(document.createElement('div'));
  act = { start: vi.fn(), openPaper: vi.fn(), close: vi.fn(), size: vi.fn(), tick: vi.fn(), another: vi.fn() };
});
afterEach(() => {
  unmountComponentAtNode(host);
  host.remove();
});
const text = () => (host.textContent ?? '').replace(/\s+/g, ' ');
const click = (name: string) => {
  const b = [...host.querySelectorAll('button')].find((x) => x.getAttribute('aria-label') === name || x.textContent?.trim() === name);
  if (!b) throw new Error(`no button ${name}`);
  step(() => void b.dispatchEvent(new MouseEvent('click', { bubbles: true })));
};
const deck = (histories = {}, day = DAY) => deckOf(snap(day, SPEC, histories));
const show = (d = deck(), saved: Saved = settle(d, {})) => {
  step(() => void render(<Dashboard deck={d} saved={saved} act={act as unknown as Actions} />, host));
  return saved;
};

describe('the dashboard', () => {
  it('opens with one Start for the whole day', () => {
    show(deck(READ));
    expect(text()).toContain('141 days to 1 June 2027');
    expect(text()).toContain('Start with2 cards to reviseThen 48 new from GS 1, GS 2 and GS 3.');
    click('Start 50 cards');
    expect(act.start.mock.calls[0][1]).toHaveLength(50);
    expect(act.start.mock.calls[0][1][0]).toBe('Federalism-0');
  });
  it('starts with Space too, but not twice from a focused button', () => {
    show(deck(READ));
    step(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })));
    expect(act.start).toHaveBeenCalledTimes(1);
    step(() => void host.querySelector('.go')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
    expect(act.start).toHaveBeenCalledTimes(1);
  });
  it('every number in the table starts those cards, and the paper opens its page', () => {
    show(deck(READ));
    click('Start GS 2, Forgot, 1 card');
    expect(act.start).toHaveBeenLastCalledWith('GS 2, Forgot', ['Federalism-0']);
    click('Start GS 4, Not done, 3 cards');
    expect(act.start.mock.calls[1][1]).toHaveLength(3);
    click('GS 2');
    expect(act.openPaper).toHaveBeenCalledWith('GS-2');
  });
  it('says so when the day is done', () => {
    const h = Object.fromEntries(['Lakes', 'Federalism'].flatMap((t) => Array.from({ length: 25 }, (_, i) => [`${t}-${i}`, { h: [rev(DAY)] }])));
    show(deck(h));
    expect(text()).toContain('Done for today50 cards');
    expect(text()).toContain('Nothing carries over');
  });
  it('writes a question on the full window and goes on to the next', () => {
    const d = deck(READ);
    const saved = show(d);
    expect(text()).toContain('0 of 10 written');
    step(() => void host.querySelector<HTMLElement>('.ten button')!.click());
    expect(text()).toContain('1 of 10');
    click('Another question');
    expect(act.another).toHaveBeenCalledWith(saved.today!.ids[0]);
    click('I wrote it');
    expect(act.tick).toHaveBeenCalledWith(saved.today!.ids[0]);
    expect(text()).toContain('2 of 10');
    click('Stop');
    show(d, tick(saved, saved.today!.ids[0], DAY));
    expect(text()).toContain('1 of 10 written');
  });
  it('a double click on "I wrote it" ticks one question, not two', () => {
    const d = deck(READ);
    const saved = show(d);
    step(() => void host.querySelector<HTMLElement>('.ten button')!.click());
    click('I wrote it');
    click('I wrote it');
    expect(act.tick.mock.calls).toEqual([[saved.today!.ids[0]]]);
    expect(text()).toContain('2 of 10');
  });
  it('Escape closes it also after a button was pressed', () => {
    show(deck(READ));
    const b = [...host.querySelectorAll('button')].find((x) => x.textContent?.startsWith('Show up'))!;
    step(() => void b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(act.close).toHaveBeenCalledTimes(1);
  });
  it('the squares keep every week of the plan, however old the first review is', () => {
    show(deck({ 'Lakes-0': { h: [rev('2026-08-03')] }, 'Lakes-1': { h: [rev('2027-01-10')] } }, '2027-04-01'));
    const titles = [...host.querySelectorAll('.hm i')].map((x) => x.getAttribute('title'));
    expect(titles).toContain('10 January: 1 card');
    expect(titles[0]).toMatch(/^21 December/);
    expect(titles.some((t) => t?.includes('August'))).toBe(false);
  });
  it('before January it only says when writing begins', () => {
    show(deck(READ, '2026-12-27'));
    expect(text()).toContain('Write 10 answersfrom 1 January');
  });
});

it('the GS page and the dashboard share no style name by accident', () => {
  const at = STYLE.indexOf('.md-gs{');
  const names = (css: string) => new Set([...css.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1]));
  const before = names(STYLE.slice(0, at));
  const meant = ['md', 'dark', 'bar', 'day', 'go', 'why', 'k', 'ok', 'act', 'n']; // the same thing on both pages
  expect([...names(STYLE.slice(at))].filter((n) => before.has(n) && !meant.includes(n))).toEqual([]);
});

describe('the page of a GS paper', () => {
  const page = (d = deck(READ), id = 'GS-2') => {
    const start = vi.fn();
    const read = vi.fn();
    step(() => void render(<GsPage deck={d} id={id} start={start} read={read} />, host));
    const names = (f: typeof start) => f.mock.calls.map(([topics]) => (topics as Topic[]).map((t) => t.name));
    return { started: () => names(start), opened: () => names(read) };
  };
  const heads = () => [...host.querySelectorAll<HTMLElement>('.strip')];
  const nameOf = (x: HTMLElement) => x.querySelector('.nm')!.textContent;
  const press = (name: string) => step(() => heads().find((b) => nameOf(b) === name)!.click());
  const rows = () => [...host.querySelectorAll('.sjn')].map((x) => x.textContent);
  it('shows the total and one row per subject with its cards and broad heads, and nothing more to choose', () => {
    page();
    expect(text()).toBe('GS 22 of 30 cards seenForgotPartialEffortEasyPolity30 cardsStartConstitution5Federalism2/25');
  });
  it('a head is highlighted as far as it is done, in one colour', () => {
    page();
    expect(heads().map((h) => h.getAttribute('style'))).toEqual(['--p: 0%;', '--p: 8%;']);
    expect(host.querySelectorAll('.sj [style*="--g"]')).toHaveLength(0); // the four colours stay in the total on top
    page(deck(Object.fromEntries([0, 1, 2, 3, 4].map((i) => [`Rights-${i}`, { h: [rev('2027-01-08')] }]))));
    expect(heads().map((h) => h.textContent)).toEqual(['Constitution✓', 'Federalism25']);
  });
  const choices = () => [...host.querySelectorAll('.picks button')].map((b) => b.getAttribute('aria-label'));
  it('pressing a head offers Read and Practice on it, and opens nothing by itself', () => {
    const { started, opened } = page();
    expect(choices()).toEqual([]);
    press('Constitution');
    expect(choices()).toEqual(['Read Constitution', 'Practice Constitution']);
    expect([started(), opened()]).toEqual([[], []]);
    click('Read Constitution');
    expect([started(), opened()]).toEqual([[], [['Rights']]]);
    expect(choices()).toEqual([]); // closed again for the way back
    press('Constitution');
    click('Practice Constitution');
    expect(started()).toEqual([['Rights']]);
    expect(opened()).toHaveLength(1);
  });
  it('one head is open at a time; pressing it again or Escape closes it', () => {
    page();
    press('Constitution');
    press('Federalism');
    expect(choices()).toEqual(['Read Federalism', 'Practice Federalism']);
    press('Federalism');
    expect(choices()).toEqual([]);
    press('Federalism');
    step(() => void heads()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(choices()).toEqual([]);
  });
  it('Start opens the cards of the whole subject', () => {
    const { started } = page();
    click('Start Polity');
    expect(started()).toEqual([['Federalism', 'Rights']]);
  });
  it('the energy folder belongs to Agriculture and Environment', () => {
    const E = 'GS - 3/Energy, water, farming and industry';
    const spec = { 'GS - 3/Agriculture/Irrigation': 3, [`${E}/Farm policy`]: 2, [`${E}/India's cropping pattern`]: 6, [`${E}/Coal`]: 1, [`${E}/Mining and industrial policy`]: 3, [`${E}/A new topic`]: 1, 'GS - 3/Environment/Air': 6 };
    page(deckOf(snap(DAY, spec)), 'GS - 3');
    expect(rows()).toEqual(['Agriculture11 cardsStart', 'Environment11 cardsStart']);
    expect(heads().map((h) => h.textContent)).toEqual(['Crops, irrigation9', 'Farm economy2', 'Pollution6', 'Land and forests3', 'Energy1', 'A new topic1']);
  });
  it('the rivers folder is filed under its subjects, after what they already hold', () => {
    const R = 'GS-2/Rivers, sea law and human development';
    page(deckOf(snap(DAY, { [`${R}/Shared rivers`]: 2, [`${R}/Water governance`]: 3, [`${R}/Law of the sea`]: 2, [`${R}/Human development`]: 2, 'GS-2/Governance/Corruption': 1, 'GS-2/Social Justice/Health': 11 })));
    expect(rows()).toEqual(['Governance4 cardsStart', 'Social Justice13 cardsStart', 'International Relations4 cardsStart']);
    expect(heads().map((h) => h.textContent)).toEqual(['Accountability1', 'Water governance3', 'Health11', 'Human development2', 'Shared rivers2', 'Law of the sea2']);
  });
  it('Geography stands under the lines of the syllabus', () => {
    const head = (name: string, folder: string) => headOf({ subject: 'Geography', name, line: lineOf({ subject: 'Geography', name }, folder) }).name;
    expect(head('Rocks', '1. Physical Geography of the World')).toBe('Physical');
    expect(head('Coal', '2. Natural Resources')).toBe('Natural resources');
    expect(head('Steel', '3. Industries')).toBe('Industries');
    expect(head('Geophysical Phenomena', 'Syllabus - wise')).toBe('Geophysical');
    expect(head('Urban climate', '6. Miscellaneous')).toBe('Urban climate');
    expect(['Lakes', 'Coral reefs', 'Straits'].map((t) => head(t, '5. Features'))).toEqual(['Changes', 'Flora and fauna', 'Features']);
  });
  it('a topic that has grown into its headings keeps its head', () => {
    page(deckOf(snap(DAY, { 'GS-2/Polity/Judiciary/Judicial review': 25, 'GS-2/Polity/Judiciary/Appointments': 20, 'GS-2/Polity/Rights': 5 })));
    expect(heads().map((h) => h.textContent)).toEqual(['Constitution5', 'Judiciary45']);
    page(deckOf(snap(DAY, { 'GS -1/Geography/Syllabus - wise/4. Geophysical Phenomena/Earthquakes': 25, 'GS -1/Geography/Syllabus - wise/4. Geophysical Phenomena/Volcanoes': 20, 'GS -1/Geography/Syllabus - wise/1. World/Rocks': 5 })), 'GS -1');
    expect(heads().map((h) => h.textContent)).toEqual(['Physical5', 'Geophysical45']);
  });
  it('Ethics is one subject: its folders are the rows and its topics the heads', () => {
    const spec = { 'Ethics/Syllabus/1 Interface/Essence': 30, 'Ethics/Syllabus/1 Interface/Values': 4, 'Ethics/Syllabus/2 Attitude/Persuasion': 6, 'Ethics/Syllabus/2 Attitude/Behaviour': 5, 'Ethics/Thematic/Technology/Work': 15, 'Ethics/Thematic/Technology/Machines': 10, 'Ethics/Thematic/Displacement/Housing': 10, 'Ethics/Thematic/Displacement/Consent': 10 };
    page(deckOf(snap(DAY, spec)), 'Ethics');
    expect(rows()).toEqual(['Syllabus45 cardsStart', 'Thematic45 cardsStart']);
    expect(heads().map(nameOf)).toEqual(['Interface', 'Attitude', 'Technology', 'Displacement']);
  });
  it('shows nothing, and does not fail, for a folder without cards', () => {
    page(deck(READ), 'gone');
    expect(text()).toBe('');
  });
});
