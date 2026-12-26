// The dashboard's window as RemNote runs it: real view, real plan, only RemNote itself is made up.
import { useEffect, useState, type ComponentType } from 'react';
import { render, unmountComponentAtNode } from 'react-dom';
import { act as step } from 'react-dom/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HIDE_KEY } from '../src/lib/dash';
import { SNAP_KEY } from '../src/lib/keeper';
import type { Snapshot } from '../src/lib/model';
import { rev, snap } from './base';

type Plugin = { storage: Record<string, (k: string, v?: unknown) => Promise<unknown>> };
const h = vi.hoisted(() => ({ Widget: undefined as unknown, plugin: undefined as unknown, readers: new Set<() => void>() }));
vi.mock('@remnote/plugin-sdk', async (original) => ({
  ...(await original<object>()),
  Queue: () => null,
  renderWidget: (w: unknown) => void (h.Widget = w),
  usePlugin: () => h.plugin,
  useAPIEventListener: () => undefined,
  useTrackerPlugin: (read: (p: unknown) => Promise<unknown>, deps: unknown[]) => {
    const [value, set] = useState<unknown>();
    useEffect(() => {
      let on = true;
      const go = () => void read(h.plugin).then((v) => on && set(v));
      go();
      h.readers.add(go);
      return () => {
        on = false;
        h.readers.delete(go);
      };
    }, deps);
    return value;
  },
}));

const DAY = '2027-01-11';
const SPEC = { 'GS -1/Modern History/Leaders': 25, 'GS-2/Polity/Federalism': 25, 'GS - 3/Agriculture/Subsidies': 25 };
const READ = { 'Leaders-0': { h: [rev('2027-01-08')] }, 'Federalism-0': { h: [rev('2027-01-08')] } };
let host: HTMLElement;
let session: Map<string, unknown>;
let synced: Map<string, unknown>;
const settle = () => step(async () => void (await new Promise((r) => setTimeout(r, 15))));
const store = (m: Map<string, unknown>) => async (k: string, v?: unknown) => {
  m.set(k, JSON.parse(JSON.stringify(v ?? null)));
  h.readers.forEach((go) => go());
};
beforeEach(async () => {
  session = new Map();
  synced = new Map();
  h.plugin = { storage: { getSession: async (k) => session.get(k), setSession: store(session), getSynced: async (k) => synced.get(k), setSynced: vi.fn(store(synced)) } } satisfies Plugin;
  host = document.body.appendChild(document.createElement('div'));
  await import('../src/widgets/dashboard');
});
const close = () => step(() => void unmountComponentAtNode(host));
afterEach(() => {
  close();
  host.remove();
});
const open = async () => {
  const Widget = h.Widget as ComponentType;
  step(() => void render(<Widget />, host));
  await settle();
};
const numbers = async (s: Snapshot) => {
  await step(async () => void (await (h.plugin as Plugin).storage.setSession(SNAP_KEY, s)));
  await settle();
};
const text = () => (host.textContent ?? '').replace(/\s+/g, ' ');
const click = async (name: string) => {
  const b = [...host.querySelectorAll('button')].find((x) => x.textContent?.trim() === name);
  if (!b) throw new Error(`no button ${name} in: ${text().slice(0, 200)}`);
  step(() => void b.dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await settle();
};
const chosen = () => [...host.querySelectorAll('.ten .qq')].map((x) => x.textContent);

it('opening it saves nothing over what other computers know', async () => {
  session.set(SNAP_KEY, snap(DAY, SPEC, READ));
  await open();
  expect(chosen()).toHaveLength(10);
  expect((h.plugin as Plugin).storage.setSynced).not.toHaveBeenCalled();
});

it("keeps today's questions while RemNote stays open, also when more is read", async () => {
  session.set(SNAP_KEY, snap(DAY, SPEC, READ));
  await open();
  const first = chosen();
  close();
  session.set(SNAP_KEY, snap(DAY, SPEC, { ...READ, 'Subsidies-0': { h: [rev(DAY)] } }));
  await open();
  expect(chosen()).toEqual(first);
});

it('a written answer is still ticked when it opens again', async () => {
  session.set(SNAP_KEY, snap(DAY, SPEC, READ));
  await open();
  step(() => host.querySelector<HTMLElement>('.ten button')!.click());
  await click('I wrote it');
  close();
  session.delete('today'); // RemNote was closed in between
  await open();
  expect(text()).toContain('1 of 10 written');
});

it('Escape closes it while the cards are still being counted', async () => {
  await open();
  expect(text()).toContain('Counting your cards');
  step(() => void window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
  await settle();
  expect(session.has(HIDE_KEY)).toBe(true);
});

it('after practice it waits for the new count and never offers the old cards again', async () => {
  const before = snap(DAY, SPEC, READ);
  session.set(SNAP_KEY, before);
  await open();
  await click('Start 50 cards');
  await click('Stop');
  expect(text()).toContain('Counting your cards');
  expect(host.querySelector('.go')).toBeNull();
  await numbers({ ...snap(DAY, SPEC, { ...READ, 'Leaders-1': { h: [rev(DAY)] } }), at: before.at + 1000 });
  expect(text()).toContain('1 of 50 cards today');
});
