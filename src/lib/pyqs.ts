/** Past questions, and how much they say a topic is worth. */
import pyqs from '../data/pyqs.json';
import { subjectOf, type Tier } from './config';
import type { Topic } from './model';

export interface Pyq {
  /** number, year, marks, topic id, "subject / topic", question */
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
type Named = Pick<Topic, 'id' | 'subject' | 'name' | 'above'>;
/** Past questions on a topic, newest first. A rebuilt topic is still found by its name, one split into its headings by the name above it. */
export function pyqsOf(t: Named): Pyq[] {
  for (const x of [t, ...t.above]) {
    const hit = byId.get(x.id) ?? byName.get(`${t.subject} / ${x.name}`);
    if (hit) return hit;
  }
  return [];
}
export const marksOf = (t: Named): number => pyqsOf(t).reduce((n, p) => n + p.m, 0);
export const yearsAsked = (t: Topic): number => new Set([...t.years, ...pyqsOf(t).map((p) => p.y)]).size;

const RANK: Record<Tier, number> = { must: 0, should: 1, light: 2 };
const rank = (t: Topic): number => {
  const tier = subjectOf(t.subject)?.tier;
  return RANK[tier && tier !== 'asked' ? tier : tier === 'asked' && yearsAsked(t) >= 2 ? 'should' : 'light'];
};
/** The order topics are read in: Must first, then by marks, then by how many years they were asked. */
export function inOrder(topics: Topic[]): Topic[] {
  return topics
    .map((t) => ({ t, r: rank(t), m: marksOf(t), a: yearsAsked(t) }))
    .sort((a, b) => a.r - b.r || b.m - a.m || b.a - a.a || a.t.name.localeCompare(b.t.name))
    .map((x) => x.t);
}
