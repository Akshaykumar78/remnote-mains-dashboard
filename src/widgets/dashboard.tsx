/** The dashboard's window: joins the view to RemNote's review, storage and pages. */
import { AppEvents, Queue, renderWidget, useAPIEventListener, usePlugin, useTrackerPlugin } from '@remnote/plugin-sdk';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SETTLE_MS } from '../lib/config';
import { another, deckOf, settle, tick, type Deck, type Saved } from '../lib/day';
import { HIDE_KEY } from '../lib/dash';
import { ENDED_KEY, SNAP_KEY } from '../lib/keeper';
import type { Snapshot } from '../lib/model';
import { loadSaved, savePlan, saveTick } from '../lib/saved';
import { useKeys } from '../view/bits';
import { Dashboard, type Actions } from '../view/Dashboard';
import { STYLE } from '../view/style';

interface Run {
  name: string;
  /** question ids */
  ids: string[];
}
/** Session storage: today's past questions, so they stay the same until RemNote closes even when none is written. */
const TODAY_KEY = 'today';

/** Shown until the cards are counted. */
function Counting({ close }: { close: () => void }) {
  useKeys((k) => (k === 'Escape' ? (close(), true) : false));
  return (
    <main className="home">
      <h1>Mains</h1>
      <p className="wait">Counting your cards…</p>
    </main>
  );
}

/** The chosen cards in RemNote's own review, with one line above them. */
function Practice({ deck, run, stop }: { deck: Deck; run: Run; stop: () => void }) {
  const plugin = usePlugin();
  // fixed for the whole round: new numbers arriving meanwhile must not start the review again
  const { cards, owner } = useMemo(() => {
    const pairs = run.ids.flatMap((q) => (deck.cards.get(q) ?? []).map((c) => [c, q] as const));
    return { cards: pairs.map(([c]) => c), owner: new Map(pairs) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);
  const morning = useRef(deck.morning);
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const [at, setAt] = useState<string>(cards[0]);
  const [height, setHeight] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const end = useRef<ReturnType<typeof setTimeout>>();

  useLayoutEffect(() => {
    const fit = () => setHeight(box.current?.clientHeight ?? 0);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  useEffect(() => () => clearTimeout(end.current), []);
  useAPIEventListener(AppEvents.QueueLoadCard, undefined, (e: { cardId?: string }) => {
    if (e?.cardId && owner.has(e.cardId)) setAt(e.cardId);
  });
  useAPIEventListener(AppEvents.QueueCompleteCard, undefined, (e: { cardId?: string }) => {
    if (!e?.cardId || !owner.has(e.cardId)) return;
    const next = new Set(done).add(e.cardId);
    setDone(next);
    if (next.size < cards.length) return;
    // forgotten cards may come round again: home only when RemNote has nothing left to show
    clearTimeout(end.current);
    end.current = setTimeout(async () => {
      if (!(await plugin.queue.getNumRemainingCards().catch(() => 0))) stop();
    }, SETTLE_MS);
  });
  useKeys((k) => (k === 'Escape' ? (stop(), true) : false));

  const q = owner.get(at);
  const topic = q ? deck.topicOf.get(q) : undefined;
  const planned = run.name === 'Today' || run.name === 'Carry on';
  return (
    <>
      <div className="line">
        <i style={{ width: `${(done.size / Math.max(1, cards.length)) * 100}%` }} />
      </div>
      <div className="ptop">
        <b>{planned && q ? (morning.current.has(q) ? 'Revise' : 'New') : run.name}</b>
        <span className="on">{topic ? `${topic.name}, ${topic.paper}` : ''}</span>
        <span className="ct">
          {done.size} of {cards.length} done
        </span>
        <button className="alt" onClick={stop}>
          {done.size === cards.length ? 'Finish' : 'Stop'}
        </button>
      </div>
      <div className="queue" ref={box}>
        {height > 0 && <Queue cardIds={cards} width="100%" height={height} />}
      </div>
    </>
  );
}

function DashboardWidget() {
  const plugin = usePlugin();
  const snap = useTrackerPlugin(async (p) => (await p.storage.getSession<Snapshot>(SNAP_KEY)) ?? null, []);
  const deck = useMemo(() => (snap ? deckOf(snap) : undefined), [snap]);
  const day = deck?.day;
  // both undefined while loading
  const stored = useTrackerPlugin(async (p) => (day ? loadSaved(p.storage, day) : undefined), [day]);
  const held = useTrackerPlugin(async (p) => (await p.storage.getSession<Saved['today']>(TODAY_KEY)) ?? null, []);
  const [saved, setSaved] = useState<Saved>();
  const [run, setRun] = useState<Run>();
  /** the count that was on show when practice ended; the next one brings the answers just given */
  const [old, setOld] = useState<number>();
  const latest = useRef<Saved>({});

  const show = (next: Saved) => {
    latest.current = next;
    setSaved(next);
  };
  // Only shown, never saved from here: on a computer that has not synced yet, saving would overwrite what the others know.
  useEffect(() => {
    if (!stored || !deck || held === undefined) return;
    const next = settle(deck, stored.today?.day !== deck.day && held?.day === deck.day ? { ...stored, today: held } : stored);
    show(next);
    if (next.today && JSON.stringify(next.today) !== JSON.stringify(held)) void plugin.storage.setSession(TODAY_KEY, next.today);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stored, deck, held]);
  const save = (next: Saved) => {
    if (next === latest.current) return;
    show(next);
    void savePlan(plugin.storage, next);
  };
  const hide = () => void plugin.storage.setSession(HIDE_KEY, Date.now());

  const open = async (id: string) => {
    const rem = await plugin.rem.findOne(id);
    if (rem) await plugin.window.openRem(rem);
    hide();
  };
  const stop = () => {
    setOld(snap?.at);
    setRun(undefined);
    void plugin.storage.setSession(ENDED_KEY, Date.now());
  };
  const act: Actions = {
    start: (name, ids) => ids.length > 0 && setRun({ name, ids }),
    openPaper: (id) => void open(id),
    close: hide,
    size: (name) => deck && save({ ...latest.current, size: { day: deck.day, name } }),
    tick: (i) => {
      if (!deck) return;
      const next = tick(latest.current, i, deck.day);
      show(next);
      void saveTick(plugin.storage, i, deck.day).then(() => savePlan(plugin.storage, next)); // the tick first: what is read back in between already holds it
    },
    another: (i) => deck && save(another(deck, latest.current, i)),
  };
  return (
    <div className="md md-page">
      <style>{`html,body{margin:0;height:100%;overflow:hidden}${STYLE}`}</style>
      {!deck || !saved || (!run && old === deck.at) ? (
        <Counting close={hide} />
      ) : run ? (
        <Practice deck={deck} run={run} stop={stop} />
      ) : (
        <Dashboard deck={deck} saved={saved} act={act} />
      )}
    </div>
  );
}

renderWidget(DashboardWidget);
