/**
 * What the knowledge base looks like to the planner: papers > subjects > topics > questions, with each question's
 * review record. Pure functions; nothing here talks to RemNote.
 */
import { PLAN, subjectOf } from './config';
import { dayOf, daysBetween, endOf } from './days';
import { filed } from './heads';
import { answer, gradeOf, type Mem } from './memory';
import { lineOf } from './syllabus';

export interface LookRem {
  id: string;
  parent: string | null;
  /** null when the title is not plain text (a link, a formula). */
  text: string | null;
  /** ids in the order they stand on the page */
  children?: string[];
}
export interface Review {
  date: number;
  score: number;
  responseTime?: number;
}
export interface RawCard {
  _id: string;
  remId: string;
  nextRepetitionTime?: number;
  repetitionHistory?: Review[];
}

const RESET = 3;
const REAL = new Set([0, 0.5, 1, 1.5]); // Forgot, Hard, Good, Easy
const GOOD = 1;

/** The reviews that count: since the last reset, practice included, skips and manual dates left out. */
export function realReviews(history: ReadonlyArray<Review> | undefined): Review[] {
  const sorted = [...(history ?? [])].sort((a, b) => a.date - b.date);
  const from = sorted.map((r) => r.score).lastIndexOf(RESET) + 1;
  return sorted.slice(from).filter((r) => REAL.has(r.score));
}

/** One question: every card on it pooled. */
export interface Question {
  /** times reviewed */
  n: number;
  /** different study days it was reviewed on */
  days: number;
  /** last study day, '' when never seen */
  last: string;
  /** when RemNote wants it next */
  next: number;
  strong: boolean;
  weak: boolean;
  /** the reviews that count, oldest first */
  reviews: Review[];
}

export function judge(reviews: Review[], next = 0): Question {
  const days = [...new Set(reviews.map((r) => dayOf(r.date)))];
  // strong: three good answers on three days, each at least two days after the one before
  let counted = 0;
  let previous = '';
  for (const r of reviews) {
    const day = dayOf(r.date);
    if (r.score > 0 && (!previous || daysBetween(previous, day) >= 2)) {
      counted += 1;
      previous = day;
    }
  }
  // weak: the last Forgot or Hard is not yet followed by Good answers on two different days
  const bad = reviews.map((r) => r.score < GOOD).lastIndexOf(true);
  const recovered = new Set(reviews.slice(bad + 1).map((r) => dayOf(r.date))).size;
  const weak = bad >= 0 && recovered < 2;
  return { n: reviews.length, days: days.length, last: days[days.length - 1] ?? '', next, strong: counted >= 3 && !weak, weak, reviews };
}

export interface Total {
  n: number;
  seen: number;
  strong: number;
  weak: number;
}
export interface BaseIndex {
  rems: Map<string, LookRem>;
  kids: Map<string, string[]>;
  questions: Map<string, Question>;
  /** card id -> question id */
  cards: Map<string, string>;
  /** study day -> reviews */
  calendar: Record<string, number>;
  /** median seconds a card takes, null until there are enough reviews */
  pace: number | null;
  total(id: string): Total;
}
const NONE: Total = { n: 0, seen: 0, strong: 0, weak: 0 };

export function buildIndex(list: Iterable<LookRem>, cards: Iterable<RawCard>): BaseIndex {
  const rems = new Map([...list].map((r) => [r.id, r]));
  const kids = new Map<string, string[]>();
  for (const r of rems.values()) {
    if (!r.parent) continue;
    const row = kids.get(r.parent);
    if (row) row.push(r.id);
    else kids.set(r.parent, [r.id]);
  }
  for (const [id, row] of kids) {
    const at = new Map(rems.get(id)?.children?.map((c, i) => [c, i]));
    if (at.size) row.sort((a, b) => (at.get(a) ?? 1e9) - (at.get(b) ?? 1e9));
  }

  const pooled = new Map<string, { reviews: Review[]; next: number }>();
  const byCard = new Map<string, string>();
  const calendar: Record<string, number> = {};
  const times: Array<[number, number]> = [];
  for (const c of cards) {
    if (!rems.has(c.remId)) continue; // left behind by a deleted rem
    byCard.set(c._id, c.remId);
    const reviews = realReviews(c.repetitionHistory);
    for (const r of reviews) {
      const day = dayOf(r.date);
      calendar[day] = (calendar[day] ?? 0) + 1;
      if (r.responseTime) times.push([r.date, Math.min(r.responseTime / 1000, 600)]);
    }
    const next = c.nextRepetitionTime ?? 0;
    const known = pooled.get(c.remId);
    pooled.set(c.remId, known ? { reviews: [...known.reviews, ...reviews], next: Math.min(known.next, next) } : { reviews, next });
  }
  const questions = new Map<string, Question>();
  for (const [id, p] of pooled) questions.set(id, judge(p.reviews.sort((a, b) => a.date - b.date), p.next));

  const totals = new Map<string, Total>();
  for (const [id, q] of questions) {
    const visited = new Set<string>();
    for (let at = rems.get(id); at && !visited.has(at.id); at = at.parent ? rems.get(at.parent) : undefined) {
      visited.add(at.id);
      const t = totals.get(at.id) ?? { ...NONE };
      t.n += 1;
      t.seen += q.n > 0 ? 1 : 0;
      t.strong += q.strong ? 1 : 0;
      t.weak += q.weak ? 1 : 0;
      totals.set(at.id, t);
    }
  }
  const recent = times.sort((a, b) => b[0] - a[0]).slice(0, 200).map((t) => t[1]).sort((a, b) => a - b);
  const pace = recent.length >= PLAN.timedReviews ? recent[Math.floor(recent.length / 2)] : null;
  return { rems, kids, questions, cards: byCard, calendar, pace, total: (id) => totals.get(id) ?? NONE };
}

export const CLUSTER_ENDING = /(?: · Geography)? \(Mains clusters\)\s*$/;
export const YEARS = /(\((?:19|20)\d{2}(?:(?: · | to )(?:19|20)\d{2})*\))/;

/** A heading as it reads in the dashboard: no number in front, no years, no "(Mains clusters)". */
export function tidy(text: string | null | undefined): string {
  return (text ?? '')
    .replace(CLUSTER_ENDING, '')
    .replace(new RegExp(YEARS.source, 'g'), '')
    .replace(/^\s*\d{1,2}[.)]?\s+(?=\p{L})/u, '')
    .replace(/: concepts\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}
export function yearsIn(text: string | null | undefined): number[] {
  const years = new Set<number>();
  for (const [group] of (text ?? '').matchAll(new RegExp(YEARS.source, 'g'))) {
    for (const [, a, b] of group.matchAll(/(\d{4})(?: to (\d{4}))?/g)) for (let y = +a; y <= +(b ?? a); y++) years.add(y);
  }
  return [...years].sort();
}

/** One question, packed: id, its cards, wanted by RemNote today, memory now, and memory this morning when that differs. */
export type Entry = [string, string[], 0 | 1, Mem | null, (Mem | null)?];

/** One topic, small enough to send between the plugin's windows. */
export interface Topic {
  id: string;
  name: string;
  subject: string;
  paper: string;
  /** the paper's folder */
  paperId: string;
  /** its subject's folder */
  folder: string;
  /** the syllabus line it falls under */
  line: string;
  /** the folder it lies in, directly below its subject; the topic itself when there is none between */
  group: { id: string; name: string };
  /** the headings between it and its subject, nearest first: a topic that grows is split into its headings, which are known by the name above them */
  above: Array<{ id: string; name: string }>;
  /** only the cards that lie directly in a folder, beside its topics; its id is the folder's */
  loose?: true;
  /** years named in its heading and its questions */
  years: number[];
  /** its questions in reading order */
  cards: Entry[];
}

const round = (m: Mem | null): Mem | null => m && { ...m, S: +m.S.toFixed(2), D: +m.D.toFixed(2) };
const memoryOf = (reviews: Review[], before?: string): Mem | null =>
  round(reviews.reduce<Mem | null>((m, r) => (before && dayOf(r.date) >= before ? m : answer(m, gradeOf(r.score), dayOf(r.date))), null));

const paperOf = (name: string): string => {
  const gs = /GS\s*-?\s*([1-4])/i.exec(name)?.[1];
  return gs ? `GS ${gs}` : /ethics/i.test(name) ? 'GS 4' : 'Other';
};

/** Questions below a heading in reading order; `onlyDirect` leaves out what lies in folders of its own. */
export function questionsUnder({ kids, questions }: BaseIndex, id: string, onlyDirect = false): string[] {
  const found: string[] = [];
  const visited = new Set<string>();
  const walk = (at: string, top: boolean) => {
    for (const kid of kids.get(at) ?? []) {
      if (visited.has(kid)) continue;
      visited.add(kid);
      const question = questions.has(kid);
      if (question) found.push(kid);
      if (question || !(onlyDirect && top)) walk(kid, false);
    }
  };
  walk(id, true);
  return found;
}

/** Splits the base into the topics the planner deals in. */
export function topicsOf(index: BaseIndex, today: string): Topic[] {
  const { rems, kids, questions, total } = index;
  const isGroup = (id: string) => !questions.has(id) && total(id).n > 0;
  const groupsIn = (id: string) => (kids.get(id) ?? []).filter(isGroup);
  const due = endOf(today);
  const out: Topic[] = [];
  const moved: Topic[] = []; // shown under another subject, after that subject's own topics
  const cardsOf = new Map<string, string[]>();
  for (const [card, q] of index.cards) cardsOf.set(q, [...(cardsOf.get(q) ?? []), card]);

  const under = (id: string, onlyDirect: boolean) => questionsUnder(index, id, onlyDirect);
  let paperId = '';
  const nameOf = (id: string) => tidy(rems.get(id)?.text) || 'Untitled';
  /** from the heading right above it up to the one below its subject */
  const aboveOf = (id: string, subjectId: string) => {
    const chain: string[] = [];
    for (let at: string | null | undefined = id; at && at !== subjectId && !chain.includes(at); at = rems.get(at)?.parent) chain.push(at);
    return chain.slice(1);
  };
  const groupOf = (id: string, subjectId: string) => {
    const chain = id === subjectId ? [] : [...aboveOf(id, subjectId).reverse(), id];
    // a folder that holds everything says nothing
    let above = subjectId;
    while (chain.length > 1 && groupsIn(above).length === 1) above = chain.shift() as string;
    const at = chain[0] ?? id;
    return { id: at, name: nameOf(at) };
  };
  const add = (id: string, subjectId: string, subject: string, paper: string, onlyDirect: boolean) => {
    const ids = under(id, onlyDirect);
    if (!ids.length) return;
    const name = nameOf(id);
    const above = aboveOf(id, subjectId);
    const line = lineOf({ name, subject }, ...above.map((x) => rems.get(x)?.text ?? ''));
    const t: Topic = { id, name, subject: filed(subject, name, ...above.map(nameOf)), paper, paperId, folder: subjectId, line, group: groupOf(id, subjectId), above: above.map((x) => ({ id: x, name: nameOf(x) })), years: [], cards: [] };
    if (onlyDirect) t.loose = true;
    const years = new Set(yearsIn(rems.get(id)?.text));
    for (const qid of ids) {
      yearsIn(rems.get(qid)?.text).forEach((y) => years.add(y));
      const q = questions.get(qid) as Question;
      const wanted = q.n > 0 && q.next <= due && q.last !== today ? 1 : 0;
      const entry: Entry = [qid, cardsOf.get(qid) ?? [], wanted, memoryOf(q.reviews)];
      if (q.last === today) entry.push(memoryOf(q.reviews, today));
      t.cards.push(entry);
    }
    t.years = [...years].sort();
    (t.subject === subject ? out : moved).push(t);
  };
  const split = (id: string, subjectId: string, subject: string, paper: string, isSubject: boolean, seen: Set<string>) => {
    if (seen.has(id)) return;
    seen.add(id);
    const groups = groupsIn(id);
    const inGroups = groups.reduce((n, g) => n + total(g).n, 0);
    const wrapper = groups.length > 0 && inGroups === total(id).n && groups.length === 1;
    if (!groups.length || !(isSubject || wrapper || total(id).n > PLAN.topicMax)) return add(id, subjectId, subject, paper, false);
    groups.forEach((g) => split(g, subjectId, subject, paper, false, seen));
    if (inGroups < total(id).n) add(id, subjectId, subject, paper, true); // questions lying beside the folders
  };

  const seen = new Set<string>();
  for (const root of rems.values()) {
    if ((root.parent && rems.has(root.parent)) || !isGroup(root.id)) continue;
    const name = tidy(root.text);
    const paper = paperOf(root.text ?? '');
    paperId = root.id;
    const single = !/GS\s*-?\s*[1-4]/i.test(root.text ?? '') && subjectOf(name); // Ethics is a paper and a subject at once
    if (single) split(root.id, root.id, single.name, single.paper, true, seen);
    else {
      const subjects = groupsIn(root.id);
      for (const s of subjects) split(s, s, tidy(rems.get(s)?.text) || 'Untitled', paper, true, seen);
      if (subjects.reduce((n, s) => n + total(s).n, 0) < total(root.id).n) add(root.id, root.id, name || paper, paper, true);
    }
  }
  return [...out, ...moved];
}

/** Everything the dashboard needs, small enough for RemNote's session storage. */
export interface Snapshot {
  day: string;
  at: number;
  topics: Topic[];
  calendar: Record<string, number>;
  pace: number | null;
}
export function snapshotOf(index: BaseIndex, now: number): Snapshot {
  const day = dayOf(now);
  return { day, at: now, topics: topicsOf(index, day), calendar: index.calendar, pace: index.pace };
}
