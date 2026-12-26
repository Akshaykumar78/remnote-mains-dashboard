/**
 * The part that runs in the background: it reads the cards, draws the folder look, hands the numbers to the dashboard
 * and leads a started day from one topic to the next. It only reads the knowledge base.
 */
import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { LOOK_KBS, MAINS_FINAL } from './config';
import { dayOf } from './days';
import { columns, factsOf, type Facts } from './folders';
import { pageCss } from './look';
import { buildIndex, snapshotOf, tidy, type BaseIndex, type LookRem, type RawCard, type Snapshot, type Total } from './model';
import { openIn, planToday, planned, reviewUrl, type Block, type DayPlan, type Saved } from './plan';

/** Session storage: gone when RemNote closes. */
export const SNAP_KEY = 'snapshot';
export const HEAD_KEY = 'pages';
export const RUN_KEY = 'run';
export const OPENED_KEY = 'opened';
/** Synced storage: the plan and the choices, the same on every computer. */
export const SAVED_KEY = 'planner';
export const DASHBOARD = 'dashboard';

/** What the line under a folder's title shows. */
export interface Head extends Total {
  due: boolean;
  day: string;
  /** this base has the dashboard */
  planner: boolean;
  facts?: Facts;
}
export type Heads = Record<string, Head>;

const CSS_ID = 'mains-folder-look';
/** Cards pushed from outside RemNote show up on the next page change after this long. */
const STALE_MS = 2 * 60_000;
/** RemNote saves the last answer before the page changes. */
const SETTLE_MS = 700;

/** The page address names the base. Asking RemNote for it is second choice: without that permission it shows a warning. */
export async function openBase(plugin: RNPlugin): Promise<string | null> {
  try {
    const open = /\/w\/([0-9a-f]{24})/.exec(await plugin.window.getURL())?.[1];
    const id = open ?? (await plugin.kb.getCurrentKnowledgeBaseData())?._id;
    return LOOK_KBS.includes(id) ? id : null;
  } catch {
    return null;
  }
}

const plainText = (text: unknown): string | null =>
  Array.isArray(text) && text.length > 0 && text.every((x) => typeof x === 'string') ? text.join('') : null;
const toLook = (r: { _id: string; parent: string | null; text?: unknown }): LookRem => ({ id: r._id, parent: r.parent, text: plainText(r.text) });

/** Every question of the base with its reviews, and the headings, documents and folders above them. */
export async function loadIndex(plugin: RNPlugin): Promise<BaseIndex> {
  const cards = (await plugin.card.getAll()) as unknown as RawCard[];
  const rems = new Map<string, LookRem>();
  const asked = new Set(cards.map((c) => c.remId));
  for (let next = [...asked]; next.length; ) {
    const found = ((await plugin.rem.findMany(next)) ?? []).map(toLook);
    next = [];
    for (const r of found) {
      rems.set(r.id, r);
      if (r.parent && !asked.has(r.parent)) {
        asked.add(r.parent);
        next.push(r.parent);
      }
    }
  }
  return buildIndex(rems.values(), cards);
}

/** The block after `current` that still has cards to show. */
export function blockAfter(snap: Snapshot, plan: DayPlan, current: string): Block | undefined {
  return plan.blocks.find((b) => b.id !== current && openIn(b, snap.topics.find((t) => t.id === b.id)) > 0);
}

/** Returns a cleanup for deactivate. */
export async function startKeeper(plugin: RNPlugin, baseId: string): Promise<() => void> {
  const planner = baseId === MAINS_FINAL;
  let index: BaseIndex | undefined;
  let snap: Snapshot | undefined;
  let loadedAt = 0;
  let dirty = true;
  let stopped = false;
  let shown = '';
  let heads = '';
  let chain = Promise.resolve();

  const draw = async () => {
    if (!index || stopped) return;
    const at = index;
    const pages = [...new Set(await plugin.window.getOpenPaneRemIds())].filter(Boolean);
    const now = snap;
    const facts = planner && now ? factsOf(at, now, (await plugin.storage.getSynced<Saved>(SAVED_KEY)) ?? {}) : undefined;
    const row = (id: string) => {
      const f = facts?.get(id);
      return f && now && columns(f, now.day);
    };
    const css = pages.map((id) => pageCss(at, id, row)).filter(Boolean).join('\n');
    const next: Heads = {};
    for (const id of pages) {
      const t = at.total(id);
      if (t.n && !at.questions.has(id)) next[id] = { ...t, due: t.seen < t.n || (now?.topics.some((x) => x.due > 0 && isUnder(at, x.id, id)) ?? false), day: now?.day ?? '', planner, facts: facts?.get(id) };
    }
    if (stopped) return;
    if (css !== shown) {
      await plugin.app.registerCSS(CSS_ID, css);
      shown = css;
    }
    const text = JSON.stringify(next);
    if (text !== heads) {
      await plugin.storage.setSession(HEAD_KEY, next);
      heads = text;
    }
  };
  const reload = async () => {
    dirty = false;
    try {
      index = await loadIndex(plugin);
      loadedAt = Date.now();
      snap = snapshotOf(index, loadedAt);
      if (planner && !stopped) await plugin.storage.setSession(SNAP_KEY, snap);
    } catch (e) {
      dirty = true; // tried again on the next page change
      throw e;
    }
  };
  const run = (job: () => Promise<void>) => {
    chain = chain.then(() => (stopped ? undefined : job())).catch((e) => console.warn('[mains-dashboard]', e));
  };
  const later = (ms: number, job: () => Promise<void>) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => {
      clearTimeout(timer);
      timer = setTimeout(() => run(job), ms);
    };
    return Object.assign(go, { cancel: () => clearTimeout(timer) });
  };

  const arrive = later(150, async () => {
    await draw(); // at once from what is known, then again if the counts are old
    if (dirty || Date.now() - loadedAt > STALE_MS || snap?.day !== dayOf(Date.now())) {
      await reload();
      await draw();
    }
  });
  const edited = later(800, async () => {
    if (!index) return;
    const { rems, questions, kids } = index;
    const ids = new Set<string>();
    const collect = (id: string) => {
      if (ids.has(id) || !rems.has(id)) return;
      ids.add(id);
      if (!questions.has(id)) kids.get(id)?.forEach(collect);
    };
    (await plugin.window.getOpenPaneRemIds()).forEach(collect);
    for (const r of (await plugin.rem.findMany([...ids])) ?? []) {
      const known = rems.get(r._id);
      if (known) known.text = plainText(r.text);
    }
    await draw();
  });

  // A started day: when a topic's share is done, the next topic opens by itself.
  let queue: string | undefined;
  let answered = new Set<string>();
  let wanted = 0;
  const entered = (args?: { subQueueId?: string }) => {
    queue = args?.subQueueId;
    answered = new Set();
    wanted = 0;
    const id = queue;
    if (!planner || !id) return;
    run(async () => {
      if (!(await plugin.storage.getSession<boolean>(RUN_KEY)) || !snap || queue !== id) return;
      const saved = (await plugin.storage.getSynced<Saved>(SAVED_KEY)) ?? {};
      const block = planToday(snap, saved).blocks.find((b) => b.id === id);
      if (block) wanted = openIn(block, snap.topics.find((t) => t.id === id));
      else await plugin.storage.setSession(RUN_KEY, false); // another review was opened by hand
    });
  };
  const completed = (args?: { cardId?: string }) => {
    dirty = true;
    const rem = args?.cardId ? index?.cards.get(args.cardId) : undefined;
    if (!rem) return;
    answered.add(rem);
    if (wanted && answered.size === wanted) {
      const from = queue;
      setTimeout(() => run(() => moveOn(from)), SETTLE_MS);
    }
  };
  const moveOn = async (from: string | undefined) => {
    if (!from || from !== queue || !snap || !(await plugin.storage.getSession<boolean>(RUN_KEY))) return;
    const saved = (await plugin.storage.getSynced<Saved>(SAVED_KEY)) ?? {};
    const before = snap;
    await reload();
    const now = snap;
    const next = blockAfter(now, planToday(now, saved), from);
    const name = (id: string) => before.topics.find((t) => t.id === id)?.name ?? '';
    if (from !== queue) return; // left in the meantime
    queue = undefined;
    const topic = next && now.topics.find((t) => t.id === next.id);
    if (next && topic) {
      await plugin.app.toast(`${name(from)} done. Next: ${tidy(topic.name)}, ${openIn(next, topic)} of ${planned(next)} cards.`);
      await plugin.window.setURL(reviewUrl(topic));
    } else {
      await plugin.storage.setSession(RUN_KEY, false);
      await plugin.app.toast('Done for today.');
      await plugin.window.openWidgetInPane(DASHBOARD);
    }
  };
  const left = () => {
    queue = undefined;
    dirty = true;
    void plugin.storage.setSession(RUN_KEY, false);
    arrive();
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: Array<[string, (args?: any) => void]> = [
    [AppEvents.URLChange, arrive],
    [AppEvents.GlobalOpenRem, arrive],
    [AppEvents.FocusedPaneChange, arrive],
    [AppEvents.QueueEnter, entered],
    [AppEvents.QueueCompleteCard, completed],
    [AppEvents.QueueExit, left],
    [AppEvents.EditorTextEdited, edited],
  ];
  for (const [e, f] of events) plugin.event.addListener(e, undefined, f);
  // a priority changed on a folder page or a plan changed on another computer
  const chosen = () => run(draw);
  plugin.event.addListener(AppEvents.StorageSyncedChange, SAVED_KEY, chosen);
  arrive();
  // the dashboard may stay open overnight: a new day needs a new plan
  const clock = setInterval(() => snap && snap.day !== dayOf(Date.now()) && arrive(), 5 * 60_000);
  return () => {
    stopped = true;
    clearInterval(clock);
    arrive.cancel();
    edited.cancel();
    for (const [e, f] of events) plugin.event.removeListener(e, undefined, f);
    plugin.event.removeListener(AppEvents.StorageSyncedChange, SAVED_KEY, chosen);
    void plugin.app.registerCSS(CSS_ID, '');
  };
}

function isUnder(index: BaseIndex, id: string, page: string): boolean {
  const visited = new Set<string>();
  for (let at = index.rems.get(id); at && !visited.has(at.id); at = at.parent ? index.rems.get(at.parent) : undefined) {
    if (at.id === page) return true;
    visited.add(at.id);
  }
  return false;
}
