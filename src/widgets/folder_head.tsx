/** The two buttons under a folder's title: start its review, go back to the dashboard. */
import { renderWidget, usePlugin, useTrackerPlugin, WidgetLocation } from '@remnote/plugin-sdk';
import { DASHBOARD, HEAD_KEY, SNAP_KEY, type Heads } from '../lib/keeper';
import { reviewUrl } from '../lib/plan';
import { STYLE } from '../view/style';

function FolderHead() {
  const plugin = usePlugin();
  const page = useTrackerPlugin(async (p) => (await p.widget.getWidgetContext<WidgetLocation.DocumentBelowTitle>())?.documentId, []);
  const heads = useTrackerPlugin(async (p) => p.storage.getSession<Heads>(HEAD_KEY), []);
  const planner = useTrackerPlugin(async (p) => Boolean(await p.storage.getSession(SNAP_KEY)), []);
  const head = page ? heads?.[page] : undefined;
  if (!page || !head) return null;
  const url = reviewUrl({ id: page, n: 1, seen: 1, due: head.due ? 1 : 0 });
  return (
    <div className="md md-head">
      <style>{STYLE}</style>
      <button className="go small" onClick={() => plugin.window.setURL(url)}>
        Start
      </button>
      {planner && (
        <button className="alt" onClick={() => plugin.window.openWidgetInPane(DASHBOARD)}>
          Dashboard
        </button>
      )}
    </div>
  );
}

renderWidget(FolderHead);
