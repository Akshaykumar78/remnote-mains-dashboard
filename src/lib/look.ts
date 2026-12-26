/**
 * The look of a folder page: RemNote's own list with counts beside every document and topic, a tick on every question
 * reviewed at least once, and the clutter hidden. Same colours as the dashboard: cream for strong, grey for seen.
 *
 * Styling only. No note, card, tag or schedule is ever written.
 */
import { CLUSTER_ENDING, YEARS, type BaseIndex, type Total } from './model';

export interface Piece {
  t: string;
  c: 'main' | 'dim' | 'year';
}

const MAX_PIECES = 4; // places around a title where a piece can be drawn (PLACES)

/** The parts a title is drawn in, or null when it can stay exactly as RemNote draws it. */
export function splitTitle(text: string, topic?: string | null): Piece[] | null {
  let rest = text.replace(CLUSTER_ENDING, '');
  const pieces: Piece[] = [];
  const name = topic?.replace(CLUSTER_ENDING, '').split(YEARS)[0].trim();
  if (name && rest.startsWith(`${name} · `)) {
    pieces.push({ t: `${name} · `, c: 'dim' });
    rest = rest.slice(name.length + 3);
  }
  for (const t of rest.split(YEARS)) if (t) pieces.push({ t, c: YEARS.test(t) ? 'year' : 'main' });
  const same = pieces.length === 1 && pieces[0].c === 'main' && pieces[0].t === text;
  return !pieces.length || same || pieces.length > MAX_PIECES ? null : pieces;
}

export function cssString(s: string): string {
  return `"${s.replace(/["\\]/g, '\\$&').replace(/[\n\r\f]/g, '\\a ').replace(/\t/g, '\\9 ').replace(/</g, '\\3c ')}"`;
}

const TICK = (fill: string, mark: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Ccircle cx='6' cy='6' r='5.4' fill='%23${fill}'/%3E%3Cpath d='M3.6 6.2l1.700 1.700 3.100-3.600' fill='none' stroke='%23${mark}' stroke-width='1.500'/%3E%3C/svg%3E")`;
const RING = (line: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Ccircle cx='6' cy='6' r='4.900' fill='none' stroke='%23${line}' stroke-width='1.300'/%3E%3C/svg%3E")`;

/** The page behind everything, the same on the dashboard and on folder pages. */
export const PAPER = { light: '#faf6ef', dark: '#211f1c' };

// Low glare, brightness before hue: a brighter tick is a stronger card, and the tick itself says "seen".
const LIGHT = `--fl-head:#1a1a1a;--fl-text:#2b2a2f;--fl-dim:#6b665e;--fl-year:#80591a;--fl-count:#4a4a4a;--fl-strong:#1a1a1a;--fl-seen:#8a8378;--fl-track:#e6dece;--fl-ring:${RING('8a8378')};--fl-tick:${TICK('8a8378', 'ffffff')};--fl-tick-strong:${TICK('1a1a1a', 'ffffff')}`;
const DARK = `--fl-head:#ece7df;--fl-text:#dcd6cc;--fl-dim:#a39d93;--fl-year:#c6a871;--fl-count:#c4bdb2;--fl-strong:#ece7df;--fl-seen:#857d72;--fl-track:#38342f;--fl-ring:${RING('857d72')};--fl-tick:${TICK('857d72', '211f1c')};--fl-tick-strong:${TICK('ece7df', '211f1c')}`;

// RemNote draws a row in one of two ways: editable (the page has been touched) or a light read-only copy. In both, the
// title is the first text item. A title in parts hides that text and draws the parts at four places around it.
const EDITABLE = '.EditorContainer>[data-linear-editor-item-type="m"]:first-child';
const COPY = '[id^="fast-rem-"] [data-linear-editor-item-type="m"]:first-child';
const WRAP = `${EDITABLE}>*>[data-linear-editor-leaf-wrapper]`;
const PLACES = [
  `${EDITABLE}::before,${COPY}::before`,
  `${WRAP}::before,${COPY}>span::before`,
  `${WRAP}::after,${COPY}>span::after`,
  `${EDITABLE}::after,${COPY}::after`,
];
const COLOUR = { main: 'inherit', dim: 'var(--fl-dim)', year: 'var(--fl-year)' };

const attr = (name: string, ids: string[]) => `:is(${ids.map((id) => `[${name}="${id}"]`).join(',')})`;
const share = (part: number, n: number) => `${+((part / n) * 100).toFixed(2)}%`;
const label = ({ n, seen }: Total) => `${seen} of ${n}`;
/** strong, then seen, then the rest */
const BAR = 'linear-gradient(90deg,var(--fl-strong) var(--fl-s),var(--fl-seen) var(--fl-s) var(--fl-p),var(--fl-track) 0)';

const TEXT = '.rn-editor__rem__body__text';
const COUNT = 'position:absolute;right:10px;top:0;bottom:0;display:flex;align-items:center;font-size:15px;white-space:nowrap;pointer-events:none';
const DOC = '&[data-rem-tags~="document"]';

const GROUP_CSS = `
& ${TEXT}{font-size:var(--fl-size,18px);font-weight:var(--fl-weight,600);color:var(--fl-ink,var(--fl-head));padding-right:88px}
--fl-base:18px;
&::after{content:var(--fl-n);${COUNT};color:var(--fl-count);font-variant-numeric:tabular-nums}
& [data-test="Applied Powerup Pill Card Cluster"]{display:none!important}
&:not([data-rem-tags~="document"]){padding-top:18px!important}
&:not([data-rem-tags~="document"])::after{top:15.5px}
${DOC}{--fl-base:19px}
${DOC} ${TEXT}{font-size:var(--fl-size,19px);padding-right:196px}
${DOC}::before{content:"";position:absolute;right:98px;top:calc(50% - 2.5px);width:76px;height:5px;border-radius:3px;background:${BAR};pointer-events:none}
${DOC} .rn-study-deck-btn{opacity:0}
${DOC}:hover .rn-study-deck-btn{opacity:1}
${DOC}:hover::before,${DOC}:hover::after{opacity:var(--fl-hover,0)}
${DOC} [data-test="Queue Cards Due"]::before{content:"Study · "}
`; // RemNote's own Due button waits under the count until the row is pointed at

/** Rows that hold whole topics, in one line: PYQs, bar, count, times seen, last seen, priority. RemNote's own buttons
 * take the last three columns while the row is pointed at.
 * The columns follow the width of the pane: PYQs, times and last seen go first, then the bar and the priority. */
const FACTS_CSS = `
--fl-hover:1;
& ${TEXT}{padding-right:500px!important}
&::after{right:266px}
${DOC}::before{right:354px;width:64px}
& ${TEXT}::before{content:var(--fl-q,none);${COUNT};right:auto;left:calc(100% - 492px);font-weight:400;color:var(--fl-dim)}
& ${TEXT}::after{content:var(--fl-r);${COUNT};right:auto;left:calc(100% - 250px);font-weight:400;white-space:pre;tab-size:98px;color:var(--fl-dim)}
&:not([data-rem-tags~="document"]) ${TEXT}::before,&:not([data-rem-tags~="document"]) ${TEXT}::after{top:15.5px}
&:hover ${TEXT}::after{opacity:0}
@container fl-page (max-width:780px){
& ${TEXT}{padding-right:286px!important}
&::after{right:98px}
${DOC}::before{right:188px}
& ${TEXT}::before{display:none}
& ${TEXT}::after{content:var(--fl-p1);left:calc(100% - 82px)}
${DOC}:hover::before,${DOC}:hover::after{opacity:0}
}
@container fl-page (max-width:520px){
& ${TEXT}{padding-right:96px!important}
&::after{right:10px}
${DOC}::before,& ${TEXT}::after{display:none}
}
`;

// ↓ is hidden only where the answer sits below; "front → answer" on one line keeps its arrow
const QUESTION_CSS = `
& ${TEXT}{font-size:17px;color:var(--fl-text);padding-right:88px}
&:not(:focus-within) .rn-card-delimiter:is(:has([data-test="card-delimiter↓"]),:has(+.only_in_answer:empty)){display:none}
& .rn-bullet-container{position:relative}
& .rn-bullet-container::before{content:"";position:absolute;left:calc(50% + 17px);top:50%;width:13px;height:13px;transform:translate(-50%,-50%);background:var(--fl-mark,var(--fl-ring)) center/contain no-repeat;pointer-events:none}
&:not(:hover) [data-test="Rem Bullet"]{opacity:0}
&:hover .rn-bullet-container::before{opacity:0}
&::after{content:var(--fl-n,none);${COUNT};color:var(--fl-count)}
`;

const PARTS_CSS = `
& :is(${EDITABLE} [data-linear-editor-leaf],${COPY}>span){font-size:0!important;line-height:0!important}
${PLACES.map((at, i) => `& :is(${at.replace(/::(before|after)/g, '')})::${/::(\w+)/.exec(at)?.[1]}{content:var(--fl-t${i},none);color:var(--fl-c${i});font-weight:var(--fl-w${i},inherit);white-space:pre-wrap}`).join('\n')}
& :is(${COPY})>span::before,& :is(${COPY})>span::after{font-size:var(--fl-size,var(--fl-base,17px));line-height:var(--rn-line-height,24px)}
`;

/** The whole look of one open page, every rule tied to that page. '' when there is nothing to show. */
export function pageCss(index: BaseIndex, pageId: string, facts?: (id: string) => { pyqs: string; rest: string[] } | undefined): string {
  const total = index.total(pageId);
  if (!total.n || index.questions.has(pageId)) return '';
  const groups: string[] = [];
  const questions: string[] = [];
  const visited = new Set([pageId]);
  const walk = (id: string) => {
    for (const kid of index.kids.get(id) ?? []) {
      if (visited.has(kid) || !/^[\w-]+$/.test(kid)) continue;
      visited.add(kid);
      if (index.questions.has(kid)) questions.push(kid); // never looks inside an answer
      else if (index.total(kid).n) {
        groups.push(kid);
        walk(kid);
      }
    }
  };
  walk(pageId);

  // One nested block per page, so no rule can reach another page and each id list is written once.
  const css = [
    `container:fl-page/inline-size;${LIGHT};`,
    '#doc-title{color:var(--fl-head)}',
    `.rn-doc-header::after{content:${cssString(`${label(total)} seen${total.strong ? `, ${total.strong} strong` : ''}`)};--fl-s:${share(total.strong, total.n)};--fl-p:${share(total.seen, total.n)};display:block;margin:2px 0 20px;padding-bottom:16px;font-size:16px;line-height:24px;font-weight:600;color:var(--fl-count);border-radius:3px;background:${BAR} left bottom/100% 6px no-repeat}`,
    `.tree-node--children${attr('data-children-node-id', [pageId, ...groups])}{border-color:transparent!important}`,
  ];
  if (groups.length) css.push(`.rem${attr('data-rem-id', groups)}{${GROUP_CSS}}`);
  if (questions.length) css.push(`.rem${attr('data-rem-id', questions)}:not([data-rem-tags~="answer-plan"]){${QUESTION_CSS}}`);

  const known = facts ? groups.filter((id) => facts(id)) : [];
  if (known.length) css.push(`.rem${attr('data-rem-id', known)}{${FACTS_CSS}}`);

  const name = (id: string) => index.rems.get(id)?.text?.replace(CLUSTER_ENDING, '').trim();
  const split: string[] = [];
  const parts = (id: string, topicId?: string | null) => {
    const text = index.rems.get(id)?.text;
    const pieces = text ? splitTitle(text, topicId ? index.rems.get(topicId)?.text : null) : null;
    if (!pieces) return '';
    split.push(id);
    return pieces.map((p, i) => `--fl-t${i}:${cssString(p.t)};--fl-c${i}:${COLOUR[p.c]};${p.c === 'year' ? `--fl-w${i}:400;` : ''}`).join('');
  };
  const extra = (id: string) => {
    const f = facts?.(id);
    if (!f) return '';
    // a tab moves to the next column
    return `${f.pyqs ? `--fl-q:${cssString(f.pyqs)};` : ''}--fl-r:${cssString(f.rest.join('\t'))};--fl-p1:${cssString(f.rest[f.rest.length - 1])};`;
  };
  const row = (id: string, vars: string) => vars && css.push(`.rem[data-rem-id="${id}"]{${vars}}`);
  for (const id of groups) {
    // a document named like the page it sits on says nothing new
    const quiet = name(id) && name(id) === name(pageId) ? '--fl-size:16px;--fl-weight:500;--fl-ink:var(--fl-count);' : '';
    row(id, `--fl-n:${cssString(label(index.total(id)))};--fl-s:${share(index.total(id).strong, index.total(id).n)};--fl-p:${share(index.total(id).seen, index.total(id).n)};${quiet}${extra(id)}${parts(id)}`);
  }
  for (const id of questions) {
    const q = index.questions.get(id);
    row(id, `${q?.n ? `--fl-n:${cssString(`seen ${q.n}×`)};--fl-mark:var(${q.strong ? '--fl-tick-strong' : '--fl-tick'});` : ''}${parts(id, index.rems.get(id)?.parent)}`);
  }
  if (split.length) css.push(`.rem${attr('data-rem-id', split)}:not([data-rem-tags~="answer-plan"]):not(:focus-within){${PARTS_CSS}}`);
  const title = parts(pageId);
  if (title) css.push(`#doc-title:not(:focus-within){${title}${PARTS_CSS}}`);
  const at = `[data-document-id="${pageId}"]`;
  // RemNote paints the whole pane, toolbar included, from this one colour
  const paper = (colour: string) => `.rn-pane:has(${at}){--rn-clr-background-primary:${colour};background:${colour}}`;
  return `${at}{\n${css.join('\n')}\n}\nbody.dark ${at}{${DARK}}\n${paper(PAPER.light)}\nbody.dark ${paper(PAPER.dark)}`;
}

