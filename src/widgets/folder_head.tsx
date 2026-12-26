/** The whole GS page, on the folder of a paper. Every other page is RemNote's own, with nothing added under its title. */
import { renderWidget, usePlugin, useTrackerPlugin, WidgetLocation } from '@remnote/plugin-sdk';
import { useMemo } from 'react';
import { deckOf } from '../lib/day';
import { HEAD_KEY, SNAP_KEY, type Heads } from '../lib/keeper';
import { openWindows, pageOf, windowsOf } from '../lib/review';
import type { Snapshot, Topic } from '../lib/model';
import { GsPage } from '../view/GsPage';
import { STYLE } from '../view/style';

/** the page's own colour shows through */
const BARE = `html,body{margin:0;background:transparent!important}body>div,.md{background:transparent}${STYLE}`;

function FolderHeadWidget() {
  const plugin = usePlugin();
  // RemNote keeps this window when another folder opens in its place, so the folder is asked for again each time the pages change
  const [page, head] =
    useTrackerPlugin(async (p) => {
      const heads = await p.storage.getSession<Heads>(HEAD_KEY);
      const id = (await p.widget.getWidgetContext<WidgetLocation.DocumentBelowTitle>())?.documentId;
      return id ? ([id, heads?.[id]] as const) : undefined;
    }, []) ?? [];
  const snap = useTrackerPlugin(async (p) => p.storage.getSession<Snapshot>(SNAP_KEY), []);
  const deck = useMemo(() => (snap ? deckOf(snap) : undefined), [snap]);
  if (!page || !head || !deck) return null;

  const read = async (topics: Topic[]) => {
    const at = pageOf(deck, topics);
    const rem = at && (await plugin.rem.findOne(at));
    if (rem) await plugin.window.openRem(rem);
  };
  return (
    <div className="md md-gs">
      <style>{BARE}</style>
      <GsPage key={page} deck={deck} id={page} start={(topics) => void openWindows(plugin, windowsOf(deck, topics))} read={(topics) => void read(topics)} />
    </div>
  );
}

renderWidget(FolderHeadWidget);
