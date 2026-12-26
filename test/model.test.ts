import { describe, expect, it } from 'vitest';
import { addDays, dayOf, daysBetween, endOf, longDate, mondayOf, weekday } from '../src/lib/days';
import { buildIndex, judge, realReviews, tidy, topicsOf, yearsIn } from '../src/lib/model';
import { at, base, rem, rev, snap, topic } from './base';

describe('days', () => {
  it('a review at 2 am belongs to the evening before', () => {
    expect(dayOf(at('2027-01-10', 2))).toBe('2027-01-09');
    expect(dayOf(at('2027-01-10', 5))).toBe('2027-01-10');
    expect(dayOf(endOf('2027-01-10'))).toBe('2027-01-10');
    expect(dayOf(endOf('2027-01-10') + 1)).toBe('2027-01-11');
  });
  it('counts across months, years and weeks', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(daysBetween('2026-12-26', '2027-06-01')).toBe(157);
    expect(weekday('2026-12-27')).toBe(6);
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
    expect(longDate('2027-06-01', true)).toBe('1 June 2027');
  });
});

describe('reviews', () => {
  it('counts Forgot, Hard, Good, Easy and practice; not skips, leech notices or manual dates', () => {
    const h = [0, 0.5, 1, 1.5, 0.01, 2, 4, 5].map((score, i) => ({ date: i, score }));
    expect(realReviews(h)).toHaveLength(4);
  });
  it('starts again after a reset, in date order', () => {
    expect(realReviews([{ date: 3, score: 1 }, { date: 1, score: 1 }, { date: 2, score: 3 }])).toEqual([{ date: 3, score: 1 }]);
    expect(realReviews(undefined)).toEqual([]);
  });
});

describe('strong and weak', () => {
  const days = (...list: Array<[string, number]>) => judge(list.map(([d, s]) => rev(d, s)));
  it('strong needs three good days, each two days after the last', () => {
    expect(days(['2027-01-01', 1], ['2027-01-03', 1], ['2027-01-05', 1]).strong).toBe(true);
    expect(days(['2027-01-01', 1], ['2027-01-02', 1], ['2027-01-03', 1]).strong).toBe(false);
    expect(days(['2027-01-01', 1], ['2027-01-01', 1], ['2027-01-01', 1]).strong).toBe(false);
  });
  it('weak after Forgot or Hard, until two good answers on different days', () => {
    expect(days(['2027-01-01', 0]).weak).toBe(true);
    expect(days(['2027-01-01', 0.5]).weak).toBe(true);
    expect(days(['2027-01-01', 0], ['2027-01-01', 1]).weak).toBe(true);
    expect(days(['2027-01-01', 0], ['2027-01-02', 1], ['2027-01-02', 1]).weak).toBe(true);
    expect(days(['2027-01-01', 0], ['2027-01-02', 1], ['2027-01-04', 1.5]).weak).toBe(false);
    expect(days(['2027-01-01', 1]).weak).toBe(false);
    expect(judge([]).weak).toBe(false);
  });
  it('a forgotten card is not strong any more', () => {
    expect(days(['2027-01-01', 1], ['2027-01-03', 1], ['2027-01-05', 1], ['2027-01-20', 0]).strong).toBe(false);
  });
});

describe('names', () => {
  it('drops numbers, years and the cluster ending', () => {
    expect(tidy('Oceans (Mains clusters)')).toBe('Oceans');
    expect(tidy('4. Geophysical Phenomena')).toBe('Geophysical Phenomena');
    expect(tidy('01 Buddhist art (2020)')).toBe('Buddhist art');
    expect(tidy("India's cropping pattern (2017 · 2018 · 2023 to 2026)")).toBe("India's cropping pattern");
    expect(tidy('1 Ethics and human interface: concepts')).toBe('Ethics and human interface');
    expect(tidy('42nd Amendment')).toBe('42nd Amendment');
    expect(tidy(null)).toBe('');
  });
  it('reads the years asked', () => {
    expect(yearsIn('Coal (2017 · 2021)')).toEqual([2017, 2021]);
    expect(yearsIn('Pattern (2017 · 2023 to 2026)')).toEqual([2017, 2023, 2024, 2025, 2026]);
    expect(yearsIn('Lord Curzon (1899–1905)')).toEqual([]);
  });
});

describe('topics', () => {
  it('papers, subjects and topics', () => {
    const s = snap('2027-01-10', { 'GS -1/Geography/Syllabus - wise/1. World/Lakes': 30, 'GS -1/Geography/Syllabus - wise/1. World/Tides': 20, 'GS-2/Polity/Federalism': 5, 'Ethics /Syllabus/2 Attitude: concepts/What it is': 6 });
    expect(s.topics.map((t) => [t.paper, t.subject, t.name, t.cards.length])).toEqual([
      ['GS 1', 'Geography', 'Lakes', 30],
      ['GS 1', 'Geography', 'Tides', 20],
      ['GS 2', 'Polity', 'Federalism', 5],
      ['GS 4', 'Ethics', 'What it is', 6],
    ]);
  });
  it('every card is in exactly one topic, also when it lies beside the folders or inside another question', () => {
    const b = base({ 'GS-3/Economy': 3, 'GS-3/Economy/Banking': 2, 'GS-3': 1 });
    b.rems.push(rem('inner', 'Banking-0', 'Inside'));
    b.cards.push({ _id: 'x', remId: 'inner', repetitionHistory: [] });
    const topics = topicsOf(buildIndex(b.rems, b.cards), '2027-01-10');
    expect(topics.reduce((n, t) => n + t.cards.length, 0)).toBe(7);
    expect(topics.map((t) => [t.name, t.cards.length]).sort()).toEqual([['Banking', 3], ['Economy', 3], ['GS-3', 1]]);
  });
  it('keeps the order of the page, not the order RemNote answers in', () => {
    const b = base({ 'GS-2/Polity/Rights': 3 });
    const page = b.rems.find((r) => r.id === 'GS-2/Polity/Rights')!;
    page.children = ['note', 'Rights-2', 'Rights-0', 'Rights-1'];
    const t = topicsOf(buildIndex(b.rems, b.cards), '2027-01-10')[0];
    expect(t.cards.map((c) => c[0])).toEqual(['Rights-2', 'Rights-0', 'Rights-1']);
  });
  it('puts topics under UPSC\'s own lines', () => {
    const s = snap('2027-01-10', { 'GS-2/Polity/Federalism': 1, 'GS - 3/Environment/Air': 1, 'GS -1/Post-independence & World History/World History': 1, 'GS-2/International Relations/Quad': 1 });
    expect(topic(s, 'Federalism').line).toMatch(/^Functions and responsibilities of the Union/);
    expect(topic(s, 'Air').line).toMatch(/^Conservation, environmental pollution/);
    expect(topic(s, 'World History').line).toMatch(/^History of the world will include/);
    expect(topic(s, 'Quad').line).toBe('International Relations');
  });
  it('survives a loop and cards of a deleted note', () => {
    const i = buildIndex([rem('a', 'b', 'A'), rem('b', 'a', 'B')], [{ _id: '1', remId: 'a' }, { _id: '2', remId: 'gone' }]);
    expect(i.questions.size).toBe(1);
    expect(topicsOf(i, '2027-01-10')).toEqual([]);
  });
  it('pools two cards on one question', () => {
    const b = base({ 'GS-2/Polity/Rights': 1 });
    b.cards[0].repetitionHistory = [rev('2027-01-01')];
    b.cards.push({ _id: 'second', remId: 'Rights-0', repetitionHistory: [rev('2027-01-05', 0)] });
    const t = topicsOf(buildIndex(b.rems, b.cards), '2027-01-10')[0];
    expect(t.cards).toHaveLength(1);
    expect(t.cards[0][1]).toEqual(['c-Rights-0', 'second']);
    expect(t.cards[0][3]).toMatchObject({ g: 0, last: '2027-01-05' });
  });
  it('knows what is due and what was done today', () => {
    const s = snap('2027-01-10', { 'GS-2/Polity/Rights': 4 }, {
      'Rights-0': { h: [rev('2027-01-05', 0)], next: '2027-01-10' },
      'Rights-1': { h: [rev('2027-01-05')], next: '2027-02-10' },
      'Rights-2': { h: [rev('2027-01-10')], next: '2027-01-10' },
    });
    const [a, b, c, d] = topic(s, 'Rights').cards;
    expect([a[2], b[2], c[2], d[2]]).toEqual([1, 0, 0, 0]);
    expect([a[3]?.g, b[3]?.g, d[3]]).toEqual([0, 2, null]);
    expect(c).toHaveLength(5); // answered today: this morning it was new
    expect(c[4]).toBeNull();
    expect(s.calendar).toEqual({ '2027-01-05': 2, '2027-01-10': 1 });
  });
  it('times cards only after enough reviews', () => {
    const b = base({ 'GS-2/Polity/Rights': 60 });
    b.cards.forEach((c, i) => (c.repetitionHistory = [{ date: at('2027-01-05') + i, score: 1, responseTime: i === 0 ? 9e9 : 80_000 }]));
    expect(buildIndex(b.rems, b.cards).pace).toBe(80);
    expect(buildIndex(b.rems, b.cards.slice(0, 10)).pace).toBeNull();
  });
});
