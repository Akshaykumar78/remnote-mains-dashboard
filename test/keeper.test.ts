import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { GS_FOLDERS, LOOK_KBS, MAINS_FINAL } from '../src/lib/config';
import { ENDED_KEY, HEAD_KEY, openBase, SNAP_KEY, startKeeper, type Heads } from '../src/lib/keeper';
import type { RawCard, Snapshot } from '../src/lib/model';
import { at, base, type Spec } from './base';

const NOW = at('2027-01-11', 12);
const FED = 'GS-2/Polity/Federalism';
const RIGHTS = 'GS-2/Polity/Rights';

function fake(more: Spec = {}, url = `/w/${MAINS_FINAL}/home`) {
  const b = base({ [FED]: 3, [RIGHTS]: 2, ...more });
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
    event: { addListener: vi.fn((e: string, k: string | undefined, f: () => void) => listeners.set(e + (k ?? ''), f)), removeListener: vi.fn((e: string, k: string | undefined) => listeners.delete(e + (k ?? ''))) },
  };
  const emit = (e: string, a?: unknown) => listeners.get(e)?.(a);
  const review = (id: string) => {
    const c = b.cards.find((x) => x.remId === id) as RawCard;
    c.repetitionHistory = [...(c.repetitionHistory ?? []), { date: Date.now(), score: 1 }];
    c.nextRepetitionTime = Date.now() + 3 * 86_400_000;
    return c;
  };
  const answer = async (id: string) => {
    const c = review(id);
    emit('queue.complete-card', { cardId: c._id, score: 1 });
    await vi.advanceTimersByTimeAsync(1000);
  };
  return { plugin: plugin as unknown as RNPlugin, raw: plugin, session, synced, emit, answer, review, listeners };
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());

describe('which base is open', () => {
  it('only the two Mains bases count', async () => {
    expect(await openBase(fake().plugin)).toBe(MAINS_FINAL);
    expect(await openBase(fake({}, '/w/aaaaaaaaaaaaaaaaaaaaaaaa/x').plugin)).toBeNull();
    expect(await openBase(fake({}, '/home').plugin)).toBeNull();
  });

  // a flashcard page's address names no base: that is how RemNote starts after a reload in the middle of a review
  it('knows Mains Final by any of its GS folders when RemNote starts on a flashcard page', async () => {
    for (const id of GS_FOLDERS) {
      const f = fake({}, '/flashcards/all');
      f.raw.rem.findMany.mockImplementation(async (ids) => (ids.includes(id) ? [{ _id: id, parent: null, text: ['GS'] }] : []));
      expect(await openBase(f.plugin)).toBe(MAINS_FINAL);
    }
  });

  it('never asks RemNote for the open base, which it has no permission for', async () => {
    const f = fake({}, '/flashcards/all');
    expect(await openBase(f.plugin)).toBeNull();
    expect(f.raw.kb.getCurrentKnowledgeBaseData).not.toHaveBeenCalled();
  });
});

describe('the background part', () => {
  it('hands over the numbers, the look and the page buttons, and writes nothing to the notes', async () => {
    const f = fake();
    const stop = await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect((f.session.get(SNAP_KEY) as Snapshot).topics.map((t) => t.name)).toEqual(['Federalism', 'Rights']);
    expect(f.session.get(HEAD_KEY)).toEqual({}); // nothing of ours stands under the title of a page that is read
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', expect.stringContaining('#doc-title{'));
    stop();
    expect(f.listeners.size).toBe(0);
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', '');
  });

  it('leaves the older base without buttons, only with the look', async () => {
    const f = fake({}, `/w/${LOOK_KBS[0]}/home`);
    const stop = await startKeeper(f.plugin, LOOK_KBS[0]);
    await vi.advanceTimersByTimeAsync(500);
    expect(f.session.has(SNAP_KEY)).toBe(false);
    expect(f.session.get(HEAD_KEY)).toEqual({});
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', expect.stringContaining('#doc-title{'));
    stop();
  });

  it('turns the folder of a paper into its GS page', async () => {
    const f = fake();
    f.raw.window.getOpenPaneRemIds.mockResolvedValue(['GS-2']);
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect((f.session.get(HEAD_KEY) as Heads)['GS-2']).toMatchObject({ n: 5, seen: 0 });
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', expect.stringContaining('#hierarchy-editor{display:none}'));
  });

  it('does not read every card during a review, and counts again when practice ends', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect(f.raw.card.getAll).toHaveBeenCalledTimes(1);
    await f.answer('Federalism-0');
    await f.answer('Federalism-1');
    expect(f.raw.card.getAll).toHaveBeenCalledTimes(1);
    f.emit(AppEvents.StorageSessionChange + ENDED_KEY);
    await vi.advanceTimersByTimeAsync(1000);
    expect(f.raw.card.getAll).toHaveBeenCalledTimes(2);
    expect((f.session.get(SNAP_KEY) as Snapshot).topics[0].cards.filter((c) => c[3]).map((c) => c[0])).toEqual(['Federalism-0', 'Federalism-1']);
  });

  it('counts the last answer when the review is left at once', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    f.emit(AppEvents.QueueCompleteCard, { cardId: 'c-Rights-0' });
    setTimeout(() => f.review('Rights-0'), 600); // RemNote saves it a moment later
    f.emit(AppEvents.QueueExit);
    f.emit(AppEvents.URLChange);
    await vi.advanceTimersByTimeAsync(1500);
    expect((f.session.get(SNAP_KEY) as Snapshot).topics.flatMap((t) => t.cards).filter((c) => c[3]).map((c) => c[0])).toEqual(['Rights-0']);
  });

  it('waits for the last answer also when it only hears that practice has ended', async () => {
    const f = fake();
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    setTimeout(() => f.review('Rights-0'), 600);
    f.emit(AppEvents.StorageSessionChange + ENDED_KEY);
    await vi.advanceTimersByTimeAsync(1500);
    expect((f.session.get(SNAP_KEY) as Snapshot).topics.flatMap((t) => t.cards).filter((c) => c[3])).toHaveLength(1);
  });

  it('leaves the title and the notes of a page that is no paper', async () => {
    const f = fake({ 'My loose notes': 3, 'GS-2': 1 });
    f.raw.window.getOpenPaneRemIds.mockResolvedValue(['My loose notes']);
    await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(500);
    expect(f.session.get(HEAD_KEY)).toEqual({});
    expect(f.raw.app.registerCSS).toHaveBeenLastCalledWith('mains-folder-look', expect.not.stringContaining('#hierarchy-editor'));
  });

  it('counts by itself a few seconds later when the first count failed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const f = fake();
    f.raw.card.getAll.mockRejectedValueOnce(new Error('busy')).mockRejectedValueOnce(new Error('busy'));
    const stop = await startKeeper(f.plugin, MAINS_FINAL);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(f.session.has(SNAP_KEY)).toBe(true);
    expect(f.raw.card.getAll).toHaveBeenCalledTimes(3);
    stop();
    warn.mockRestore();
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
