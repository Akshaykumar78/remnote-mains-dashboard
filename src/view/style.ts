import { PAPER } from '../lib/look';

/** Low glare: one bright thing on the page, everything else steps down in brightness, never in colour alone. */
export const STYLE = `
.md{--paper:${PAPER.light};--side:#f3ede1;--ink:#1a1a1a;--ink2:#4a4a4a;--ink3:#6b665e;--rule:#ddd3bd;--track:#e6dece;--seen:#8a8378;--strong:#1a1a1a;--mark:rgba(246,222,160,.6);--btn:#1a1a1a;--btnt:#faf6ef;--font:Charter,"Iowan Old Style",Georgia,serif;font:16px/1.45 var(--font);color:var(--ink)}
.dark .md{--paper:${PAPER.dark};--side:#1b1917;--ink:#ece7df;--ink2:#c4bdb2;--ink3:#a39d93;--rule:rgba(255,236,210,.13);--track:#38342f;--seen:#857d72;--strong:#ece7df;--mark:rgba(120,215,190,.17);--btn:#ddd6cb;--btnt:#211f1c;--font:"Atkinson Hyperlegible Next",Inter,system-ui,sans-serif}
.md *{box-sizing:border-box}
.md button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left}
.md button:focus-visible{outline:2px solid var(--ink);outline-offset:3px;border-radius:4px}
.md-page{background:var(--paper);min-height:100vh}
.md main{max-width:1120px;margin:0 auto;padding:22px 40px 24px}
.md .top{display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.md h1{font-size:20px;line-height:1.3;margin:0;font-weight:700}
.md .left{color:var(--ink2)}
.md .focus{padding:22px 0 26px;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:40px;align-items:end}
.md .why{color:var(--ink2);margin:0 0 2px}
.md h2{font-size:42px;line-height:1.12;margin:0 0 8px;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.md h2 span{background:linear-gradient(transparent 62%,var(--mark) 62%);-webkit-box-decoration-break:clone;box-decoration-break:clone}
.md .facts{margin:0 0 18px;color:var(--ink2);font-size:17px}
.md .go{background:var(--btn);color:var(--btnt);font-weight:700;padding:11px 22px;border-radius:8px;font-size:17px}
.md .go.small{padding:6px 16px;font-size:16px}
.md .alt{color:var(--ink2);text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--rule)}
.md .go+.alt{margin-left:20px}
.md .day b{font-size:19px;font-weight:700}
.md .day p{margin:8px 0 0;color:var(--ink3);font-size:15px}
.md .bar{display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;background:var(--track)}
.md .bar i{display:block;height:100%}
.md .bar .st{background:var(--strong)}
.md .bar .se{background:var(--seen)}
.md .day .bar{margin-top:8px}
.md .seg{display:flex;gap:2px;background:var(--track);border-radius:8px;padding:2px;margin-top:12px}
.md .seg button{flex:1;padding:6px 4px;border-radius:6px;font-size:15px;text-align:center;color:var(--ink2)}
.md .seg button[aria-pressed=true]{background:var(--paper);color:var(--ink);font-weight:600}
.md .three{border-top:1px solid var(--rule);padding:18px 0 20px;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.14fr);gap:40px}
.md section{min-width:0}
.md h3{font-size:18px;line-height:1.3;margin:0 0 6px;font-weight:700}
.md .row{display:grid;align-items:center;gap:12px;width:100%;padding:5px 0}
.md .today .row{grid-template-columns:minmax(0,1fr) auto 38px}
.md .weak .row{grid-template-columns:minmax(0,1fr) auto 36px}
.md .papers .row{grid-template-columns:42px minmax(0,1fr) 92px;padding:6px 0}
.md .papers .row:hover b{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:600;line-height:1.5}
.md .off .nm{color:var(--ink3);font-weight:400}
.md .open:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .r{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink2);white-space:nowrap;font-size:15px}
.md .act{font-weight:700;text-align:right;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen);font-size:15px}
.md .act.quiet{font-weight:400;color:var(--ink2)}
.md .rows.all{max-height:170px;overflow-y:auto;padding-right:10px}
.md .none{margin:0;color:var(--ink2)}
.md .more{margin-top:4px;font-size:15px}
.md .q{font-size:17px;line-height:1.45;margin:0 0 6px;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}
.md .q.whole{display:block;max-height:99px;overflow-y:auto}
.md .src{font-size:15px;color:var(--ink3);margin:0 0 12px}
.md .src .alt{margin-left:12px}
.md .leg{display:flex;gap:18px;font-size:15px;color:var(--ink3);margin-top:8px}
.md .leg i{display:inline-block;width:12px;height:8px;border-radius:2px;margin-right:7px}
.md .road p{margin:0 0 8px;color:var(--ink2)}
.md .road p b{color:var(--ink);font-weight:700}
.md .cal{display:grid;grid-template-columns:34px repeat(8,17px) 1fr;grid-auto-rows:17px;gap:3px;font-size:14px;color:var(--ink3);align-items:center;margin-top:10px}
.md .cal .c{width:17px;height:17px;border-radius:3px;background:var(--track)}
.md .cal p{grid-column:10;grid-row:1/8;align-self:end;margin:0 0 0 14px;color:var(--ink2);font-size:15px;line-height:1.4}
.md .l0{background:var(--track)!important}
.md .l1{background:color-mix(in srgb,var(--strong) 30%,var(--track))!important}
.md .l2{background:color-mix(in srgb,var(--strong) 58%,var(--track))!important}
.md .l3{background:var(--strong)!important}
.md .wait{padding:60px 0;color:var(--ink2)}
.md-head{display:flex;align-items:center;gap:18px;padding:0 0 16px}
.md-head .go+.alt{margin-left:0}
.md-head .facts{margin:0;flex:1;text-align:right;color:var(--ink3);font-size:15px}
.md-head .reset{font-size:15px}
.md .tier{display:grid;grid-template-columns:26px 54px 26px;align-items:center;text-align:center;font-size:15px;color:var(--ink2)}
.md .tier button{width:26px;height:28px;text-align:center;color:var(--ink2);border-radius:5px;line-height:1}
.md .tier button:hover:not(:disabled){background:var(--track);color:var(--ink)}
.md .tier button:disabled{opacity:.25;cursor:default}
.md .t-must{color:var(--ink);font-weight:700}
.md .t-light{color:var(--ink3)}
@media(max-width:900px){
.md main{padding:20px 18px 30px}
.md .focus,.md .three{grid-template-columns:minmax(0,1fr);gap:24px}
.md h2{font-size:34px}
}
@media(max-width:520px){
.md-head{flex-wrap:wrap;gap:8px 18px}
.md-head .facts{display:none}
.md-head .facts+*,.md-head .tier{margin-left:auto}
}
`;
