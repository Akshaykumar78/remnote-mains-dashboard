import { PAPER } from '../lib/look';

const four = (c: string[]) => c.map((x, i) => `--g${i}:${x}`).join(';');
/** Forgot, Partial, Effort, Easy: orange for the misses, blue for the hits, told apart by brightness as well. */
const LIGHT4 = four(['#8f3f04', '#b97636', '#6685c4', '#244a91']);
const DARK4 = four(['#e8a46c', '#9c6a42', '#5b78ab', '#8fb3ee']);

/** Low glare: one bright thing on the page, everything else steps down in brightness, never in colour alone. */
export const STYLE = `
.md{--paper:${PAPER.light};--ink:#1a1a1a;--ink2:#4a4a4a;--ink3:#6b665e;--rule:#ddd3bd;--track:#e6dece;--seen:#8a8378;--strong:#1a1a1a;--mark:rgba(246,222,160,.6);--btn:#1a1a1a;--btnt:#faf6ef;--strip:#f1e9da;--font:Charter,"Iowan Old Style",Georgia,serif;${LIGHT4};font:16px/1.45 var(--font);color:var(--ink)}
.dark .md{--paper:${PAPER.dark};--ink:#ece7df;--ink2:#c4bdb2;--ink3:#a39d93;--rule:rgba(255,236,210,.13);--track:#38342f;--seen:#857d72;--strong:#ece7df;--mark:rgba(120,215,190,.17);--btn:#ddd6cb;--btnt:#211f1c;--strip:#2b2825;--font:"Atkinson Hyperlegible Next",Inter,system-ui,sans-serif;${DARK4}}
.md *{box-sizing:border-box}
.md button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left}
.md button:focus-visible{outline:2px solid var(--ink);outline-offset:3px;border-radius:4px}
.md section{min-width:0}
.md h1{font-size:20px;line-height:1.3;margin:0;font-weight:700}
.md h2{font-size:42px;line-height:1.12;margin:0 0 8px;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.md h2 span{background:linear-gradient(transparent 62%,var(--mark) 62%);-webkit-box-decoration-break:clone;box-decoration-break:clone}
.md h3{font-size:18px;line-height:1.3;margin:0;font-weight:700}
.md .go{background:var(--btn);color:var(--btnt);font-weight:700;padding:11px 22px;border-radius:8px;font-size:17px}
.md .alt{color:var(--ink2);text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--rule)}
.md .bar{display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;background:var(--track)}
.md .bar i{display:block;height:100%}
.md .st{border:1px solid color-mix(in srgb,var(--ink3) 60%,transparent);border-radius:7px;padding:3px 0;width:62px;text-align:center;font-size:15px;font-weight:600}
.md .st:hover{background:var(--track)}
.md .st.first{background:var(--btn);color:var(--btnt);border-color:transparent}
.md .st.wide{width:auto;padding:3px 12px}
.md .n{font-variant-numeric:tabular-nums;color:var(--ink2);text-align:right}

.md-page{background:var(--paper);height:100vh;display:flex;flex-direction:column;container-type:inline-size;overflow:hidden}
.md .home{width:100%;max-width:1120px;margin:0 auto;padding:22px 40px 18px;overflow-y:auto;scrollbar-width:none}
.md .wait{padding:60px 0;color:var(--ink2)}
.md .top{display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.md .left{color:var(--ink2)}
.md .focus{padding:14px 0 24px;display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:40px;align-items:end}
.md .why{color:var(--ink2);margin:0 0 2px}
.md .facts{margin:0 0 18px;color:var(--ink2);font-size:17px}
.md .day b{font-size:19px;font-weight:700}
.md .day p{margin:8px 0 0;color:var(--ink3);font-size:15px}
.md .day .bar{margin-top:8px}
.md .day .bar i{background:var(--strong)}
.md .seg{display:flex;gap:2px;background:var(--track);border-radius:8px;padding:2px;margin-top:12px}
.md .seg button{flex:1;padding:6px 4px;border-radius:6px;font-size:15px;text-align:center;color:var(--ink2);white-space:nowrap}
.md .seg button[aria-pressed=true]{background:var(--paper);color:var(--ink);font-weight:600}
.md .five{border-top:1px solid var(--rule);padding:16px 0 12px;display:grid;grid-template-columns:42px minmax(0,1fr) repeat(4,78px) 86px;gap:0 16px;align-items:center}
.md .five h3{grid-column:1/3;margin:0 0 4px}
.md .duo{font-size:15px;color:var(--ink2);text-align:right;white-space:nowrap;margin-bottom:4px}
.md .hd i{display:inline-block;width:12px;height:8px;border-radius:2px;margin-right:7px;background:var(--c)}
.md .gs{font-weight:700}
.md .gs:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .cell{justify-self:end;font-variant-numeric:tabular-nums;font-size:17px;line-height:24px;margin:5px 0;color:var(--ink3)}
.md button.cell{color:var(--ink);font-weight:700;text-align:right;text-decoration:underline;text-underline-offset:5px;text-decoration-color:var(--seen);padding:0 0 0 24px;margin:5px 0}
.md button.cell:hover{text-decoration-thickness:2px;text-decoration-color:var(--ink)}
.md .aw{border-top:1px solid var(--rule);padding:14px 0}
.md .awh{display:flex;align-items:baseline;gap:18px;margin-bottom:6px}
.md .awh span{color:var(--ink2);font-size:16px}
.md .awh .act{margin-left:auto;font-size:17px;font-weight:700;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .ten{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(5,auto);grid-auto-flow:column;gap:0 40px}
.md .ten button{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:0 8px;align-items:baseline;padding:3px 0;font-size:16px;line-height:23px}
.md .ten .no{color:var(--ink3);font-variant-numeric:tabular-nums}
.md .ten .qq{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.md .ten button:hover .qq{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .ten .pm{color:var(--ink3);font-size:15px;white-space:nowrap}
.md .ten .ok{color:var(--ink3)}
.md .heat{border-top:1px solid var(--rule);padding:14px 0 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 40px}
.md .hm{display:grid;grid-template-columns:34px repeat(var(--weeks),minmax(0,1fr));grid-auto-rows:12px;gap:3px;font-size:13px;line-height:12px;color:var(--ink3);margin-top:8px}
.md .hm i{border-radius:2.5px;background:var(--track)}
.md .hm .to{opacity:.42}
.md .hm .x{outline:1.5px solid var(--ink2);outline-offset:-1.5px}
.md .hm .m{white-space:nowrap}
.md .hm .l1{background:color-mix(in srgb,var(--strong) 30%,var(--track))}
.md .hm .l2{background:color-mix(in srgb,var(--strong) 58%,var(--track))}
.md .hm .l3{background:var(--strong)}

.md .line{height:3px;background:var(--track);flex:none}
.md .line i{display:block;height:100%;background:var(--seen);transition:width .15s}
.md .ptop{display:flex;align-items:baseline;gap:14px;padding:13px 34px 11px;font-size:17px;color:var(--ink2);flex:none}
.md .ptop b{color:var(--ink)}
.md .ptop .on{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}
.md .ptop .ct{font-variant-numeric:tabular-nums;white-space:nowrap}
.md .queue{flex:1;min-height:0;overflow:hidden}
.md .body{flex:1;overflow-y:auto;min-height:0;scrollbar-width:thin;scrollbar-color:var(--track) transparent}
.md .in{width:min(800px,100% - 56px);margin:0 auto;padding:34px 0 40px}
.md .in h2{font-size:23px;line-height:1.4;letter-spacing:0;margin:0}
.md .in .src{font-size:17px;color:var(--ink3);margin:14px 0 0}
.md .one{display:flex;gap:20px;align-items:baseline;margin-top:30px}
@container(max-width:760px){
.md .home{padding:14px 24px 8px}
.md .focus{grid-template-columns:minmax(0,1fr);gap:12px;padding:8px 0 14px}
.md .facts{margin-bottom:14px}
.md .day p,.md .heat,.md .five .bar{display:none}
.md .seg{margin-top:9px}
.md h2{font-size:32px}
.md .five{grid-template-columns:42px repeat(5,minmax(0,1fr));gap:0 8px;padding:10px 0 8px}
.md .five h3{grid-column:1/-1}
.md .five .hd.f{grid-column:2}
.md .cell,.md button.cell{margin:3px 0}
.md .aw{padding:10px 0 0}
.md .ten{grid-template-columns:minmax(0,1fr);grid-template-rows:none;grid-auto-flow:row}
.md .ten button{line-height:21px;padding:2px 0}
}

.md-gs{container-type:inline-size}
.md .title{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:40px;align-items:end;padding:0 0 18px}
.md .title h2{margin:0}
.md .key{display:flex;justify-content:space-between}
.md .key i{display:inline-block;width:10px;height:8px;border-radius:2px;margin-right:6px}
.md .sj{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,4.34fr);gap:0 24px;border-top:1px solid var(--rule);padding:13px 0}
.md .gs-page h3{line-height:22px;text-wrap:balance}
.md .sjn p{display:flex;gap:16px;margin:0;color:var(--ink2);font-size:16px;line-height:24px}
.md .act{color:var(--ink);font-weight:700;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .act:hover{text-decoration-color:var(--ink)}
.md .heads{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;align-content:start}
.md .headcell{border-radius:8px;background:var(--strip);align-self:start}
.md .picks{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:2px 6px 6px}
.md .picks button{padding:6px 4px;border-radius:6px;text-align:center;font-size:15.5px;line-height:20px;font-weight:700;color:var(--ink);background:var(--track)}
.md .picks button:hover{box-shadow:inset 0 0 0 1px var(--ink3)}
.md .strip{width:100%;color:var(--ink);--fill:var(--mark);display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:9px 10px;border-radius:8px;font-size:15.5px;line-height:20px;background:linear-gradient(90deg,var(--fill) var(--p),transparent 0),var(--strip)}
.md .strip .k{color:var(--ink3);font-variant-numeric:tabular-nums;white-space:nowrap;font-size:15px}
.md .strip.begun .k{color:var(--ink);font-weight:600}
.md .strip.ok .k{color:var(--ink)}
.md .strip:hover{box-shadow:inset 0 0 0 1px var(--ink3)}
.md .strip:focus-visible{outline-offset:-2px}
@container(max-width:760px){
.md .title{grid-template-columns:minmax(0,1fr);gap:8px;padding-bottom:14px}
.md .title .day p{display:flex}
.md .sj{grid-template-columns:minmax(0,1fr);gap:8px 0}
.md .heads{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))}
}
`;
