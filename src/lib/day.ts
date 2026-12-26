/**
 * One day of study. Given the cards, their memory and the date it answers three questions: which cards now, in which
 * order, and which answers to write. Pure functions: the same morning always gives the same day.
 */
import { DAILY, PAPERS, PLAN, SIZES, USUAL, type Size } from './config';
import { recall, type Mem } from './memory';
import type { Snapshot, Topic } from './model';
import { inOrder, pyqsOf, type Pyq } from './pyqs';

/** question -> memory; a card that was never answered is not in it */
export type State = Map<string, Mem>;

export interface Deck {
  day: string;
  /** when the cards were counted */
  at: number;
  topics: Topic[];
  /** the topics in the order they are read */
  order: Topic[];
  topicOf: Map<string, Topic>;
  cards: Map<string, string[]>;
  now: State;
  /** as it stood this morning, so the day's plan stays the same all day */
  morning: State;
  /** seen before and wanted by RemNote today */
  due: Set<string>;
  calendar: Record<string, number>;
  /** seconds a card takes */
  pace: number;
}
export function deckOf(snap: Snapshot): Deck {
  const deck: Deck = { day: snap.day, at: snap.at, topics: snap.topics, order: inOrder(snap.topics), topicOf: new Map(), cards: new Map(), now: new Map(), morning: new Map(), due: new Set(), calendar: snap.calendar, pace: snap.pace ?? 60 };
  for (const t of snap.topics) {
    for (const [id, cards, due, now, before] of t.cards) {
      deck.topicOf.set(id, t);
      deck.cards.set(id, cards);
      if (due) deck.due.add(id);
      if (now) deck.now.set(id, now);
      const morning = now?.last === snap.day ? before : now;
      if (morning) deck.morning.set(id, morning);
    }
  }
  return deck;
}

export const idsOf = (t: Topic): string[] => t.cards.map((c) => c[0]);
const lastOf = (st: State, t: Topic): string => t.cards.reduce((m, [q]) => { const d = st.get(q)?.last ?? ''; return d > m ? d : m; }, '');
/** Most likely forgotten first. */
export const soonest = (ids: string[], st: State, day: string): string[] =>
  [...ids].sort((a, b) => recall(st.get(a) as Mem, day) - recall(st.get(b) as Mem, day));

/** The next new cards of a paper: a started topic is finished first, then its neighbours in the syllabus. */
export function readFrom(deck: Deck, st: State, paper: string, count: number): string[] {
  const unread = (t: Topic) => t.cards.some(([q]) => !st.has(q));
  const begun = (t: Topic) => t.cards.some(([q]) => st.has(q));
  const mine = deck.order.filter((t) => t.paper === paper && unread(t));
  const started = mine.filter(begun).sort((a, b) => (lastOf(st, a) < lastOf(st, b) ? 1 : lastOf(st, a) > lastOf(st, b) ? -1 : 0));
  const [lead, ...rest] = [...started, ...mine.filter((t) => !begun(t))];
  if (!lead) return [];
  const near = (t: Topic) => (begun(t) ? 4 : 0) + (t.line === lead.line ? 2 : 0) + (t.subject === lead.subject ? 1 : 0);
  const out: string[] = [];
  for (const t of [lead, ...rest.sort((a, b) => near(b) - near(a))]) {
    if (out.length >= count) break;
    out.push(...idsOf(t).filter((q) => !st.has(q)).slice(0, count - out.length));
  }
  return out;
}

/** The cards of a day: up to half to revise, most likely forgotten first, then new ones from GS 1, 2 and 3 in equal parts. */
export function planDay(deck: Deck, size: number): string[] {
  const { morning: st, day } = deck;
  const revise = soonest([...st.keys()], st, day).slice(0, Math.floor(size / 2));
  const fresh = size - revise.length;
  const left = new Map(DAILY.map((p) => [p, deck.topics.filter((t) => t.paper === p).reduce((n, t) => n + t.cards.filter(([q]) => !st.has(q)).length, 0)]));
  const want = new Map(DAILY.map((p, i) => [p, Math.min(Math.floor(fresh / DAILY.length) + (i < fresh % DAILY.length ? 1 : 0), left.get(p) ?? 0)]));
  let short = fresh - [...want.values()].reduce((a, b) => a + b, 0);
  for (const p of [...DAILY].sort((a, b) => (left.get(b) ?? 0) - (left.get(a) ?? 0))) {
    const more = Math.min(short, (left.get(p) ?? 0) - (want.get(p) ?? 0)); // a paper that runs out leaves its place to the fullest one
    want.set(p, (want.get(p) ?? 0) + more);
    short -= more;
  }
  const read = DAILY.flatMap((p) => readFrom(deck, st, p, want.get(p) ?? 0));
  // nothing new left: the day is all revision
  const again = short > 0 ? soonest([...st.keys()].filter((q) => !revise.includes(q)), st, day).slice(0, short) : [];
  return [...revise, ...again, ...read];
}

export interface Today {
  goal: number;
  /** cards answered today, planned or not: a card practised from the table counts too */
  did: number;
  /** what is still to do, in order */
  left: string[];
  /** how many of those are revision */
  revise: number;
}
export function today(deck: Deck, size: Size): Today {
  const all = planDay(deck, SIZES[size]);
  const goal = Math.min(SIZES[size], all.length);
  const did = [...deck.now.values()].filter((m) => m.last === deck.day).length;
  const left = all.filter((q) => deck.now.get(q)?.last !== deck.day).slice(0, Math.max(0, goal - did));
  return { goal, did, left, revise: left.filter((q) => deck.morning.has(q)).length };
}

/** A set of topics by last answer: Forgot, Partial, Effort, Easy, and not done yet. */
export function groups(deck: Deck, topics: Topic[]): string[][] {
  const out: string[][] = [[], [], [], [], []];
  for (const t of topics) for (const [q] of t.cards) out[deck.now.get(q)?.g ?? 4].push(q);
  return out.map((l, k) => (k < 4 ? soonest(l, deck.now, deck.day) : l));
}
/** Not done cards of one paper, in the order the days would bring them. */
export const unread = (deck: Deck, paper: string): string[] => readFrom(deck, deck.now, paper, Infinity);

/** Everything remembered between days, kept in RemNote's plugin storage and the same on every computer. */
export interface Saved {
  size?: { day: string; name: Size };
  /** past question -> the days it was written */
  written?: Record<string, string[]>;
  /** today's past questions, chosen once */
  today?: { day: string; ids: number[]; passed: number[] };
}
export const sizeOf = (saved: Saved, day: string): Size => (saved.size?.day === day && saved.size.name in SIZES ? saved.size.name : USUAL);

export interface Task {
  topic: Topic;
  pyq: Pyq;
  /** written once before today */
  again: boolean;
  done: boolean;
}
/** Past questions to write: papers in turn, from topics read to the end, the latest first; then topics begun; then old ones again. */
function choose(deck: Deck, saved: Saved, count: number, skip: Set<number>, only?: string): number[] {
  const { now: st, day } = deck;
  const before = (i: number) => (saved.written?.[i] ?? []).filter((d) => d < day).sort().pop() ?? '';
  const out: number[] = [];
  const used = new Set(skip);
  const perTopic = new Map<string, number>();
  const round = (list: Topic[], cap: number, again: boolean) => {
    const by = PAPERS.filter((p) => !only || p === only).map((p) => list.filter((t) => t.paper === p));
    for (let more = true; more && out.length < count; ) {
      more = false;
      for (const ts of by) {
        if (out.length >= count) break;
        const hits = ts.filter((t) => (perTopic.get(t.id) ?? 0) < cap).flatMap((t) => pyqsOf(t).filter((x) => !used.has(x.i) && !!before(x.i) === again).map((x) => ({ t, x })));
        const hit = again ? hits.sort((a, b) => (before(a.x.i) < before(b.x.i) ? -1 : before(a.x.i) > before(b.x.i) ? 1 : 0))[0] : hits[0];
        if (!hit) continue;
        more = true;
        out.push(hit.x.i);
        used.add(hit.x.i);
        perTopic.set(hit.t.id, (perTopic.get(hit.t.id) ?? 0) + 1);
      }
    }
  };
  const begun = deck.topics.filter((t) => lastOf(st, t)).sort((a, b) => (lastOf(st, a) < lastOf(st, b) ? 1 : lastOf(st, a) > lastOf(st, b) ? -1 : 0));
  const whole = begun.filter((t) => t.cards.every(([q]) => st.has(q)));
  round(whole, 2, false);
  round(begun, 2, false);
  round(begun, 99, false);
  round(begun, 2, true);
  round(begun, 99, true);
  return out;
}
/** Fills today's ten and keeps the ones already chosen. Returns the same object when nothing changed. */
export function settle(deck: Deck, saved: Saved): Saved {
  if (deck.day < PLAN.writeFrom) return saved;
  const old = saved.today?.day === deck.day ? saved.today : { day: deck.day, ids: [], passed: [] };
  const more = old.ids.length < PLAN.answers ? choose(deck, saved, PLAN.answers - old.ids.length, new Set([...old.ids, ...old.passed])) : [];
  return more.length || old !== saved.today ? { ...saved, today: { ...old, ids: [...old.ids, ...more] } } : saved;
}
export function tasksOf(deck: Deck, saved: Saved): Task[] {
  if (saved.today?.day !== deck.day) return [];
  const all = new Map(deck.topics.flatMap((t) => pyqsOf(t).map((pyq) => [pyq.i, { t, pyq }] as const)));
  return saved.today.ids.flatMap((i) => {
    const hit = all.get(i);
    const days = saved.written?.[i] ?? [];
    return hit ? [{ topic: hit.t, pyq: hit.pyq, again: days.some((d) => d < deck.day), done: days.includes(deck.day) }] : [];
  });
}
/** Ticks a question for today, or takes the tick back. */
export function tick(saved: Saved, i: number, day: string): Saved {
  const days = saved.written?.[i] ?? [];
  return { ...saved, written: { ...saved.written, [i]: days.includes(day) ? days.filter((d) => d !== day) : [...days, day] } };
}
/** Puts another question in its place, from the same paper when there is one. */
export function another(deck: Deck, saved: Saved, i: number): Saved {
  const now = saved.today;
  if (now?.day !== deck.day || !now.ids.includes(i)) return saved;
  const paper = deck.topics.find((t) => pyqsOf(t).some((p) => p.i === i))?.paper;
  const skip = new Set([...now.ids, ...now.passed]);
  const next = choose(deck, saved, 1, skip, paper)[0] ?? choose(deck, saved, 1, skip)[0];
  return next === undefined ? saved : { ...saved, today: { ...now, ids: now.ids.map((x) => (x === i ? next : x)), passed: [...now.passed, i] } };
}
/** Answers written per day. */
export function answersByDay(saved: Saved): Record<string, number> {
  const out: Record<string, number> = {};
  for (const days of Object.values(saved.written ?? {})) for (const d of days) out[d] = (out[d] ?? 0) + 1;
  return out;
}
