import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deckOf } from '../src/lib/day';
import { followRounds, openWindows, pageOf, unitsOf, windowOf, windowsOf } from '../src/lib/review';
import { rev, snap } from './base';

const DAY = '2027-01-11';
const ENV = 'GS - 3/Environment';
const RIVERS = 'GS - 3/Energy, water, farming and industry';
const SPEC = { [`${ENV}/Air`]: 2, [`${ENV}/Forests`]: 2, [`${ENV}/Waste`]: 1, [`${RIVERS}/Coal`]: 1, [`${RIVERS}/Farm policy`]: 1, 'GS - 3/Agriculture/Irrigation': 1 };
const seen = (...q: string[]) => Object.fromEntries(q.map((x) => [x, { h: [rev('2027-01-08')], next: '2027-02-01' }]));
const deck = (h = {}) => deckOf(snap(DAY, SPEC, h));
const pick = (d: ReturnType<typeof deck>, ...names: string[]) => names.map((n) => d.topics.find((t) => t.name === n)!);

describe("RemNote's own flashcard window", () => {
  it('one topic opens as itself', () => {
    const d = deck();
    expect(windowsOf(d, pick(d, 'Air'))).toEqual([`/flashcards/${ENV}/Air`]);
  });
  it('several topics open one after the other, and one that is done is passed over', () => {
    const names = ['Air', 'Waste'];
    expect(windowsOf(deck(), pick(deck(), ...names))).toEqual([`/flashcards/${ENV}/Air`, `/flashcards/${ENV}/Waste`]);
    const half = deck(seen('Air-0'));
    expect(windowsOf(half, pick(half, ...names))[0]).toBe(`/flashcards/${ENV}/Air`);
    const done = deck(seen('Air-0', 'Air-1'));
    expect(windowsOf(done, pick(done, ...names))).toEqual([`/flashcards/${ENV}/Waste`]);
  });
  it('a card that is due brings its topic back', () => {
    const d = deck({ ...seen('Air-0', 'Air-1'), 'Air-1': { h: [rev('2027-01-08')], next: '2027-01-10' } });
    expect(windowsOf(d, pick(d, 'Air', 'Waste'))[0]).toBe(`/flashcards/${ENV}/Air`);
  });
  it('with nothing new or due it opens every card of the topic that rested longest', () => {
    const d = deck({ ...seen('Air-0', 'Air-1'), 'Waste-0': { h: [rev('2027-01-02')], next: '2027-02-01' } });
    expect(windowsOf(d, pick(d, 'Air', 'Waste'))).toEqual([`/flashcards/${ENV}/Waste/all`]);
  });
  it('a whole folder opens at once, and only when every topic in it is meant', () => {
    const d = deck();
    const units = (...n: string[]) => unitsOf(d, pick(d, ...n)).map((u) => u.id);
    expect(units('Air', 'Forests', 'Waste')).toEqual([ENV]);
    expect(units('Air', 'Forests', 'Waste', 'Coal')).toEqual([ENV, `${RIVERS}/Coal`]);
    expect(units('Air', 'Waste')).toEqual([`${ENV}/Air`, `${ENV}/Waste`]);
    expect(units(...d.topics.map((t) => t.name))).not.toContain('GS - 3'); // never the whole paper
  });
  it('Ethics opens by its folders', () => {
    const d = deckOf(snap(DAY, { 'Ethics/Syllabus/1 Interface/Essence': 30, 'Ethics/Syllabus/2 Attitude/Persuasion': 20, 'Ethics/Thematic/Technology/Work': 25, 'Ethics/Thematic/Displacement/Housing': 25 }));
    expect(unitsOf(d, d.topics.filter((t) => t.group.name === 'Syllabus')).map((u) => u.id)).toEqual(['Ethics/Syllabus']);
  });
  it('a folder page opens its new and due cards, or all of them', () => {
    const d = deck(seen('Air-0', 'Air-1'));
    expect(windowOf(d, 'x', ['Air-0', 'Waste-0'])).toBe('/flashcards/x');
    expect(windowOf(d, 'x', ['Air-0', 'Air-1'])).toBe('/flashcards/x/all');
  });
});

describe('cards that lie beside the folders', () => {
  const d = deckOf(snap(DAY, { 'GS - 3/Economy': 2, 'GS - 3/Economy/Banking': 4, 'GS - 3': 1 }));
  const [economy, paper] = ['Economy', 'GS - 3'].map((n) => d.topics.find((t) => t.name === n)!);
  it('are practised one by one, never with the whole folder', () => {
    expect(windowsOf(d, [economy])).toEqual(['/flashcards/Economy-0', '/flashcards/Economy-1']);
    expect(windowsOf(d, [paper])).toEqual(['/flashcards/GS - 3-0']);
  });
  it('still open the folder at once when everything in it is meant', () => {
    expect(windowsOf(d, d.topics.filter((t) => t.subject === 'Economy'))).toEqual(['/flashcards/GS - 3/Economy']);
  });
  it('are read on their folder, or by themselves when that is the paper', () => {
    expect(pageOf(d, [economy])).toBe('GS - 3/Economy');
    expect(pageOf(d, [paper])).toBe('GS - 3-0');
  });
});

describe('the page a head opens to read', () => {
  it('is the topic itself, or the folder when all of it is meant', () => {
    const d = deck();
    expect(pageOf(d, pick(d, 'Air'))).toBe(`${ENV}/Air`);
    expect(pageOf(d, pick(d, 'Air', 'Forests', 'Waste'))).toBe(ENV);
  });
  it('is the folder they share when there are several', () => {
    const d = deck();
    expect(pageOf(d, pick(d, 'Air', 'Waste'))).toBe(ENV);
    const g = deckOf(snap(DAY, { 'GS -1/Geography/5 Features/Lakes': 30, 'GS -1/Geography/5 Features/Coasts': 30, 'GS -1/Geography/5 Features/Straits': 30, 'GS -1/Geography/1 Physical/Rocks': 40 }));
    expect(pageOf(g, g.topics.filter((t) => ['Lakes', 'Straits'].includes(t.name)))).toBe('GS -1/Geography/5 Features');
  });
  it('is the folder with most of their cards when they lie in two, never the paper', () => {
    const d = deck();
    expect(pageOf(d, pick(d, 'Coal', 'Air', 'Forests'))).toBe(ENV);
    expect(pageOf(d, pick(d, 'Farm policy', 'Coal', 'Waste'))).toBe(RIVERS);
    const e = deckOf(snap(DAY, { 'Ethics/Syllabus/1 Interface/Essence': 30, 'Ethics/Syllabus/2 Attitude/Persuasion': 20, 'Ethics/Thematic/Technology/Work': 25, 'Ethics/Thematic/Displacement/Housing': 25 }));
    expect(pageOf(e, [e.topics[0], e.topics[2]])).not.toBe('Ethics');
  });
  it('is nothing when there is nothing to open', () => {
    expect(pageOf(deck(), [])).toBeUndefined();
  });
});

describe('the rounds of one head', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());
  const fake = () => {
    const on = new Map<string, () => void>();
    const session = new Map<string, unknown>();
    const state = { url: '', left: 1 as number | undefined, exits: false };
    const plugin = {
      storage: { setSession: async (k: string, v: unknown) => void session.set(k, v), getSession: async (k: string) => session.get(k) },
      window: { setURL: vi.fn(async (u: string) => { const was = state.url; state.url = u; if (state.exits && was) on.get(AppEvents.QueueExit)?.(); }), getURL: async () => state.url },
      queue: { getNumRemainingCards: async () => state.left },
      event: { addListener: (e: string, _: undefined, f: () => void) => on.set(e, f), removeListener: (e: string) => on.delete(e) },
    };
    const answer = async (left: number | undefined) => { state.left = left; on.get(AppEvents.QueueCompleteCard)?.(); await vi.advanceTimersByTimeAsync(800); };
    return { plugin: plugin as unknown as RNPlugin, state, on, answer };
  };
  it('follow one another, each only when the one before is finished', async () => {
    const f = fake();
    followRounds(f.plugin);
    await openWindows(f.plugin, ['/flashcards/a', '/flashcards/b', '/flashcards/c']);
    await f.answer(1);
    expect(f.state.url).toBe('/flashcards/a');
    await f.answer(0);
    expect(f.state.url).toBe('/flashcards/b');
    await f.answer(undefined); // RemNote's last screen: no round is open any more
    expect(f.state.url).toBe('/flashcards/c');
    await f.answer(0);
    expect(f.state.url).toBe('/flashcards/c');
  });
  it('go on when RemNote reports the end of each review as it opens the next', async () => {
    const f = fake();
    followRounds(f.plugin);
    f.state.exits = true;
    await openWindows(f.plugin, ['/flashcards/a', '/flashcards/b', '/flashcards/c']);
    await f.answer(0);
    await vi.advanceTimersByTimeAsync(2000);
    expect(f.state.url).toBe('/flashcards/b');
    await f.answer(0);
    expect(f.state.url).toBe('/flashcards/c');
  });
  it('do not come back when the same review is opened again after leaving', async () => {
    const f = fake();
    followRounds(f.plugin);
    await openWindows(f.plugin, ['/flashcards/a', '/flashcards/b']);
    f.state.url = '/notes';
    f.on.get(AppEvents.QueueExit)?.();
    await vi.advanceTimersByTimeAsync(2000);
    f.state.url = '/flashcards/a';
    await f.answer(0);
    expect(f.state.url).toBe('/flashcards/a');
  });
  it('end when the round is left, and never disturb another review', async () => {
    const f = fake();
    const stop = followRounds(f.plugin);
    await openWindows(f.plugin, ['/flashcards/a', '/flashcards/b']);
    f.state.url = '/flashcards/other';
    await f.answer(0);
    expect(f.state.url).toBe('/flashcards/other');
    await openWindows(f.plugin, ['/flashcards/a', '/flashcards/b']);
    f.state.url = '/notes'; // leaving a review changes the page
    f.on.get(AppEvents.QueueExit)?.();
    await f.answer(0);
    expect(f.state.url).toBe('/notes');
    stop();
    expect(f.on.size).toBe(0);
  });
});
