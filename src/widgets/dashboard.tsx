/** The dashboard's window: joins the view to RemNote's storage and navigation. */
import { renderWidget, usePlugin, useTrackerPlugin } from '@remnote/plugin-sdk';
import { useEffect, useRef, useState } from 'react';
import { setPassed, setSize, setSwap, setTier, settle, setWritten } from '../lib/choices';
import { RUN_KEY, SAVED_KEY, SNAP_KEY } from '../lib/keeper';
import type { Snapshot } from '../lib/model';
import { reviewUrl, type Saved } from '../lib/plan';
import { Dashboard, type Actions } from '../view/Dashboard';
import { STYLE } from '../view/style';

function DashboardWidget() {
  const plugin = usePlugin();
  const snap = useTrackerPlugin(async (p) => (await p.storage.getSession<Snapshot>(SNAP_KEY)) ?? null, []);
  // undefined while loading, so an empty plan can never be saved over a real one
  const stored = useTrackerPlugin(async (p) => (await p.storage.getSynced<Saved>(SAVED_KEY)) ?? {}, []);
  const [saved, setSaved] = useState<Saved>();
  const latest = useRef<Saved>();

  const save = (next: Saved) => {
    if (next === latest.current) return;
    latest.current = next;
    setSaved(next);
    void plugin.storage.setSynced(SAVED_KEY, next);
  };
  useEffect(() => {
    if (!stored || !snap) return;
    latest.current = stored;
    setSaved(stored);
    save(settle(snap, stored));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored, snap]);

  if (!snap || !saved?.plan || saved.plan.day !== snap.day) {
    return (
      <div className="md md-page">
        <style>{STYLE}</style>
        <main>
          <h1>Mains</h1>
          <p className="wait">Counting your cards…</p>
        </main>
      </div>
    );
  }
  const now = () => latest.current ?? saved;
  const topic = (id: string) => snap.topics.find((t) => t.id === id);
  const go = async (id: string, run: boolean) => {
    const t = topic(id);
    if (!t) return;
    await plugin.storage.setSession(RUN_KEY, run);
    await plugin.window.setURL(reviewUrl(t));
  };
  const act: Actions = {
    start: (id) => void go(id, true),
    review: (t) => void go(t.id, false),
    open: async (id) => {
      const rem = await plugin.rem.findOne(id);
      if (rem) await plugin.window.openRem(rem);
    },
    size: (size) => save(setSize(snap, now(), size)),
    swap: (id) => save(setSwap(snap, now(), id)),
    tier: (ids, tier) => save(setTier(snap, now(), ids, tier)),
    wrote: (pyq) => save(setWritten(snap, now(), pyq)),
    pass: (pyq) => save(setPassed(now(), pyq)),
  };
  return <Dashboard snap={snap} saved={saved} plan={saved.plan} act={act} />;
}

renderWidget(DashboardWidget);
