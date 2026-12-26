/** The planner's facts for every folder that holds whole topics: a topic, a subject, or anything between and above. */
import { TIER_NAME, type Tier } from './config';
import { ago } from './days';
import type { Folder } from './choices';
import type { BaseIndex, Snapshot } from './model';
import { pyqsOf, tierOf, type Saved } from './plan';

export interface Facts extends Folder {
  pyqs: number;
  /** reviews per card seen */
  each: number;
  last: string;
  /** null: its topics have different priorities */
  tier: Tier | null;
  /** a priority was chosen here or inside, so there is something to reset */
  chosen: boolean;
  /** a whole paper: too much to move with one click */
  paper: boolean;
}

export function factsOf(index: BaseIndex, snap: Snapshot, saved: Saved): Map<string, Facts> {
  const facts = new Map<string, Facts & { seen: number; reviews: number }>();
  for (const t of snap.topics) {
    const tier = tierOf(t, saved);
    const visited = new Set<string>();
    for (let at = index.rems.get(t.id); at && !visited.has(at.id); at = at.parent ? index.rems.get(at.parent) : undefined) {
      visited.add(at.id);
      const f = facts.get(at.id);
      const pyqs = pyqsOf(t).length;
      if (!f) {
        const subject = at.id === t.subjectId && at.id !== t.id ? t.subjectId : undefined;
        facts.set(at.id, { topics: [t.id], subject, pyqs, seen: t.seen, reviews: t.reviews, each: 0, last: t.last, tier, chosen: false, paper: at.id === t.paperId && at.id !== t.subjectId });
        continue;
      }
      f.topics.push(t.id);
      if (at.id === t.subjectId) f.subject = t.subjectId;
      f.pyqs += pyqs;
      f.seen += t.seen;
      f.reviews += t.reviews;
      if (t.last > f.last) f.last = t.last;
      if (f.tier !== tier) f.tier = null;
    }
  }
  for (const f of facts.values()) {
    f.each = f.seen ? +(f.reviews / f.seen).toFixed(1) : 0;
    f.chosen = [f.subject, ...f.topics].some((id) => id && saved.tiers?.[id]);
  }
  return facts;
}

/** The columns of a folder row: past questions on the left of the bar, the rest on the right of the count. */
export const columns = (f: Facts, today: string): { pyqs: string; rest: string[] } => ({
  pyqs: f.pyqs ? `${f.pyqs} PYQ${f.pyqs === 1 ? '' : 's'}` : '',
  rest: [f.each ? `seen ${f.each}×` : '', ago(f.last, today), f.tier ? TIER_NAME[f.tier] : 'Mixed'],
});
