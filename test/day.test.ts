import { describe, expect, it } from 'vitest';
import { another, answersByDay, deckOf, groups, planDay, settle, sizeOf, tasksOf, tick, today, unread, type Saved } from '../src/lib/day';
import { answer, recall } from '../src/lib/memory';
import type { Review } from '../src/lib/model';
import { rev, snap } from './base';

const DAY = '2027-01-11';
const SPEC = { 'GS -1/Geography/Lakes': 40, 'GS-2/Polity/Federalism': 40, 'GS-2/Polity/Rights': 20, 'GS - 3/Agriculture/Subsidies': 40, 'Ethics/Attitude': 30 };
const seen = (name: string, n: number, h: Review[]) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}-${i}`, { h }]));
const deck = (histories = {}, day = DAY, spec: Record<string, number> = SPEC) => deckOf(snap(day, spec, histories));
const papers = (d: ReturnType<typeof deck>, ids: string[]) => ids.reduce<Record<string, number>>((n, q) => { const p = d.topicOf.get(q)!.paper; return { ...n, [p]: (n[p] ?? 0) + 1 }; }, {});

describe('memory', () => {
  it('fades with the days, and lasts longer after a better answer', () => {
    const [forgot, partial, effort, easy] = [0, 1, 2, 3].map((g) => recall(answer(null, g, '2027-01-01'), '2027-01-11'));
    expect(forgot).toBeLessThan(partial);
    expect(partial).toBeLessThan(effort);
    expect(effort).toBeLessThan(easy);
    expect(recall(answer(null, 2, DAY), DAY)).toBe(1);
  });
});

describe('the cards of a day', () => {
  it('takes new cards from GS 1, 2 and 3 in equal parts and never from GS 4', () => {
    const d = deck();
    expect(papers(d, planDay(d, 50))).toEqual({ 'GS 1': 17, 'GS 2': 17, 'GS 3': 16 });
  });
  it('gives half the day to revision, most likely forgotten first', () => {
    const d = deck({ ...seen('Federalism', 30, [rev('2027-01-08')]), ...seen('Lakes', 5, [rev('2027-01-08', 0)]) });
    const plan = planDay(d, 50);
    expect(new Set(plan.slice(0, 5))).toEqual(new Set(['Lakes-0', 'Lakes-1', 'Lakes-2', 'Lakes-3', 'Lakes-4']));
    expect(plan.filter((q) => d.morning.has(q))).toHaveLength(25);
    expect(new Set(plan).size).toBe(50);
  });
  it('finishes a started topic before the next one', () => {
    const d = deck(seen('Rights', 2, [rev('2027-01-10')]));
    const fresh = planDay(d, 50).filter((q) => !d.morning.has(q) && d.topicOf.get(q)!.paper === 'GS 2');
    expect(fresh[0]).toBe('Rights-2');
  });
  it('fills up when a paper has run out, and with revision when nothing is new', () => {
    const d = deck({}, DAY, { 'GS -1/Geography/Lakes': 2, 'GS-2/Polity/Rights': 60 });
    expect(papers(d, planDay(d, 50))).toEqual({ 'GS 1': 2, 'GS 2': 48 });
    const all = deck(seen('Rights', 60, [rev('2027-01-08')]), DAY, { 'GS-2/Polity/Rights': 60 });
    expect(new Set(planDay(all, 50)).size).toBe(50);
  });
  it('has no day when there are no cards', () => {
    expect(today(deck({}, DAY, {}), 'All in')).toEqual({ goal: 0, did: 0, left: [], revise: 0 });
  });
  it('stays the same all day, and any card done today counts', () => {
    const before = today(deck(), 'All in');
    const after = today(deck({ 'Lakes-0': { h: [rev(DAY)] }, 'Attitude-3': { h: [rev(DAY, 0)] } }), 'All in');
    expect(before.left[0]).toBe('Lakes-0');
    expect(after).toMatchObject({ goal: 50, did: 2 });
    expect(after.left).toEqual(before.left.slice(1, 49));
  });
  it('a missed week adds nothing', () => {
    expect(today(deck(seen('Lakes', 10, [rev('2026-12-20')])), 'All in').left).toHaveLength(50);
  });
  it('goes back to 50 the next morning', () => {
    const saved: Saved = { size: { day: DAY, name: 'Show up' } };
    expect(sizeOf(saved, DAY)).toBe('Show up');
    expect(sizeOf(saved, '2027-01-12')).toBe('All in');
    expect(today(deck(), 'Show up').left).toHaveLength(20);
  });
});

describe('the table', () => {
  it('sorts every card into one of five groups by its last answer', () => {
    const d = deck({ 'Lakes-0': { h: [rev('2027-01-08', 0)] }, 'Lakes-1': { h: [rev('2027-01-07', 0), rev('2027-01-08', 0.5)] }, 'Lakes-2': { h: [rev('2027-01-08')] }, 'Lakes-3': { h: [rev('2027-01-08', 1.5)] } });
    const g = groups(d, d.topics.filter((t) => t.paper === 'GS 1'));
    expect(g.map((l) => l.length)).toEqual([1, 1, 1, 1, 36]);
    expect(g.slice(0, 4).flat()).toEqual(['Lakes-0', 'Lakes-1', 'Lakes-2', 'Lakes-3']);
    expect(unread(d, 'GS 1')).toHaveLength(36);
  });
});

describe('the answers of a day', () => {
  const spec = { 'GS -1/Modern History/Leaders': 2, 'GS-2/Polity/Federalism': 2, 'GS-2/Polity/Legislature': 2, 'GS - 3/Agriculture/Subsidies': 2, 'GS - 3/Agriculture/Irrigation': 1 };
  const read = { ...seen('Leaders', 2, [rev('2027-01-08')]), ...seen('Federalism', 2, [rev('2027-01-09')]), ...seen('Subsidies', 1, [rev('2027-01-09')]) };
  const d = deck(read, DAY, spec);
  it('come from topics already read, the papers in turn', () => {
    const saved = settle(d, {});
    const tasks = tasksOf(d, saved);
    expect(tasks).toHaveLength(10);
    expect(new Set(tasks.map((t) => t.pyq.i)).size).toBe(10);
    expect(new Set(tasks.map((t) => t.topic.name))).toEqual(new Set(['Leaders', 'Federalism', 'Subsidies']));
    expect(tasks.slice(0, 2).map((t) => t.topic.paper)).toEqual(['GS 1', 'GS 2']);
  });
  it('are chosen once, kept all day, and new the next day', () => {
    const saved = settle(d, {});
    expect(settle(d, saved)).toBe(saved);
    const done = tick(saved, saved.today!.ids[0], DAY);
    expect(tasksOf(d, done)[0].done).toBe(true);
    expect(answersByDay(done)).toEqual({ [DAY]: 1 });
    const next = deck(read, '2027-01-12', spec);
    expect(settle(next, done).today!.ids).not.toContain(saved.today!.ids[0]);
    expect(answersByDay(tick(done, saved.today!.ids[0], DAY))).toEqual({});
  });
  it('can be swapped for another one, which does not come back', () => {
    const saved = settle(d, {});
    const i = saved.today!.ids[0];
    const swapped = another(d, saved, i);
    expect(swapped.today!.ids).toHaveLength(10);
    expect(swapped.today!.ids).not.toContain(i);
    expect(tasksOf(d, swapped)[0].topic.paper).toBe('GS 1');
  });
  it('wait for 1 January, and for the first topic', () => {
    expect(settle(deck(read, '2026-12-31', spec), {})).toEqual({});
    expect(tasksOf(deck({}, DAY, spec), settle(deck({}, DAY, spec), {}))).toEqual([]);
  });
});
