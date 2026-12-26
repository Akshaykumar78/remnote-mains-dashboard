/**
 * Which page opens to read a head, and which address opens the right cards in RemNote's own flashcard window. That window takes one folder or topic at a
 * time: `/flashcards/<id>` shows its new and due cards, `/flashcards/<id>/all` every card.
 */
import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';
import { SETTLE_MS } from './config';
import type { Deck } from './day';
import type { Topic } from './model';

const ids = (topics: Topic[]): string[] => topics.flatMap((t) => t.cards.map(([q]) => q));

/** One folder or topic; every card of it when there is nothing new or due. */
export const windowOf = (deck: Deck, id: string, questions: string[]): string =>
  `/flashcards/${id}${questions.some((q) => !deck.now.has(q) || deck.due.has(q)) ? '' : '/all'}`;

export interface Unit {
  /** the folder, topic or question whose window opens */
  id: string;
  /** the questions in it */
  q: string[];
}
/** The fewest folders and topics that hold exactly these topics. Cards beside the topics of a folder open one by one, since its window would bring all of it. */
export function unitsOf(deck: Deck, topics: Topic[]): Unit[] {
  const mine = new Set(topics.map((t) => t.id));
  const taken = new Set<string>();
  return topics.flatMap((t) => {
    if (taken.has(t.id)) return [];
    const whole = [t.folder, t.group.id]
      .filter((f) => f !== t.paperId)
      .map((id) => ({ id, topics: deck.topics.filter((x) => x.folder === id || x.group.id === id) }))
      .find((u) => u.topics.length > 0 && u.topics.every((x) => mine.has(x.id)));
    (whole?.topics ?? [t]).forEach((x) => taken.add(x.id));
    if (!whole && t.loose) return ids([t]).map((q) => ({ id: q, q: [q] }));
    return [{ id: whole?.id ?? t.id, q: ids(whole?.topics ?? [t]) }];
  });
}

/**
 * The one RemNote page to read these topics on: the topic itself, else the folder they share, else the folder with
 * most of their cards. Never the whole paper, whose page is the one with the heads.
 */
export function pageOf(deck: Deck, topics: Topic[]): string | undefined {
  const units = unitsOf(deck, topics);
  if (topics.length === 1 && topics[0].loose && topics[0].id !== topics[0].paperId) return topics[0].id;
  if (units.length < 2) return units[0]?.id;
  const { paperId, group } = topics[0];
  if (group.id !== paperId && topics.every((t) => t.group.id === group.id)) return group.id;
  const held = new Map<string, number>();
  for (const t of topics) if (t.folder !== paperId) held.set(t.folder, (held.get(t.folder) ?? 0) + t.cards.length);
  return [...held].sort(([, a], [, b]) => b - a)[0]?.[0] ?? units[0].id;
}

/** Every one of them with cards to do, in order; when all is done, the one that has rested longest. */
export function windowsOf(deck: Deck, topics: Topic[]): string[] {
  const units = unitsOf(deck, topics);
  const last = (q: string[]) => q.reduce((m, x) => { const d = deck.now.get(x)?.last ?? ''; return d > m ? d : m; }, '');
  const left = units.filter((u) => u.q.some((x) => !deck.now.has(x) || deck.due.has(x)));
  const open = left.length ? left : [...units].sort((x, y) => (last(x.q) < last(y.q) ? -1 : 1)).slice(0, 1);
  return open.map((u) => windowOf(deck, u.id, u.q));
}

/** Session key: the window that is open and the ones that follow it. */
export const ROUNDS_KEY = 'rounds';
interface Rounds {
  at: string;
  next: string[];
}
export async function openWindows(plugin: RNPlugin, [at, ...next]: string[]): Promise<void> {
  if (!at) return;
  await plugin.storage.setSession(ROUNDS_KEY, { at, next } as Rounds);
  await plugin.window.setURL(at);
}
/** Opens the next window when one is finished. Leaving a round ends the whole row. Returns a cleanup. */
export function followRounds(plugin: RNPlugin): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let leaving: ReturnType<typeof setTimeout> | undefined;
  const answered = () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const rounds = await plugin.storage.getSession<Rounds | null>(ROUNDS_KEY);
      if (!rounds?.next.length || !(await plugin.window.getURL()).includes(rounds.at)) return;
      if (await plugin.queue.getNumRemainingCards()) return; // forgotten cards come round again first
      await openWindows(plugin, rounds.next);
    }, SETTLE_MS);
  };
  // RemNote also reports an exit when one window makes place for the next, so what counts is the page that is open afterwards
  const left = () => {
    clearTimeout(leaving);
    leaving = setTimeout(async () => {
      const rounds = await plugin.storage.getSession<Rounds | null>(ROUNDS_KEY);
      if (rounds && !(await plugin.window.getURL()).includes(rounds.at)) await plugin.storage.setSession(ROUNDS_KEY, null);
    }, SETTLE_MS);
  };
  plugin.event.addListener(AppEvents.QueueCompleteCard, undefined, answered);
  plugin.event.addListener(AppEvents.QueueExit, undefined, left);
  return () => {
    clearTimeout(timer);
    clearTimeout(leaving);
    plugin.event.removeListener(AppEvents.QueueCompleteCard, undefined, answered);
    plugin.event.removeListener(AppEvents.QueueExit, undefined, left);
  };
}
