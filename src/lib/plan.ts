/**
 * The planner. Given the topics, the saved choices and today's date it answers one question: which cards now?
 * Pure functions: the same input always gives the same plan.
 */
import pyqs from '../data/pyqs.json';
import { PLAN, SIZES, SUBJECTS, subjectOf, type Size, type Tier } from './config';
import { addDays, daysBetween, mondayOf, weekday } from './days';
import type { Snapshot, Topic } from './model';

export interface Pyq {
  i: number;
  y: number;
  m: number;
  t: string;
  k: string;
  q: string;
}
const byId = new Map<string, Pyq[]>();
const byName = new Map<string, Pyq[]>();
for (const p of pyqs as Pyq[]) {
  byId.set(p.t, [...(byId.get(p.t) ?? []), p]);
  byName.set(p.k, [...(byName.get(p.k) ?? []), p]);
}
/** Past questions on a topic, newest first. A rebuilt topic is still found by its name. */
export const pyqsOf = (t: Topic): Pyq[] => byId.get(t.id) ?? byName.get(`${t.subject} / ${t.name}`) ?? [];
export const marksOf = (t: Topic): number => pyqsOf(t).reduce((n, p) => n + p.m, 0);
export const yearsAsked = (t: Topic): number => new Set([...t.years, ...pyqsOf(t).map((p) => p.y)]).size;

/** One topic's share of a day. */
export interface Block {
  id: string;
  /** cards to revise and new cards */
  rev: number;
  fresh: number;
  /** cards of this topic already reviewed today when the block was made */
  base: number;
}
export interface DayPlan {
  day: string;
  size: Size;
  /** cards asked for today */
  goal: number;
  /** half a day after a gap */
  easy: boolean;
  blocks: Block[];
  /** topics swapped away today */
  swapped: string[];
}
/** Everything that is remembered between days, kept in RemNote's plugin storage. */
export interface Saved {
  /** first day the planner was used */
  start?: string;
  /** topic or subject folder -> chosen priority */
  tiers?: Record<string, Tier>;
  plan?: DayPlan;
  /** past question -> day it was written */
  written?: Record<string, string>;
  /** past questions passed over */
  passed?: number[];
  /** what was waiting at the end of the queue when this week began */
  week?: { monday: string; waiting: string[] };
}

export function tierOf(t: Topic, saved: Saved): Tier {
  const chosen = saved.tiers?.[t.id] ?? saved.tiers?.[t.subjectId];
  if (chosen) return chosen;
  const tier = subjectOf(t.subject)?.tier;
  if (tier && tier !== 'asked') return tier;
  return tier === 'asked' && yearsAsked(t) >= 2 ? 'should' : 'light';
}

const RANK: Record<Tier, number> = { must: 0, should: 1, light: 2 };
interface Ranked {
  t: Topic;
  tier: Tier;
  marks: number;
  asked: number;
}
const rank = (snap: Snapshot, saved: Saved): Ranked[] =>
  snap.topics.map((t) => ({ t, tier: tierOf(t, saved), marks: marksOf(t), asked: yearsAsked(t) }));
/** Must first, then by marks, then by how many years it was asked. */
const byWorth = (a: Ranked, b: Ranked) =>
  RANK[a.tier] - RANK[b.tier] || b.marks - a.marks || b.asked - a.asked || b.t.n - a.t.n || a.t.name.localeCompare(b.t.name);

export const lastNewDay = (): string => addDays(PLAN.exam, -PLAN.finalDays - 1);

/** Days studied before today, newest first. */
const studyDays = (snap: Snapshot, today: string): string[] =>
  Object.keys(snap.calendar).filter((d) => d < today && snap.calendar[d] > 0).sort().reverse();

/** Study days a week: the target at first, then what the last four weeks really looked like. */
export function daysPerWeek(snap: Snapshot, saved: Saved, today: string): number {
  const since = saved.start ? daysBetween(saved.start, today) : 0;
  if (since < PLAN.measureAfter) return PLAN.daysPerWeek;
  const span = Math.min(28, since);
  const from = addDays(today, -span);
  const n = studyDays(snap, today).filter((d) => d >= from).length;
  return Math.max(1, Math.min(7, (n / span) * 7));
}

export interface Forecast {
  /** study days a week it is based on */
  rate: number;
  cards: number;
  unseen: number;
  /** cards still to be made */
  toMake: number;
  /** when every card, made or not, has been seen once */
  allSeen: string;
  fits: boolean;
  /** when the unseen cards in the base run out */
  runsOut: string | null;
  /** topics that no longer fit before the exam, least valuable first */
  waiting: string[];
  /** subjects with hardly any cards for their marks */
  build: Array<{ name: string; marks: number; cards: number }>;
}
export function forecast(snap: Snapshot, saved: Saved): Forecast {
  const today = snap.day;
  const rate = daysPerWeek(snap, saved, today);
  const perDay = SIZES.normal * PLAN.newShare;
  const cards = snap.topics.reduce((n, t) => n + t.n, 0);
  const unseen = snap.topics.reduce((n, t) => n + t.n - t.seen, 0);
  const toMake = Math.max(0, PLAN.target - cards);
  const dayAfter = (count: number) => addDays(today, Math.ceil(((count / perDay) * 7) / rate));
  const room = Math.floor((Math.max(0, daysBetween(today, lastNewDay()) + 1) * rate) / 7) * perDay;

  let over = unseen + toMake - room;
  const waiting: string[] = [];
  for (const r of rank(snap, saved).filter((x) => x.tier !== 'must' && x.t.n > x.t.seen).sort(byWorth).reverse()) {
    if (over <= 0) break;
    waiting.push(r.t.id);
    over -= r.t.n - r.t.seen;
  }
  const build = SUBJECTS.map((s) => ({
    name: s.name,
    marks: s.marks,
    cards: snap.topics.filter((t) => subjectOf(t.subject) === s).reduce((n, t) => n + t.n, 0),
  }))
    .filter((s) => s.cards < s.marks / 2)
    .sort((a, b) => b.marks - a.marks);
  const allSeen = dayAfter(unseen + toMake);
  return { rate, cards, unseen, toMake, allSeen, fits: allSeen <= lastNewDay(), runsOut: unseen ? dayAfter(unseen) : null, waiting, build };
}

const inFinalDays = (today: string): boolean => daysBetween(today, PLAN.exam) <= PLAN.finalDays;
/** Cards of a topic worth revising today: Must until strong, Should once more, Light only when weak. */
const revisable = ({ t, tier }: Ranked, final: boolean): number =>
  tier === 'must' ? t.growDue : tier === 'should' && !final ? t.secondDue : t.weakDue;

interface Room {
  rev: number;
  fresh: number;
}
/** Shares `count` cards out over topics that are not in the plan yet. */
function share(snap: Snapshot, saved: Saved, count: number, newCount: number, taken: Map<string, Room>, skip: Set<string>, waiting: Set<string>): void {
  const today = snap.day;
  const left = daysBetween(today, PLAN.exam);
  const final = inFinalDays(today);
  const toRevise = (r: Ranked) => revisable(r, final);
  const all = rank(snap, saved).filter((r) => !skip.has(r.t.id));
  const room = (id: string) => taken.get(id) ?? { rev: 0, fresh: 0 };
  const take = (list: Ranked[], kind: keyof Room, available: (r: Ranked) => number, wanted: number): number => {
    let rest = wanted;
    for (const r of list) {
      if (rest <= 0) break;
      const at = room(r.t.id);
      const n = Math.min(rest, available(r) - at[kind]);
      if (n <= 0) continue;
      taken.set(r.t.id, { ...at, [kind]: at[kind] + n });
      rest -= n;
    }
    return wanted - rest;
  };

  // revision: weak cards first, then whichever topic rested longest, so no Must topic is left behind; Must first in both
  const due = all.filter((r) => toRevise(r) > 0).sort(byWorth);
  const rested = [...due].sort((a, b) => RANK[a.tier] - RANK[b.tier] || (a.t.last < b.t.last ? -1 : a.t.last > b.t.last ? 1 : 0) || byWorth(a, b));
  const revise = (wanted: number): number => {
    const must = due.filter((r) => r.tier === 'must');
    const weak = take(must, 'rev', (r) => Math.min(r.t.weakDue, toRevise(r)), Math.round(wanted * PLAN.weakShare));
    return weak + take(rested, 'rev', toRevise, wanted - weak);
  };
  const fresh = (r: Ranked) => r.t.n - r.t.seen;
  // new: a started topic is finished before the next one opens; what no longer fits comes last
  const unseen = final
    ? []
    : all
        .filter((r) => fresh(r) > 0)
        .sort((a, b) => Number(waiting.has(a.t.id)) - Number(waiting.has(b.t.id)) || RANK[a.tier] - RANK[b.tier] || Number(b.t.seen > 0) - Number(a.t.seen > 0) || byWorth(a, b));
  const must = unseen.filter((r) => r.tier === 'must');
  const rest = unseen.filter((r) => r.tier !== 'must');
  // when time is short for Must itself, it takes every new place
  const mustLeft = must.reduce((n, r) => n + fresh(r), 0);
  const days = Math.max(1, (Math.max(0, left - PLAN.finalDays) * daysPerWeek(snap, saved, today)) / 7);
  const mustShare = Math.max(PLAN.mustShare, Math.min(1, mustLeft / (days * SIZES.normal * PLAN.newShare)));

  const wantNew = final ? 0 : newCount;
  let done = revise(count - wantNew);
  let made = take(must, 'fresh', fresh, Math.round(wantNew * mustShare));
  made += take(rest, 'fresh', fresh, wantNew - made);
  made += take(must, 'fresh', fresh, wantNew - made);
  // whichever side is short, the other one fills the day
  if (done + made < count) made += take(must.concat(rest), 'fresh', fresh, count - done - made);
  if (done + made < count) done += revise(count - done - made);
  if (done + made < count) {
    // nothing new and nothing due: Must cards that rested longest, then weak ones
    const again = all
      .filter((r) => (r.tier === 'must' && r.t.seen > 0) || r.t.weak > 0)
      .sort((a, b) => Number(b.t.weak > 0) - Number(a.t.weak > 0) || (a.t.last < b.t.last ? -1 : a.t.last > b.t.last ? 1 : byWorth(a, b)));
    take(again, 'rev', (r) => (r.tier === 'must' ? r.t.seen : r.t.weak) - r.t.today, count - done - made);
  }
}

const toBlocks = (snap: Snapshot, saved: Saved, taken: Map<string, Room>): Block[] => {
  const ranked = new Map(rank(snap, saved).map((r) => [r.t.id, r]));
  return [...taken]
    .map(([id, room]) => ({ id, ...room, base: ranked.get(id)?.t.today ?? 0 }))
    .sort((a, b) => Number(b.rev > 0) - Number(a.rev > 0) || byWorth(ranked.get(a.id) as Ranked, ranked.get(b.id) as Ranked));
};

/** Cards reviewed for a block since it was made. */
export const doneIn = (b: Block, topic: Topic | undefined): number => Math.max(0, Math.min(b.rev + b.fresh, (topic?.today ?? 0) - b.base));
export const planned = (b: Block): number => b.rev + b.fresh;
/** What is still open in a block; a topic with nothing left to show counts as finished. */
export function openIn(b: Block, topic: Topic | undefined): number {
  if (!topic) return 0;
  return Math.min(planned(b) - doneIn(b, topic), Math.max(0, topic.n - topic.today));
}
export const doneToday = (snap: Snapshot): number => snap.topics.reduce((n, t) => n + t.today, 0);

/** Days since the last study day, 0 when there is none. */
const gapBefore = (snap: Snapshot, today: string): number => {
  const last = studyDays(snap, today)[0];
  return last ? daysBetween(last, today) - 1 : 0;
};

/** Today's plan: the saved one if it is from today, otherwise a fresh one. A missed day adds nothing to it. */
export function planToday(snap: Snapshot, saved: Saved, size?: Size, rebuild = false): DayPlan {
  const old = saved.plan?.day === snap.day ? saved.plan : undefined;
  if (old && !rebuild && (!size || (size === old.size && !old.easy))) return old;
  const easy = !size && (old ? old.easy : !!saved.start && gapBefore(snap, snap.day) >= PLAN.restartAfter);
  const length = size ?? old?.size ?? 'normal';
  const goal = easy ? SIZES.normal / 2 : SIZES[length];
  const topics = new Map(snap.topics.map((t) => [t.id, t]));
  // a new length keeps what was already started and plans only the rest
  const kept = (old?.blocks ?? [])
    .map((b) => ({ b, done: doneIn(b, topics.get(b.id)) }))
    .filter(({ done }) => done > 0)
    .map(({ b, done }) => ({ ...b, rev: Math.min(b.rev, done), fresh: done - Math.min(b.rev, done) }));
  const count = Math.max(0, goal - doneToday(snap));
  const taken = new Map<string, Room>();
  const swapped = old?.swapped ?? [];
  const waiting = new Set(forecast(snap, saved).waiting);
  share(snap, saved, count, Math.round(count * PLAN.newShare), taken, new Set(swapped), waiting);
  const blocks = toBlocks(snap, saved, taken).filter((b) => !kept.some((k) => k.id === b.id));
  for (const k of kept) {
    const more = taken.get(k.id);
    if (more) Object.assign(k, { rev: k.rev + more.rev, fresh: k.fresh + more.fresh });
  }
  return { day: snap.day, size: length, goal, easy, blocks: [...kept, ...blocks], swapped };
}

/** Puts another topic in a block's place for today: same priority first, the same number of cards when it has them. */
export function swap(snap: Snapshot, saved: Saved, plan: DayPlan, id: string): DayPlan {
  const at = plan.blocks.findIndex((b) => b.id === id);
  const topic = snap.topics.find((t) => t.id === id);
  if (at < 0 || !topic) return plan;
  const block = plan.blocks[at];
  const done = doneIn(block, topic);
  const swapped = [...plan.swapped, id];
  const skip = new Set([...swapped, ...plan.blocks.map((b) => b.id)]);
  const final = inFinalDays(snap.day);
  const tier = tierOf(topic, saved);
  const put: Block[] = [];
  let open = openIn(block, topic);
  const others = rank(snap, saved)
    .filter((r) => !skip.has(r.t.id))
    .sort((a, b) => Number(b.tier === tier) - Number(a.tier === tier) || byWorth(a, b));
  for (const r of others) {
    if (open <= 0) break;
    const rev = Math.min(open, revisable(r, final));
    const fresh = final ? 0 : Math.min(open - rev, r.t.n - r.t.seen);
    if (rev + fresh === 0) continue;
    put.push({ id: r.t.id, rev, fresh, base: r.t.today });
    open -= rev + fresh;
  }
  if (!put.length) return plan; // nothing else to offer
  const kept = done ? [{ ...block, rev: Math.min(block.rev, done), fresh: done - Math.min(block.rev, done) }] : [];
  return { ...plan, swapped, blocks: [...plan.blocks.slice(0, at), ...kept, ...put, ...plan.blocks.slice(at + 1)] };
}

/** The block to open next. */
export const nextBlock = (snap: Snapshot, plan: DayPlan): Block | undefined =>
  plan.blocks.find((b) => openIn(b, snap.topics.find((t) => t.id === b.id)) > 0);

/** RemNote's own review of one topic: due and new cards, or every card when none of them is due. */
export const reviewUrl = (t: Pick<Topic, 'id' | 'n' | 'seen' | 'due'>): string =>
  `/flashcards/${t.id}${t.due > 0 || t.n > t.seen ? '' : '/all'}`;

/** Weak portions, in the planner's order. */
export const weakTopics = (snap: Snapshot, saved: Saved): Topic[] =>
  rank(snap, saved)
    .filter((r) => r.t.weak > 0)
    .sort((a, b) => RANK[a.tier] - RANK[b.tier] || b.t.weak - a.t.weak || byWorth(a, b))
    .map((r) => r.t);

/** The question to write: from the topic finished last, as long as none of its questions has been written. */
export function toWrite(snap: Snapshot, saved: Saved): { topic: Topic; pyq: Pyq } | null {
  const passed = new Set(saved.passed ?? []);
  const finished = snap.topics
    .filter((t) => t.n > 0 && t.seen === t.n && pyqsOf(t).length && !pyqsOf(t).some((p) => saved.written?.[p.i]))
    .sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : marksOf(b) - marksOf(a)));
  for (const topic of finished) {
    const pyq = pyqsOf(topic).find((p) => !passed.has(p.i));
    if (pyq) return { topic, pyq };
  }
  return null;
}

/** Three lines on Sunday: the week, what moved, where it leads. */
export function sundayNote(snap: Snapshot, saved: Saved): string[] | null {
  if (weekday(snap.day) !== 6) return null;
  const monday = mondayOf(snap.day);
  if (!saved.start || saved.start >= snap.day) return null;
  const week = Array.from({ length: 7 }, (_, i) => snap.calendar[addDays(monday, i)] ?? 0);
  const days = week.filter(Boolean).length;
  const reviews = week.reduce((a, b) => a + b, 0);
  const f = forecast(snap, saved);
  const before = new Set(saved.week?.monday === monday ? saved.week.waiting : []);
  const name = (id: string) => snap.topics.find((t) => t.id === id)?.name;
  const list = (ids: string[]) => {
    const names = ids.map(name).filter(Boolean);
    return names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ');
  };
  const added = f.waiting.filter((id) => !before.has(id));
  const back = [...before].filter((id) => !f.waiting.includes(id) && (snap.topics.find((t) => t.id === id)?.seen ?? 0) === 0);
  const moved = added.length ? `Moved to the end: ${list(added)}.` : back.length ? `Back in the plan: ${list(back)}.` : 'Nothing had to move.';
  return [`${days} study day${days === 1 ? '' : 's'} (goal ${PLAN.daysPerWeek}), ${reviews} reviews.`, moved, f.fits ? 'Every card still gets seen before the last revision.' : 'Must topics are safe. The rest no longer fits at this pace.'];
}

/** Keeps the week's starting point, so Sunday can say what changed. */
export function openWeek(snap: Snapshot, saved: Saved): Saved {
  const monday = mondayOf(snap.day);
  const start = saved.start ?? snap.day;
  if (saved.week?.monday === monday && saved.start) return saved;
  return { ...saved, start, week: { monday, waiting: forecast(snap, saved).waiting } };
}
