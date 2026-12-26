import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HIDE_KEY, PLACE_CSS, SHOW_KEY, SIDE_CSS, startDash } from '../src/lib/dash';

const fake = () => {
  const listeners = new Map<string, () => void>();
  const open = new Set<string>();
  let n = 0;
  const state = { url: '/w/kb/GS-2' };
  const window = {
    getURL: vi.fn(async () => state.url), isFloatingWidgetOpen: vi.fn(async (id: string) => open.has(id)),
    openFloatingWidget: vi.fn(async () => { const id = `f${++n}`; open.add(id); return id; }), closeFloatingWidget: vi.fn(async (id: string) => void open.delete(id)),
  };
  const plugin = { window, app: { registerCSS: vi.fn(async () => {}) }, event: { addListener: (e: string, k: string | undefined, f: () => void) => listeners.set(e + (k ?? ''), f), removeListener: (e: string, k: string | undefined) => listeners.delete(e + (k ?? '')) } };
  const emit = async (e: string) => { listeners.get(e)?.(); await vi.advanceTimersByTimeAsync(20); };
  return { plugin: plugin as unknown as RNPlugin, window, open, state, emit, listeners };
};
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the place of the dashboard', () => {
  it('opens once, and steps aside when another page is opened', async () => {
    const f = fake();
    const dash = await startDash(f.plugin);
    await dash.open();
    await dash.open();
    expect(f.window.openFloatingWidget).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    await f.emit(AppEvents.URLChange); // same page
    expect(f.open.size).toBe(1);
    f.state.url = '/w/kb/GS-3';
    await f.emit(AppEvents.URLChange);
    expect(f.open.size).toBe(0);
  });
  it('stays while RemNote is still starting, but never over a review', async () => {
    const f = fake();
    await (await startDash(f.plugin)).open();
    f.state.url = '/w/kb/notes~';
    await f.emit(AppEvents.URLChange);
    expect(f.open.size).toBe(1);
    f.state.url = '/flashcards/x';
    await f.emit(AppEvents.URLChange);
    expect(f.open.size).toBe(0);
  });
  it('the page underneath can be chosen again', async () => {
    const f = fake();
    await (await startDash(f.plugin)).open();
    await vi.advanceTimersByTimeAsync(5000);
    await f.emit(AppEvents.GlobalOpenRem);
    expect(f.open.size).toBe(0);
  });
  it('any window can open and close it, and it leaves nothing behind', async () => {
    const f = fake();
    const dash = await startDash(f.plugin);
    await f.emit(AppEvents.StorageSessionChange + SHOW_KEY);
    expect(f.open.size).toBe(1);
    await f.emit(AppEvents.StorageSessionChange + HIDE_KEY);
    expect(f.open.size).toBe(0);
    await dash.open();
    dash.stop();
    await vi.advanceTimersByTimeAsync(20);
    expect(f.open.size).toBe(0);
    expect(f.listeners.size).toBe(0);
  });
  it('has balanced styling', () => [PLACE_CSS, SIDE_CSS].forEach((css) => expect((css.match(/\{/g) ?? []).length).toBe((css.match(/\}/g) ?? []).length)));
  it('paints nothing outside the sidebar', () => SIDE_CSS.trim().split('\n').forEach((l) => expect(l).toMatch(/^[^{]*(#document-sidebar|\.document-sidebar__container)/)));
});
