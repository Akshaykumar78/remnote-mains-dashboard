/** Joins the line under a folder's title to RemNote. */
import { renderWidget, usePlugin, useTrackerPlugin, WidgetLocation } from '@remnote/plugin-sdk';
import { setTier } from '../lib/choices';
import type { Tier } from '../lib/config';
import { DASHBOARD, HEAD_KEY, SAVED_KEY, SNAP_KEY, type Heads } from '../lib/keeper';
import type { Snapshot } from '../lib/model';
import { reviewUrl, type Saved } from '../lib/plan';
import { FolderHead } from '../view/FolderHead';

function FolderHeadWidget() {
  const plugin = usePlugin();
  const page = useTrackerPlugin(async (p) => (await p.widget.getWidgetContext<WidgetLocation.DocumentBelowTitle>())?.documentId, []);
  const heads = useTrackerPlugin(async (p) => p.storage.getSession<Heads>(HEAD_KEY), []);
  const head = page ? heads?.[page] : undefined;
  if (!page || !head) return null;
  const { facts } = head;
  const tier = async (to: Tier) => {
    const snap = await plugin.storage.getSession<Snapshot>(SNAP_KEY);
    if (!snap || !facts) return;
    const saved = (await plugin.storage.getSynced<Saved>(SAVED_KEY)) ?? {};
    await plugin.storage.setSynced(SAVED_KEY, setTier(snap, saved, facts, to));
  };
  return (
    <FolderHead
      head={head}
      start={() => void plugin.window.setURL(reviewUrl({ id: page, n: 1, seen: 1, due: head.due ? 1 : 0 }))}
      back={facts && (() => void plugin.window.openWidgetInPane(DASHBOARD))}
      tier={(to) => void tier(to)}
    />
  );
}

renderWidget(FolderHeadWidget);
