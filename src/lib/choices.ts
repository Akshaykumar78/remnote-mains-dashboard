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
/** A subject keeps one choice for everything in it, also for topics added later; any other folder sets its topics.
 * Without a tier, whatever was chosen here is forgotten and the default order is back. */
export interface Folder {
  topics: string[];
  subject?: string;
}
export function setTier(snap: Snapshot, saved: Saved, folder: Folder, tier?: Tier): Saved {
  const tiers = { ...saved.tiers };
  for (const id of folder.topics) {
    if (tier && !folder.subject) tiers[id] = tier;
    else delete tiers[id];
  }
  if (folder.subject) {
    if (tier) tiers[folder.subject] = tier;
    else delete tiers[folder.subject];
  }
  const next = { ...saved, tiers };
  return { ...next, plan: planToday(snap, next, undefined, true) };
}
export const setWritten = (snap: Snapshot, saved: Saved, pyq: Pyq): Saved => ({ ...saved, written: { ...saved.written, [pyq.i]: snap.day } });
export const setPassed = (saved: Saved, pyq: Pyq): Saved => ({ ...saved, passed: [...(saved.passed ?? []), pyq.i] });
