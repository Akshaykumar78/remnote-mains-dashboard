/** What the buttons do to the saved choices. */
import type { Size, Tier } from './config';
import type { Snapshot } from './model';
import { openWeek, planToday, swap, type Pyq, type Saved } from './plan';

/** Today's plan, the start day and the week are filled in before anything else reads them. */
export function settle(snap: Snapshot, saved: Saved): Saved {
  const week = openWeek(snap, saved);
  const plan = planToday(snap, week);
  return plan === saved.plan && week === saved ? saved : { ...week, plan };
}
export const setSize = (snap: Snapshot, saved: Saved, size: Size): Saved => ({ ...saved, plan: planToday(snap, saved, size) });
export function setSwap(snap: Snapshot, saved: Saved, id: string): Saved {
  return saved.plan ? { ...saved, plan: swap(snap, saved, saved.plan, id) } : saved;
}
export function setTier(snap: Snapshot, saved: Saved, ids: { topic?: string; subject?: { id: string; topics: string[] } }, tier: Tier): Saved {
  const tiers = { ...saved.tiers };
  if (ids.subject) {
    for (const id of ids.subject.topics) delete tiers[id];
    tiers[ids.subject.id] = tier;
  }
  if (ids.topic) tiers[ids.topic] = tier;
  const next = { ...saved, tiers };
  return { ...next, plan: planToday(snap, next, undefined, true) };
}
export const setWritten = (snap: Snapshot, saved: Saved, pyq: Pyq): Saved => ({ ...saved, written: { ...saved.written, [pyq.i]: snap.day } });
export const setPassed = (saved: Saved, pyq: Pyq): Saved => ({ ...saved, passed: [...(saved.passed ?? []), pyq.i] });
