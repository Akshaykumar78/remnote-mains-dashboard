import { describe, expect, it } from 'vitest';
import { loadSaved, savePlan, saveTick, type Store } from '../src/lib/saved';

/** RemNote's synced storage on one computer; two computers are joined key by key, the later write wins. */
const computer = () => {
  const kept = new Map<string, unknown>();
  const store: Store = { getSynced: async <T,>(k: string) => kept.get(k) as T | undefined, setSynced: async (k, v) => void kept.set(k, v) };
  return { kept, store };
};
const joined = (first: ReturnType<typeof computer>, later: ReturnType<typeof computer>) => {
  const both = computer();
  for (const [k, v] of [...first.kept, ...later.kept]) both.kept.set(k, v);
  return both.store;
};

describe('the record of written answers', () => {
  it('survives a tick on a computer that has not synced yet', async () => {
    const mac = computer();
    await saveTick(mac.store, 7, '2027-01-05');
    await saveTick(mac.store, 8, '2027-01-09');
    const pc = computer(); // nothing has arrived here
    await saveTick(pc.store, 9, '2027-01-11');
    await savePlan(pc.store, { today: { day: '2027-01-11', ids: [9], passed: [] } });
    expect((await loadSaved(joined(mac, pc), '2027-01-11')).written).toEqual({ 7: ['2027-01-05'], 8: ['2027-01-09'], 9: ['2027-01-11'] });
  });
  it('keeps the other ticks of the same day, and takes one back', async () => {
    const { store } = computer();
    await saveTick(store, 7, '2027-01-11');
    await saveTick(store, 8, '2027-01-11');
    await saveTick(store, 7, '2027-01-11');
    expect((await loadSaved(store, '2027-01-11')).written).toEqual({ 8: ['2027-01-11'] });
  });
  it('keeps both when two are ticked in one go', async () => {
    const { store } = computer();
    await Promise.all([saveTick(store, 7, '2027-01-11'), saveTick(store, 8, '2027-01-11')]);
    expect(Object.keys((await loadSaved(store, '2027-01-11')).written!)).toEqual(['7', '8']);
  });
  it('brings back the length of the day and its questions', async () => {
    const { store } = computer();
    const plan = { size: { day: '2027-01-11', name: 'Show up' as const }, today: { day: '2027-01-11', ids: [1], passed: [2] } };
    await savePlan(store, { ...plan, written: { 5: ['2027-01-02'] } });
    expect(await loadSaved(store, '2027-01-11')).toEqual({ ...plan, written: {} });
    expect(await loadSaved(computer().store, '2026-12-26')).toEqual({ written: {} });
  });
});
