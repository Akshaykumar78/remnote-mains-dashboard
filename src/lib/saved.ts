/**
 * What is remembered between days, in RemNote's synced storage. Written answers have a key for each day: two computers that have not synced yet can
 * then never overwrite each other's earlier days.
 */
import { PLAN } from './config';
import type { Saved } from './day';
import { addDays, daysBetween } from './days';

export interface Store {
  getSynced: <T>(key: string) => Promise<T | undefined>;
  setSynced: (key: string, value: unknown) => Promise<void>;
}
/** the length of the day and the questions chosen for it */
const PLAN_KEY = 'mains-day';
/** + day: the past questions written on it */
const WRITTEN_KEY = 'mains-written-';

export async function loadSaved(store: Store, day: string): Promise<Saved> {
  const days = Array.from({ length: Math.max(0, daysBetween(PLAN.writeFrom, day) + 1) }, (_, i) => addDays(PLAN.writeFrom, i));
  const [plan, ...lists] = await Promise.all([store.getSynced<Saved>(PLAN_KEY), ...days.map((d) => store.getSynced<number[]>(WRITTEN_KEY + d))]);
  const written: Record<string, string[]> = {};
  (lists as Array<number[] | undefined>).forEach((ids, k) => ids?.forEach((i) => (written[i] = [...(written[i] ?? []), days[k]])));
  return { ...plan, written };
}
export async function savePlan(store: Store, { size, today }: Saved): Promise<void> {
  await store.setSynced(PLAN_KEY, { size, today });
}
let last: Promise<void> = Promise.resolve();
/** Ticks a question for the day, or takes the tick back. One after the other, so two quick ticks both stay. */
export function saveTick(store: Store, i: number, day: string): Promise<void> {
  const next = last.then(async () => {
    const ids = (await store.getSynced<number[]>(WRITTEN_KEY + day)) ?? [];
    await store.setSynced(WRITTEN_KEY + day, ids.includes(i) ? ids.filter((x) => x !== i) : [...ids, i]);
  });
  last = next.catch(() => undefined);
  return next;
}
