import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RNPlugin } from '@remnote/plugin-sdk';
import { LOOK_KBS, MAINS_FINAL } from '../src/lib/config';
import { settle } from '../src/lib/choices';
import { DASHBOARD, HEAD_KEY, openBase, RUN_KEY, SAVED_KEY, SNAP_KEY, startKeeper, type Heads } from '../src/lib/keeper';
import type { RawCard, Snapshot } from '../src/lib/model';
import type { Saved } from '../src/lib/plan';
import { at, base } from './base';

const NOW = at('2027-01-11', 12);
const FED = 'GS-2/Polity/Federalism';
const RIGHTS = 'GS-2/Polity/Rights';

function fake(url = `/w/${MAINS_FINAL}/home`) {
  const b = base({ [FED]: 3, [RIGHTS]: 2 });
  const session = new Map<string, unknown>();
  const synced = new Map<string, unknown>();
  const listeners = new Map<string, (a?: unknown) => void>();
  const pages = ['GS-2/Polity'];
  const plugin = {
    window: { getURL: vi.fn(async () => url), getOpenPaneRemIds: vi.fn(async () => pages), setURL: vi.fn(async () => {}), openWidgetInPane: vi.fn(async () => []) },
    kb: { getCurrentKnowledgeBaseData: vi.fn(async () => ({ _id: 'other', name: '' })) },
    card: { getAll: vi.fn(async () => b.cards) },
    rem: { findMany: vi.fn(async (ids: string[]) => b.rems.filter((r) => ids.includes(r.id)).map((r) => ({ _id: r.id, parent: r.parent, text: [r.text] }))) },
    app: { registerCSS: vi.fn(async () => {}), toast: vi.fn(async () => {}) },
    storage: {
      setSession: vi.fn(async (k: string, v: unknown) => void session.set(k, v)), getSession: vi.fn(async (k: string) => session.get(k)),
      getSynced: vi.fn(async (k: string) => synced.get(k)), setSynced: vi.fn(async (k: string, v: unknown) => void synced.set(k, v)),
    },
    event: { addListener: vi.fn((e: string, _k: unknown, f: () => void) => listeners.set(e, f)), removeListener: vi.fn((e: string) => listeners.delete(e)) },
  };
  const emit = (e: string, a?: unknown) => listeners.get(e)?.(a);
  const answer = async (id: string) => {
    const c = b.cards.find((x) => x.remId === id) as RawCard;
    c.repetitionHistory = [...(c.repetitionHistory ?? []), { date: Date.now(), score: 1 }];
    c.nextRepetitionTime = Date.now() + 3 * 86_400_000;
    emit('queue.complete-card', { cardId: c._id, score: 1 });
    await vi.advanceTimersByTimeAsync(1000);
  };
  return { plugin: plugin as unknown as RNPlugin, raw: plugin, session, synced, emit, answer, listeners };
}
/** the dashboard's part: today's plan is saved and the run begins */
const begin = (f: ReturnType<typeof fake>) => {
  const snap = f.session.get(SNAP_KEY) as Snapshot;
  f.synced.set(SAVED_KEY, settle(snap, {}));
  f.session.set(RUN_KEY, true);
  return (f.synced.get(SAVED_KEY) as Saved).plan;
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe('which base is open', () => {
  it('only the two Mains bases count', async () => {
    expect(await openBase(fake().plugin)).toBe(MAINS_FINAL);
    expect(await openBase(fake('/w/aaaaaaaaaaaaaaaaaaaaaaaa/x').plugin)).toBeNull();
    expect(await openBase(fake('/home').plugin)).toBeNull();
  });
});

describe('the background part', () => {
  it('hands over the numbers, the look and the page buttons, and writes nothing to the notes', async () => {
    const f = fake();
    const stop = await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect((f.session.get(SNAP_KEY) as Snapshot).topics.map((t) => t.name)).toEqual(['Federalism', 'Rights']);
    expect((f.session.get(HEAD_KEY) as Heads)['GS-2/Polity']).toMatchObject({ n: 5, seen: 0, due: true });
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', expect.stringContaining('0 of 5 seen'));
    stop();
    expect(f.listeners.size).toBe(0);
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', '');
  });

  it('says on every page whether there is a dashboard to go back to', async () => {
    for (const [kb, planner] of [[MAINS_FINAL, true], [LOOK_KBS[0], false]] as const) {
      const f = fake(`/w/${kb}/home`);
      const stop = await startKeeper(f.plugin, kb);
      await vi.advanceTimersByTimeAsync(500);
      expect((f.session.get(HEAD_KEY) as Heads)['GS-2/Polity'].planner).toBe(planner);
      stop();
    }
  });

  it('moves on to the next topic when a share is done, then back to the dashboard', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect(begin(f)?.blocks.map((b) => b.id)).toEqual([FED, RIGHTS]);
    f.emit('queue.enter', { subQueueId: FED });
    await vi.advanceTimersByTimeAsync(10);
    await f.answer('Federalism-0');
    await f.answer('Federalism-1');
    expect(f.raw.window.setURL).not.toHaveBeenCalled();
    await f.answer('Federalism-2');
    expect(f.raw.window.setURL).toHaveBeenCalledWith(`/flashcards/${RIGHTS}`);
    expect(f.raw.app.toast).toHaveBeenLastCalledWith('Federalism done. Next: Rights, 2 of 2 cards.');
    f.emit('queue.enter', { subQueueId: RIGHTS });
    await vi.advanceTimersByTimeAsync(10);
    await f.answer('Rights-0');
    await f.answer('Rights-1');
    expect(f.raw.window.openWidgetInPane).toHaveBeenCalledWith(DASHBOARD);
    expect(f.session.get(RUN_KEY)).toBe(false);
  });

  it('counts a repeated card once', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    begin(f);
    f.emit('queue.enter', { subQueueId: FED });
    await vi.advanceTimersByTimeAsync(10);
    for (let i = 0; i < 4; i++) await f.answer('Federalism-0');
    expect(f.raw.window.setURL).not.toHaveBeenCalled();
  });

  it('leaves you alone after you exit, or when you open a review yourself', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    begin(f);
    f.emit('queue.enter', { subQueueId: FED });
    await vi.advanceTimersByTimeAsync(10);
    f.emit('queue.exit', {});
    await vi.advanceTimersByTimeAsync(500);
    expect(f.session.get(RUN_KEY)).toBe(false);
    f.emit('queue.enter', { subQueueId: FED });
    await vi.advanceTimersByTimeAsync(10);
    for (const i of [0, 1, 2]) await f.answer(`Federalism-${i}`);
    expect(f.raw.window.setURL).not.toHaveBeenCalled();
  });

  it('starts a new day while RemNote stays open', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    vi.setSystemTime(at('2027-01-12', 8));
    await vi.advanceTimersByTimeAsync(6 * 60_000);
    expect((f.session.get(SNAP_KEY) as Snapshot).day).toBe('2027-01-12');
  });

  it('keeps going when RemNote answers with an error once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = fake();
    f.raw.card.getAll.mockRejectedValueOnce(new Error('busy'));
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect(f.session.has(SNAP_KEY)).toBe(false);
    f.emit('global.url-change');
    await vi.advanceTimersByTimeAsync(500);
    expect(f.session.has(SNAP_KEY)).toBe(true);
    warn.mockRestore();
  });
});
