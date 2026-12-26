import { describe, expect, it } from 'vitest';
import { PLAN, SIZES } from '../src/lib/config';
import { addDays, weekday } from '../src/lib/days';
import { buildIndex, snapshotOf, type RawCard, type Snapshot } from '../src/lib/model';
import { doneIn, forecast, lastNewDay, nextBlock, openIn, openWeek, planned, planToday, pyqsOf, reviewUrl, sundayNote, swap, tierOf, toWrite, weakTopics, type DayPlan, type Saved } from '../src/lib/plan';
import { at, base, rev, snap, topic, type Spec } from './base';

const DAY = '2027-01-11';
const POLITY = 'GS-2/Polity';
const total = (p: DayPlan) => p.blocks.reduce((n, b) => n + planned(b), 0);
const names = (s: Snapshot, p: DayPlan) => p.blocks.map((b) => s.topics.find((t) => t.id === b.id)?.name);
const seen = (name: string, n: number, score = 1, next = DAY, on = '2027-01-08') =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`${name}-${i}`, { h: [rev(on, score)], next }]));

describe('a normal day', () => {
  const spec: Spec = { [`${POLITY}/Federalism`]: 40, [`${POLITY}/Rights`]: 40, 'GS -1/Geography/Coal (2017 · 2021)': 30, 'GS -1/Geography/Tides': 30 };
  it('is 50 cards: 30 new and 20 to revise', () => {
    const s = snap(DAY, spec, seen('Rights', 30));
    const p = planToday(s, {});
    expect(p.blocks.reduce((n, b) => n + b.rev, 0)).toBe(20);
    expect(p.blocks.reduce((n, b) => n + b.fresh, 0)).toBe(30);
  });
  it('gives Must the larger share and Light nothing while Should has cards', () => {
    const s = snap(DAY, spec, seen('Rights', 30));
    const p = planToday(s, {});
    const fresh = (name: string) => p.blocks.find((b) => b.id === topic(s, name).id)?.fresh ?? 0;
    expect(fresh('Federalism') + fresh('Rights')).toBe(21);
    expect(fresh('Coal')).toBe(9);
    expect(fresh('Tides')).toBe(0);
  });
  it('finishes a started topic before opening the next', () => {
    const s = snap(DAY, spec, seen('Rights', 30, 1, '2027-03-01'));
    const p = planToday(s, {});
    expect(p.blocks.find((b) => b.id === topic(s, 'Rights').id)?.fresh).toBe(10);
  });
  it('fills the day with new cards when nothing is due, and with revision when nothing is new', () => {
    expect(total(planToday(snap(DAY, spec), {}))).toBe(50);
    const all = snap(DAY, { [`${POLITY}/Rights`]: 60 }, seen('Rights', 60));
    expect(planToday(all, {}).blocks).toEqual([{ id: `${POLITY}/Rights`, rev: 50, fresh: 0, base: 0 }]);
  });
  it('never plans more than there is', () => {
    expect(total(planToday(snap(DAY, { [`${POLITY}/Rights`]: 7 }), {}))).toBe(7);
    expect(planToday(snap(DAY, {}), {}).blocks).toEqual([]);
  });
  it('stays the same all day', () => {
    const s = snap(DAY, spec);
    const plan = planToday(s, {});
    const later = snap(DAY, spec, seen('Federalism', 5, 1, '2027-02-01', DAY));
    expect(planToday(later, { plan })).toBe(plan);
    expect(doneIn(plan.blocks[0], topic(later, 'Federalism'))).toBe(5);
    expect(nextBlock(later, plan)?.id).toBe(topic(s, 'Federalism').id);
  });
  it('a missed day adds nothing to the next one', () => {
    const plan = planToday(snap(DAY, spec), {});
    expect(planToday(snap(addDays(DAY, 1), spec), { start: DAY, plan }).goal).toBe(50);
  });
});

describe('priorities', () => {
  const s = snap(DAY, { [`${POLITY}/Rights`]: 3, 'GS-2/Social Justice/Health': 3, 'Ethics /Attitude/X': 3, 'GS -1/Society/Caste': 3, 'GS -1/Geography/Coal (2017 · 2021)': 3, 'GS -1/Geography/Tides': 3, 'GS-3/Odd folder/Things (2017 · 2018 · 2019)': 3 });
  const tier = (name: string, saved: Saved = {}) => tierOf(topic(s, name), saved);
  it('starts where the marks are', () => {
    expect(['Rights', 'Health', 'X', 'Caste', 'Coal', 'Tides', 'Things'].map((n) => tier(n))).toEqual(['must', 'must', 'must', 'should', 'should', 'light', 'light']);
  });
  it('one click moves a topic or its whole subject; the topic wins', () => {
    expect(tier('Tides', { tiers: { 'GS -1/Geography': 'must' } })).toBe('must');
    expect(tier('Tides', { tiers: { 'GS -1/Geography': 'must', 'GS -1/Geography/Tides': 'light' } })).toBe('light');
  });
  it('Should comes back once, Light only when weak', () => {
    const h = { 'Coal (2017 · 2021)-0': { h: [rev('2027-01-05')], next: DAY }, 'Coal (2017 · 2021)-1': { h: [rev('2027-01-02'), rev('2027-01-05')], next: DAY }, 'Tides-0': { h: [rev('2027-01-05')], next: DAY }, 'Tides-1': { h: [rev('2027-01-05', 0)], next: DAY } };
    const d = snap(DAY, { 'GS -1/Geography/Coal (2017 · 2021)': 2, 'GS -1/Geography/Tides': 2 }, h);
    const p = planToday(d, {});
    expect(p.blocks.map((b) => [b.id.split('/').pop(), b.rev])).toEqual([['Coal (2017 · 2021)', 1], ['Tides', 1]]);
  });
  it('weak portions: Must first, then the most weak cards', () => {
    const d = snap(DAY, { [`${POLITY}/Rights`]: 5, [`${POLITY}/Bodies`]: 5, 'GS -1/Geography/Tides': 5 }, { ...seen('Tides', 5, 0), ...seen('Rights', 1, 0.5), ...seen('Bodies', 3, 0) });
    expect(weakTopics(d, {}).map((t) => [t.name, t.weak])).toEqual([['Bodies', 3], ['Rights', 1], ['Tides', 5]]);
  });
});

describe('short, long and swapped days', () => {
  const spec: Spec = { [`${POLITY}/Federalism`]: 25, [`${POLITY}/Rights`]: 20, [`${POLITY}/Judiciary`]: 24, [`${POLITY}/Bodies`]: 13, 'GS -1/Geography/Coal (2017 · 2021)': 30 };
  it('10, 50 or 75 cards', () => {
    const s = snap(DAY, spec);
    expect(total(planToday(s, {}, 'short'))).toBe(SIZES.short);
    expect(total(planToday(s, {}, 'long'))).toBe(SIZES.long);
  });
  it('a change of length keeps what is done and counts it', () => {
    const plan = planToday(snap(DAY, spec), {});
    const s = snap(DAY, spec, seen('Federalism', 6, 1, '2027-02-01', DAY));
    const short = planToday(s, { plan }, 'short');
    expect(total(short)).toBe(10);
    expect(short.blocks[0]).toMatchObject({ id: `${POLITY}/Federalism`, base: 0 });
    expect(short.blocks.reduce((n, b) => n + openIn(b, s.topics.find((t) => t.id === b.id)), 0)).toBe(4);
  });
  it('swap brings one other topic of the same priority and does not offer the old one again', () => {
    const s = snap(DAY, spec);
    let plan = planToday(s, {});
    const first = plan.blocks[0].id;
    const before = total(plan);
    plan = swap(s, {}, plan, first);
    expect(plan.blocks.some((b) => b.id === first)).toBe(false);
    expect(total(plan)).toBe(before);
    expect(plan.swapped).toEqual([first]);
    expect(new Set(plan.blocks.map((b) => b.id)).size).toBe(plan.blocks.length);
  });
  it('swap leaves the plan alone when there is nothing else', () => {
    const s = snap(DAY, { [`${POLITY}/Rights`]: 5 });
    const plan = planToday(s, {});
    expect(swap(s, {}, plan, `${POLITY}/Rights`)).toBe(plan);
  });
  it('comes back gently after a gap', () => {
    const s = snap(DAY, spec, seen('Rights', 3, 1, DAY, '2027-01-02'));
    expect(planToday(s, { start: '2027-01-01' })).toMatchObject({ goal: 25, easy: true });
    expect(planToday(s, { start: '2027-01-01' }, 'normal')).toMatchObject({ goal: 50, easy: false });
    expect(planToday(s, {})).toMatchObject({ goal: 50, easy: false });
  });
});

describe('time running out', () => {
  const big: Spec = { [`${POLITY}/Federalism`]: 400, 'GS -1/Geography/Coal (2017 · 2021)': 400, 'GS -1/Geography/Tides': 400 };
  it('Light goes first, then Should, never Must', () => {
    const f = forecast(snap('2027-04-20', big), {});
    expect(f.fits).toBe(false);
    expect(f.waiting).toEqual(['GS -1/Geography/Tides', 'GS -1/Geography/Coal (2017 · 2021)']);
  });
  it('has room for 3,000 cards at five days a week from today', () => {
    const f = forecast(snap('2026-12-26', big), {});
    expect([f.unseen + f.toMake, f.fits, f.waiting]).toEqual([3000, true, []]);
    expect(f.allSeen).toBe('2027-05-15');
  });
  it('learns the real pace after two weeks', () => {
    const h = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`Tides-${i}`, { h: [rev(addDays('2027-01-11', i * 2))], next: '2027-06-01' }]));
    expect(forecast(snap('2027-01-27', big, h), { start: '2027-01-11' }).rate).toBeCloseTo(3.5, 1);
    expect(forecast(snap('2027-01-20', big, h), { start: '2027-01-11' }).rate).toBe(5);
  });
  it('the last ten days hold no new cards, only Must and weak ones', () => {
    const s = snap('2027-05-25', big, { ...seen('Federalism', 100, 1, '2027-07-01', '2027-05-01'), ...seen('Tides', 3, 0, '2027-05-20', '2027-05-01'), ...seen('Coal (2017 · 2021)', 50, 1, '2027-05-20', '2027-05-01') });
    const p = planToday(s, {});
    expect(p.blocks.every((b) => b.fresh === 0)).toBe(true);
    expect(total(p)).toBe(50);
    const coal = p.blocks.find((b) => b.id.includes('Coal'));
    expect(coal?.rev ?? 0).toBe(0);
  });
  it('names the subjects without cards, most marks first', () => {
    expect(forecast(snap(DAY, { [`${POLITY}/Rights`]: 100 }), {}).build.slice(0, 3).map((b) => b.name)).toEqual(['Ethics', 'Geography', 'Society']);
  });
});

describe('writing and Sunday', () => {
  it('offers a question from a finished topic until one is written', () => {
    const s = snap(DAY, { [`${POLITY}/Judiciary`]: 2, [`${POLITY}/Rights`]: 2 }, seen('Judiciary', 2));
    const w = toWrite(s, {});
    expect(w?.topic.name).toBe('Judiciary');
    expect(pyqsOf(topic(s, 'Judiciary'))).toContain(w?.pyq);
    expect(toWrite(s, { passed: [w?.pyq.i ?? 0] })?.pyq.i).not.toBe(w?.pyq.i);
    expect(toWrite(s, { written: { [w?.pyq.i ?? 0]: DAY } })).toBeNull();
  });
  it('three lines on Sunday, none on other days', () => {
    const sunday = '2026-12-27';
    const start = '2026-12-21';
    const s = snap(sunday, { [`${POLITY}/Rights`]: 9 }, { ...seen('Rights', 4, 1, sunday, '2026-12-23') });
    expect(sundayNote(s, { start })).toEqual(['1 study day (goal 5), 4 reviews.', 'Nothing had to move.', 'Every card still gets seen before the last revision.']);
    expect(sundayNote({ ...s, day: '2026-12-26' }, { start })).toBeNull();
  });
  it('remembers how the week began, once', () => {
    const s = snap(DAY, { [`${POLITY}/Rights`]: 9 });
    const saved = openWeek(s, {});
    expect(saved).toMatchObject({ start: DAY, week: { monday: DAY, waiting: [] } });
    expect(openWeek({ ...s, day: addDays(DAY, 2) }, saved)).toBe(saved);
  });
  it('opens due and new cards, or the whole topic when neither is there', () => {
    expect(reviewUrl({ id: 'x', n: 5, seen: 2, due: 0 })).toBe('/flashcards/x');
    expect(reviewUrl({ id: 'x', n: 5, seen: 5, due: 1 })).toBe('/flashcards/x');
    expect(reviewUrl({ id: 'x', n: 5, seen: 5, due: 0 })).toBe('/flashcards/x/all');
  });
});

describe('the whole way to 1 June', () => {
  // 3,000 cards, five days a week, one answer in six forgotten
  it('keeps every promise', () => {
    const spec: Spec = {};
    for (let i = 0; i < 45; i++) spec[`GS-2/Polity/Must ${i}`] = 20;
    for (let i = 0; i < 60; i++) spec[`GS -1/Geography/Should ${i} (2017 · 2021)`] = 20;
    for (let i = 0; i < 60; i++) spec[`GS -1/Geography/Light ${i}`] = 15;
    const b = base(spec);
    const cards = new Map<string, RawCard>(b.cards.map((c) => [c.remId, c]));
    const inTopic = new Map<string, string[]>();
    for (const r of b.rems) if (cards.has(r.id)) inTopic.set(r.parent as string, [...(inTopic.get(r.parent as string) ?? []), r.id]);
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gaps = [1, 4, 11, 28, 60];
    let saved: Saved = {};
    let last = snapshotOf(buildIndex(b.rems, b.cards), at('2026-12-26'));
    const goals = new Set<number>();
    for (let day = '2026-12-28'; day < PLAN.exam; day = addDays(day, 1)) {
      if (weekday(day) > 4) continue;
      last = snapshotOf(buildIndex(b.rems, b.cards), at(day));
      saved = openWeek(last, saved);
      const plan = planToday(last, saved);
      saved = { ...saved, plan };
      goals.add(total(plan));
      if (day > lastNewDay()) expect(plan.blocks.every((x) => x.fresh === 0)).toBe(true);
      for (const block of plan.blocks) {
        const ids = inTopic.get(block.id) as string[];
        const due = ids.filter((id) => (cards.get(id)?.repetitionHistory?.length ?? 0) > 0).sort((x, y) => (cards.get(x)?.nextRepetitionTime ?? 0) - (cards.get(y)?.nextRepetitionTime ?? 0)).slice(0, block.rev);
        const fresh = ids.filter((id) => !cards.get(id)?.repetitionHistory?.length).slice(0, block.fresh);
        for (const id of [...due, ...fresh]) {
          const c = cards.get(id) as RawCard;
          const score = random() < 1 / 6 ? 0 : 1;
          c.repetitionHistory = [...(c.repetitionHistory ?? []), { date: at(day), score }];
          let good = 0;
          for (const r of c.repetitionHistory) good = r.score ? good + 1 : 0;
          c.nextRepetitionTime = at(addDays(day, good ? gaps[Math.min(good - 1, 4)] : 1));
        }
      }
    }
    const end = snapshotOf(buildIndex(b.rems, b.cards), at('2027-05-31'));
    const sum = (word: string, key: 'n' | 'seen' | 'strong' | 'reviews') => end.topics.filter((t) => t.name.startsWith(word)).reduce((n, t) => n + t[key], 0);
    expect([...goals]).toEqual([50]); // always 50, never a backlog
    expect(sum('Must', 'seen')).toBe(sum('Must', 'n'));
    expect(sum('Should', 'seen')).toBe(sum('Should', 'n'));
    expect(sum('Must', 'reviews') / sum('Must', 'n')).toBeGreaterThan(3);
    const least = Math.min(...end.topics.filter((t) => t.name.startsWith('Must')).map((t) => t.reviews / t.n));
    expect(least).toBeGreaterThan(2); // no Must topic is left behind
  }, 30_000); // 109 study days on 3,000 cards
});
