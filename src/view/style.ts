/** Low glare: one bright thing on the page, everything else steps down in brightness, never in colour alone. */
export const STYLE = `
.md{--paper:#faf6ef;--side:#f3ede1;--ink:#1a1a1a;--ink2:#4a4a4a;--ink3:#6b665e;--rule:#ddd3bd;--track:#e6dece;--seen:#8a8378;--strong:#1a1a1a;--mark:rgba(246,222,160,.6);--btn:#1a1a1a;--btnt:#faf6ef;--font:Charter,"Iowan Old Style",Georgia,serif;font:16px/1.45 var(--font);color:var(--ink)}
.dark .md{--paper:#211f1c;--side:#1b1917;--ink:#ece7df;--ink2:#c4bdb2;--ink3:#a39d93;--rule:rgba(255,236,210,.13);--track:#38342f;--seen:#857d72;--strong:#ece7df;--mark:rgba(120,215,190,.17);--btn:#ddd6cb;--btnt:#211f1c;--font:"Atkinson Hyperlegible Next",Inter,system-ui,sans-serif}
.md *{box-sizing:border-box}
.md button{font:inherit;color:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;text-align:left}
.md button:focus-visible{outline:2px solid var(--ink);outline-offset:3px;border-radius:4px}
.md-page{background:var(--paper);min-height:100vh}
.md main{max-width:1020px;margin:0 auto;padding:34px 40px 60px}
.md-head{display:flex;align-items:center;gap:20px;padding:0 0 14px}
.md .top{display:flex;justify-content:space-between;align-items:baseline;gap:20px}
.md h1{font-size:20px;line-height:1.3;margin:0;font-weight:700}
.md .left{color:var(--ink2)}
.md .focus{padding:38px 0 34px;display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:40px;align-items:end}
.md .why{color:var(--ink2);margin:0 0 4px}
.md h2{font-size:46px;line-height:1.1;margin:0 0 10px;font-weight:700;letter-spacing:-.01em;overflow-wrap:anywhere}
.md h2 span{background:linear-gradient(transparent 62%,var(--mark) 62%);-webkit-box-decoration-break:clone;box-decoration-break:clone}
.md .facts{margin:0 0 22px;color:var(--ink2);font-size:17px}
.md .go{background:var(--btn);color:var(--btnt);font-weight:700;padding:11px 22px;border-radius:8px;font-size:17px}
.md .go.small{padding:6px 16px;font-size:16px}
.md .alt{color:var(--ink2);text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--rule)}
.md .go+.alt{margin-left:20px}
.md-head .go+.alt{margin-left:0}
.md .day b{font-size:19px;font-weight:700}
.md .day p{margin:8px 0 0;color:var(--ink3);font-size:15px}
.md .bar{display:flex;gap:2px;height:8px;border-radius:4px;overflow:hidden;background:var(--track)}
.md .bar i{display:block;height:100%}
.md .bar .st{background:var(--strong)}
.md .bar .se{background:var(--seen)}
.md .day .bar{margin-top:8px}
.md .seg{display:flex;gap:2px;background:var(--track);border-radius:8px;padding:2px;margin-top:16px}
.md .seg button{flex:1;padding:6px 4px;border-radius:6px;font-size:15px;text-align:center;color:var(--ink2)}
.md .seg button[aria-pressed=true]{background:var(--paper);color:var(--ink);font-weight:600}
.md section{border-top:1px solid var(--rule);padding:24px 0 30px}
.md h3{font-size:20px;line-height:1.3;margin:0 0 10px;font-weight:700}
.md .row{display:grid;align-items:center;gap:18px;width:100%;padding:9px 0}
.md .m{color:var(--ink3)}
.md .r{text-align:right;font-variant-numeric:tabular-nums;color:var(--ink2);white-space:nowrap}
.md .list .row{grid-template-columns:52px minmax(0,1fr) 190px 64px}
.md .list b{font-weight:700}
.md .list .off,.md .list .off b{color:var(--ink3);font-weight:400}
.md .act{font-weight:700;text-align:right;text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .act.quiet{font-weight:400;color:var(--ink2)}
.md .none{margin:0;color:var(--ink2);max-width:62ch}
.md .more{margin-top:8px}
.md .write p{font-size:19px;line-height:1.5;margin:0 0 6px;max-width:66ch}
.md .write .src{font-size:15px;color:var(--ink3);margin:0 0 16px}
.md .papers .row{grid-template-columns:64px minmax(0,1fr) 170px 84px;padding:9px 12px;margin:0 -12px;width:calc(100% + 24px);border-radius:8px}
.md .papers .row[aria-pressed=true]{background:var(--side)}
.md .papers b{font-weight:700}
.md .papers .row[aria-pressed=true] b::after{content:" ›"}
.md .leg{display:flex;gap:20px;font-size:15px;color:var(--ink3);margin-top:10px}
.md .leg i{display:inline-block;width:12px;height:8px;border-radius:2px;margin-right:7px}
.md .cols .row{grid-template-columns:minmax(0,1fr) 56px 150px 62px 92px 108px;gap:16px}
.md .hd{font-size:15px;color:var(--ink3)}
.md .hd .r{color:var(--ink3)}
.md .sub{border-top:1px solid var(--rule)}
.md .sub>.row b{font-size:17px;font-weight:700}
.md .tp .row{padding:7px 0}
.md .tp .nm{padding-left:22px}
.md .nm{overflow-wrap:anywhere}
.md .fold::before{content:"";display:inline-block;width:8px;height:10px;margin-right:10px;background:var(--ink3);clip-path:polygon(0 0,100% 50%,0 100%)}
.md .fold[aria-expanded=true]::before{transform:rotate(90deg)}
.md .tp .open:hover{text-decoration:underline;text-underline-offset:4px;text-decoration-color:var(--seen)}
.md .cs{display:grid;grid-template-columns:1fr 66px;gap:8px;align-items:center}
.md .cs .bar{height:4px}
.md .tier{display:grid;grid-template-columns:22px 1fr 22px;align-items:center;text-align:center;font-size:15px;color:var(--ink2)}
.md .tier button{width:22px;height:26px;text-align:center;color:var(--ink3);border-radius:5px;line-height:1}
.md .tier button:hover:not(:disabled){background:var(--side);color:var(--ink)}
.md .tier button:disabled{opacity:.25;cursor:default}
.md .t-must{color:var(--ink);font-weight:700}
.md .t-light{color:var(--ink3)}
.md .two{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:56px}
.md .road p{margin:0 0 10px;color:var(--ink2);max-width:52ch}
.md .road p b{color:var(--ink);font-weight:700}
.md .week p{color:var(--ink2);margin:0 0 6px}
.md .cal{display:grid;grid-template-columns:36px repeat(8,24px);grid-auto-rows:24px;gap:4px;font-size:14px;color:var(--ink3);align-items:center}
.md .cal .c{width:24px;height:24px;border-radius:4px;background:var(--track)}
.md .l0{background:var(--track)!important}
.md .l1{background:color-mix(in srgb,var(--strong) 30%,var(--track))!important}
.md .l2{background:color-mix(in srgb,var(--strong) 58%,var(--track))!important}
.md .l3{background:var(--strong)!important}
.md .wait{padding:80px 0;color:var(--ink2)}
@media(max-width:820px){
.md main{padding:24px 18px 40px}
.md .focus,.md .two{grid-template-columns:1fr;gap:26px}
.md h2{font-size:36px}
.md .cols .row{grid-template-columns:minmax(0,1fr) 72px 108px}
.md .h{display:none}
.md .cs{grid-template-columns:1fr}.md .cs .bar{display:none}
.md .list .row{grid-template-columns:44px minmax(0,1fr) auto 48px;gap:12px}
.md .papers .row{grid-template-columns:48px minmax(0,1fr) 128px}
}
`;
