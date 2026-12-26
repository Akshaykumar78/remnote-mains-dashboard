// A small made-up base, shaped like the real one.
import { buildIndex, snapshotOf, type LookRem, type RawCard, type Review, type Snapshot } from '../src/lib/model';

export const at = (day: string, hour = 18) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour).getTime();
};
export const rem = (id: string, parent: string | null, text: string | null): LookRem => ({ id, parent, text });
export const rev = (day: string, score = 1): Review => ({ date: at(day), score });

export interface Spec {
  /** 'GS-2/Polity/Federalism': number of questions */
  [path: string]: number;
}
/** Questions are called <topic>-0, <topic>-1 … */
export function base(spec: Spec, histories: Record<string, { h: Review[]; next?: string }> = {}): { rems: LookRem[]; cards: RawCard[] } {
  const rems = new Map<string, LookRem>();
  const cards: RawCard[] = [];
  for (const [path, n] of Object.entries(spec)) {
    const parts = path.split('/');
    parts.forEach((name, i) => {
      const id = parts.slice(0, i + 1).join('/');
      if (!rems.has(id)) rems.set(id, rem(id, i ? parts.slice(0, i).join('/') : null, name));
    });
    for (let i = 0; i < n; i++) {
      const id = `${parts[parts.length - 1]}-${i}`;
      rems.set(id, rem(id, path, `Question ${i}`));
      const h = histories[id];
      cards.push({ _id: `c-${id}`, remId: id, nextRepetitionTime: h?.next ? at(h.next) : 0, repetitionHistory: h?.h ?? [] });
    }
  }
  return { rems: [...rems.values()], cards };
}
export const snap = (day: string, spec: Spec, histories: Record<string, { h: Review[]; next?: string }> = {}): Snapshot => {
  const b = base(spec, histories);
  return snapshotOf(buildIndex(b.rems, b.cards), at(day));
};
export const topic = (s: Snapshot, name: string) => {
  const t = s.topics.find((x) => x.name === name);
  if (!t) throw new Error(`no topic ${name}`);
  return t;
};
