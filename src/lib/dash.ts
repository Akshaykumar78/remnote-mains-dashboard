/**
 * Where the dashboard shows: over the whole page area, on RemNote's floating layer. The page underneath stays as it is,
 * so opening a folder or closing the dashboard is all it takes to be back in the notes.
 */
import { AppEvents, type RNPlugin } from '@remnote/plugin-sdk';

export const DASHBOARD = 'dashboard';
export const LINK = 'Mains Dashboard';
/** session keys any of the plugin's windows can set to open or close it */
export const SHOW_KEY = 'show';
export const HIDE_KEY = 'hide';
const CSS_ID = 'mains-dashboard-place';
/** RemNote settles its address a moment after it starts */
const STARTING_MS = 4000;

const FRAME = `iframe[src*="widgetName=${DASHBOARD}&pluginId=mains-dashboard"]`;
/** RemNote's floating layer has no name of its own, so it is found by what it holds */
const PLACE = `.absolute.z-50:has(${FRAME})`;
const LINK_AT = `[data-test="Extension Sidebar Link ${LINK}"]`;
export const PLACE_CSS = `
.content__page{anchor-name:--mains-page}
${PLACE}{position:fixed!important;position-anchor:--mains-page;inset:auto!important;top:anchor(top)!important;left:anchor(left)!important;width:anchor-size(width)!important;height:anchor-size(height)!important;max-width:none!important;max-height:none!important;transform:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;box-shadow:none!important;overflow:hidden!important;z-index:20!important}
${PLACE} :has(${FRAME}),${PLACE} ${FRAME}{width:100%!important;height:100%!important;max-height:none!important}
#document-sidebar div:has(> div > div > div > ${LINK_AT}){display:flex;flex-direction:column}
#document-sidebar div:has(> div > div > ${LINK_AT}){order:-1;margin-bottom:0}
`;

const HOME = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16' fill='none' stroke='%23000' stroke-width='1.300' stroke-linejoin='round' stroke-linecap='round'%3E%3Cpath d='M2 7.200 8 2l6 5.200M3.500 6v7.500h9V6M6.500 13.500v-4h3v4'/%3E%3C/svg%3E")`;
const ROW = '[data-test^="Document Sidebar Item"]';
const side = (at: string, c: { paper: string; ink: string; ink2: string; ink3: string; on: string; over: string }) => `
${at} .document-sidebar__container{background:${c.paper}!important;--rn-clr-background-primary:${c.paper};--rn-clr-content-primary:${c.ink};--rn-clr-content-secondary:${c.ink2};--rn-clr-content-tertiary:${c.ink3};--rn-clr-content-accent:${c.ink2};--mains-ink:${c.ink};--mains-ink2:${c.ink2};--mains-ink3:${c.ink3};--mains-on:${c.on};--mains-over:${c.over}}`;
/** The sidebar in the colours and letters of the pages beside it, one shade deeper. */
export const SIDE_CSS = `${side('body', { paper: '#f1e9da', ink: '#1a1a1a', ink2: '#4a4a4a', ink3: '#6b665e', on: '#e2d8c3', over: '#e9e0ce' })}${side('body.dark', { paper: '#1a1816', ink: '#ece7df', ink2: '#c4bdb2', ink3: '#a39d93', on: '#322e29', over: '#282420' })}
#document-sidebar *{font-family:Inter,system-ui,sans-serif!important}
#document-sidebar .rn-document-sidebar__top-link,#document-sidebar .rn-sidebar-add-button{color:var(--mains-ink2)!important}
#document-sidebar .rn-sidebar-add-button .font-semibold{font-weight:400;font-size:16px}
#document-sidebar .rn-document-sidebar__top-link:hover,#document-sidebar .rn-sidebar-add-button:hover,#document-sidebar ${ROW}:hover{background:var(--mains-over)!important}
#document-sidebar [data-cy^="document-sidebar-section"] *,#document-sidebar [data-test^="document-sidebar-section"] *{color:var(--mains-ink3)}
#document-sidebar ${ROW}{color:var(--mains-ink2)!important;font-size:16px}
#document-sidebar ${ROW} :is(.bg-gray-10,.bg-gray-5){background:transparent}
#document-sidebar ${ROW}.bg-gray-10{background:var(--mains-on)!important;color:var(--mains-ink)!important}
#document-sidebar ${LINK_AT} [data-icon]{mask-image:${HOME}!important}
body:has(${PLACE}) #document-sidebar ${ROW}.bg-gray-10:not(:hover){background:transparent!important;color:var(--mains-ink2)!important}
body:has(${PLACE}) #document-sidebar .rn-document-sidebar__top-link:has(${LINK_AT}){background:var(--mains-on)!important;color:var(--mains-ink)!important}
`;

export async function startDash(plugin: RNPlugin): Promise<{ open: () => Promise<void>; stop: () => void }> {
  let id: string | undefined;
  let at = '';
  let openedAt = 0;
  let chain: Promise<unknown> = Promise.resolve();
  const run = (job: () => Promise<void>) => (chain = chain.then(job).catch((e) => console.warn('[mains-dashboard]', e)));
  const hide = async () => {
    const was = id;
    id = undefined;
    if (was && (await plugin.window.isFloatingWidgetOpen(was))) await plugin.window.closeFloatingWidget(was);
  };
  const show = async () => {
    if (id && (await plugin.window.isFloatingWidgetOpen(id))) return;
    at = await plugin.window.getURL();
    openedAt = Date.now();
    id = await plugin.window.openFloatingWidget(DASHBOARD, { top: 0, left: 0 }, undefined, false);
  };
  const moved = () =>
    run(async () => {
      if (!id) return;
      const now = await plugin.window.getURL();
      if (now === at) return;
      at = now;
      if (Date.now() - openedAt > STARTING_MS || /flashcards/.test(now)) await hide();
    });
  const picked = () => run(async () => (id && Date.now() - openedAt > 1000 ? hide() : undefined)); // the page underneath was chosen again
  const events: Array<[string, string | undefined, () => void]> = [
    [AppEvents.URLChange, undefined, moved],
    [AppEvents.GlobalOpenRem, undefined, picked],
    [AppEvents.StorageSessionChange, SHOW_KEY, () => void run(show)],
    [AppEvents.StorageSessionChange, HIDE_KEY, () => void run(hide)],
  ];
  await plugin.app.registerCSS(CSS_ID, PLACE_CSS + SIDE_CSS);
  for (const [e, key, f] of events) plugin.event.addListener(e, key, f);
  return {
    open: async () => void (await run(show)),
    stop: () => {
      for (const [e, key, f] of events) plugin.event.removeListener(e, key, f);
      void run(hide);
      void plugin.app.registerCSS(CSS_ID, '');
    },
  };
}
