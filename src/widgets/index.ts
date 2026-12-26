/** Mains Dashboard: the dashboard and the GS pages for Mains Final, and the look of folder pages in both Mains bases. */
import { declareIndexPlugin, WidgetLocation, type ReactRNPlugin } from '@remnote/plugin-sdk';
import { MAINS_FINAL } from '../lib/config';
import { DASHBOARD, LINK, startDash } from '../lib/dash';
import { OPENED_KEY, openBase, startKeeper } from '../lib/keeper';
import { followRounds } from '../lib/review';

const stops: Array<() => void> = [];

export async function activate(plugin: ReactRNPlugin): Promise<void> {
  const base = await openBase(plugin);
  if (!base) return; // any other knowledge base stays exactly as it is
  if (base === MAINS_FINAL) {
    await plugin.app.registerWidget('folder_head', WidgetLocation.DocumentBelowTitle, { dimensions: { height: 'auto', width: '100%' } });
    await plugin.app.registerWidget(DASHBOARD, WidgetLocation.FloatingWidget, { dimensions: { height: 'auto', width: '100%' } });
    const dash = await startDash(plugin);
    stops.push(dash.stop, followRounds(plugin));
    await plugin.app.registerSidebarButton({ id: 'mains-dashboard', name: LINK, action: dash.open });
    await plugin.app.registerCommand({ id: 'mains-dashboard-open', name: LINK, action: dash.open });
    // once per launch, and never on top of a review
    if (!(await plugin.storage.getSession<boolean>(OPENED_KEY))) {
      await plugin.storage.setSession(OPENED_KEY, true);
      if (!/flashcards/.test(await plugin.window.getURL())) await dash.open();
    }
  }
  stops.push(await startKeeper(plugin, base));
}

export async function deactivate(_: ReactRNPlugin): Promise<void> {
  stops.splice(0).forEach((stop) => stop());
}

declareIndexPlugin(activate, deactivate);
