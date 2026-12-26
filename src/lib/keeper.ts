/**
 * The part that runs in the background: it reads the cards, draws the look of folder pages and hands the numbers to the
 * dashboard and the GS pages. It only reads the knowledge base.
 */
import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { GS_FOLDERS, LOOK_KBS, MAINS_FINAL, PAPERS, SETTLE_MS } from './config';
import { dayOf } from './days';
import { pageCss, paperCss } from './look';
import { buildIndex, snapshotOf, type BaseIndex, type LookRem, type RawCard, type Snapshot, type Total } from './model';

/** Session storage: gone when RemNote closes. */
export const SNAP_KEY = 'snapshot-2'; // a new name when its shape changes: an older copy can still lie there
export const HEAD_KEY = 'pages';
/** changes each time practice on the dashboard ends */
export const ENDED_KEY = 'ended';
export const OPENED_KEY = 'opened';
/** The open pages that are the folder of a whole paper; the plugin draws itself only there. */
export type Heads = Record<string, Total>;

const CSS_ID = 'mains-folder-look';
/** Cards pushed from outside RemNote show up on the next page change after this long. */
const STALE_MS = 2 * 60_000;
/** RemNote can be too busy to answer, above all while it starts. */
const RETRY_MS = 3000;

/** The page address names the base, except on a flashcard page: there the folders of Mains Final tell. */
export async function openBase(plugin: RNPlugin): Promise<string | null> {
  try {
    const open = /\/w\/([0-9a-f]{24})/.exec(await plugin.window.getURL())?.[1];
    if (open) return LOOK_KBS.includes(open) ? open : null;
    return (await plugin.rem.findMany(GS_FOLDERS))?.length ? MAINS_FINAL : null;
  } catch {
    return null;
  }
}

const plainText = (text: unknown): string | null =>
  Array.isArray(text) && text.length > 0 && text.every((x) => typeof x === 'string') ? text.join('') : null;
const toLook = (r: { _id: string; parent: string | null; text?: unknown; children?: string[] }): LookRem => ({ id: r._id, parent: r.parent, text: plainText(r.text), children: r.children });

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

/** Returns a cleanup for deactivate. */
export async function startKeeper(plugin: RNPlugin, baseId: string): Promise<() => void> {
  const planner = baseId === MAINS_FINAL;
  let index: BaseIndex | undefined;
  let snap: Snapshot | undefined;
  let loadedAt = 0;
  let dirty = true;
  /** until then RemNote may still be saving the last answer */
  let settled = 0;
  let stopped = false;
  let shown = '';
  let heads = '';
  let chain = Promise.resolve();

  const draw = async () => {
    if (!index || stopped) return;
    const at = index;
    const pages = [...new Set(await plugin.window.getOpenPaneRemIds())].filter(Boolean);
    const papers = new Set(planner ? snap?.topics.filter((t) => PAPERS.includes(t.paper)).map((t) => t.paperId) : []);
    const css = pages.map((id) => (papers.has(id) ? paperCss(at, id) : pageCss(at, id))).filter(Boolean).join('\n');
    const next: Heads = {};
    for (const id of pages) if (papers.has(id)) next[id] = at.total(id);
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
      dirty = true;
      throw e;
    }
  };
  const run = (job: () => Promise<void>) => {
    chain = chain.then(() => (stopped ? undefined : job())).catch((e) => console.warn('[mains-dashboard]', e));
  };
  const later = (ms: number, job: () => Promise<void>) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const after = (wait: number) => {
      clearTimeout(timer);
      timer = setTimeout(() => run(job), wait);
    };
    return Object.assign(() => after(ms), { after, cancel: () => clearTimeout(timer) });
  };

  const arrive = later(150, async () => {
    await draw(); // at once from what is known, then again if the counts are old
    if (!dirty && Date.now() - loadedAt <= STALE_MS && snap?.day === dayOf(Date.now())) return;
    const wait = settled - Date.now();
    if (wait > 0) return arrive.after(wait);
    try {
      await reload();
    } catch (e) {
      if (!stopped) arrive.after(RETRY_MS);
      throw e;
    }
    await draw();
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
  // reading every card after every answer would slow a review down, so the numbers follow when it ends
  const answered = () => {
    dirty = true;
    settled = Date.now() + SETTLE_MS;
  };
  const left = () => {
    answered(); // the last answer may be only a moment old
    arrive();
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const events: Array<[string, string | undefined, (args?: any) => void]> = [
    [AppEvents.URLChange, undefined, arrive],
    [AppEvents.GlobalOpenRem, undefined, arrive],
    [AppEvents.FocusedPaneChange, undefined, arrive],
    [AppEvents.QueueCompleteCard, undefined, answered],
    [AppEvents.QueueExit, undefined, left],
    [AppEvents.EditorTextEdited, undefined, edited],
    [AppEvents.StorageSessionChange, ENDED_KEY, left],
  ];
  for (const [e, key, f] of events) plugin.event.addListener(e, key, f);
  arrive();
  // the dashboard may stay open overnight: a new day needs a new plan
  const clock = setInterval(() => snap && snap.day !== dayOf(Date.now()) && arrive(), 5 * 60_000);
  return () => {
    stopped = true;
    clearInterval(clock);
    arrive.cancel();
    edited.cancel();
    for (const [e, key, f] of events) plugin.event.removeListener(e, key, f);
    void plugin.app.registerCSS(CSS_ID, '');
  };
}
