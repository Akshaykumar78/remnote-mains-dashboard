/** Mains Dashboard: the dashboard and planner for Mains Final, and the progress look of folder pages in both Mains bases. */
import { declareIndexPlugin, WidgetLocation, type ReactRNPlugin } from '@remnote/plugin-sdk';
import { MAINS_FINAL } from '../lib/config';
import { DASHBOARD, OPENED_KEY, openBase, startKeeper } from '../lib/keeper';

let stop: (() => void) | undefined;

export async function activate(plugin: ReactRNPlugin): Promise<void> {
  const base = await openBase(plugin);
  if (!base) return; // any other knowledge base stays exactly as it is
  await plugin.app.registerWidget('folder_head', WidgetLocation.DocumentBelowTitle, { dimensions: { height: 'auto', width: '100%' } });
  if (base === MAINS_FINAL) {
    await plugin.app.registerWidget(DASHBOARD, WidgetLocation.Pane, { dimensions: { height: 'auto', width: '100%' } });
    const open = async () => {
      await plugin.window.openWidgetInPane(DASHBOARD);
    };
    await plugin.app.registerSidebarButton({ id: 'mains-dashboard', name: 'Mains Dashboard', action: open });
    await plugin.app.registerCommand({ id: 'mains-dashboard-open', name: 'Mains Dashboard', action: open });
    // once per launch, and never on top of a review
    if (!(await plugin.storage.getSession<boolean>(OPENED_KEY))) {
      await plugin.storage.setSession(OPENED_KEY, true);
      if (!/flashcards/.test(await plugin.window.getURL())) await open();
    }
  }
  stop = await startKeeper(plugin, base);
}

export async function deactivate(_: ReactRNPlugin): Promise<void> {
  stop?.();
  stop = undefined;
}

declareIndexPlugin(activate, deactivate);
