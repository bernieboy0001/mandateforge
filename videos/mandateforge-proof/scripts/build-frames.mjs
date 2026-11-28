import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const outDir = join(root, "compositions", "frames");
await mkdir(outDir, { recursive: true });

const frames = [
  {
    id: "01-claim",
    file: "01-claim.html",
    cream: true,
    markup: `
      <div class="wm">MANDATEFORGE · PROOF REEL</div>
      <div id="f1-status" class="chip">agent: <b>SLEEPING</b></div>
      <div id="f1-hero" class="hero">
        <div id="f1-l1" class="quiet">THE AGENT IS ASLEEP</div>
        <div id="f1-l2" class="voltage">THE VAULT STILL PAUSES</div>
      </div>
      <div id="f1-rail" class="rail">
        <div><span>ORIGIN</span><code>0x418faf63…ead7ef</code></div>
        <div><span>ENFORCER</span><code>0xd5d76a95…d6c6b</code></div>
        <div><span>DESTINATION</span><code>0x049a66f1…b645</code></div>
      </div>`,
    tweens: `
      tl.fromTo("#f1-status", { opacity: 0, y: -24 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 0.1);
      tl.fromTo("#f1-l1", { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 1.6);
      tl.fromTo("#f1-l2", { opacity: 0, y: 44 }, { opacity: 1, y: 0, duration: 1.0, ease: "power3.out" }, 2.35);
      tl.fromTo("#f1-rail > div", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.55, stagger: 0.22, ease: "power3.out" }, 4.2);`,
  },
  {
    id: "02-approve",
    file: "02-approve.html",
    cream: true,
    markup: `
      <div id="f2-kicker" class="chip">HUMAN APPROVES · ON-CHAIN</div>
      <div id="f2-sig" class="sig">approved by the human operator <span>✱</span></div>
      <div id="f2-bars" class="bars">
        <div class="bar-row"><span>ETH</span><i style="width:33.91%"></i><b>33.91%</b></div>
        <div class="bar-row"><span>LINK</span><i style="width:32.97%"></i><b>32.97%</b></div>
        <div class="bar-row"><span>TAO</span><i style="width:33.12%"></i><b>33.12%</b></div>
        <div id="f2-sum" class="sum">Σ 10,000 bps</div>
      </div>
      <div id="f2-rules" class="rules">
        <div><span>max drift</span><b>800 bps</b></div>
        <div><span>max drawdown</span><b>1500 bps</b></div>
        <div><span>max position</span><b>5000 bps</b></div>
        <code>evidence 0x1841858d…4917d9</code>
      </div>`,
    tweens: `
      tl.fromTo("#f2-kicker", { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out" }, 0.1);
      tl.fromTo("#f2-sig", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 0.5);
      tl.fromTo("#f2-bars .bar-row", { opacity: 0, x: -40 }, { opacity: 1, x: 0, duration: 0.7, stagger: 0.3, ease: "power3.out" }, 2.0);
      tl.fromTo("#f2-sum", { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.6, ease: "power3.out" }, 3.6);
      tl.fromTo("#f2-rules > div, #f2-rules > code", { opacity: 0, x: 34 }, { opacity: 1, x: 0, duration: 0.55, stagger: 0.24, ease: "power3.out" }, 4.6);`,
  },
  {
    id: "03-sleep",
    file: "03-sleep.html",
    cream: false,
    markup: `
      <div id="f3-card" class="terminal">
        <div class="term-title">POST /api/mandate</div>
        <div id="f3-code" class="term-code"><span class="red">503</span>  agent_offline<br/></div>
        <div id="f3-msg" class="term-msg">"The mandate agent is offline.<br/>No proposal can be generated."</div>
      </div>
      <div id="f3-path" class="path">
        <div id="f3-author" class="node dim">AUTHOR<br/><small>agent</small></div>
        <div id="f3-arrow1" class="arrow">──</div>
        <div id="f3-react" class="node live">REACT<br/><small>Lasna</small></div>
        <div id="f3-arrow2" class="arrow">──▶</div>
        <div id="f3-vault" class="node live">VAULT<br/><small>Sepolia</small></div>
      </div>
      <div id="f3-caption" class="caption">No new proposal. Enforcement unchanged.</div>`,
    tweens: `
      tl.fromTo("#f3-card", { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 0.1);
      tl.fromTo("#f3-code", { opacity: 0, x: -18 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out" }, 0.8);
      tl.fromTo("#f3-msg", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 1.35);
      tl.fromTo("#f3-react, #f3-vault, #f3-arrow2", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.18, ease: "power3.out" }, 2.2);
      tl.to("#f3-author", { opacity: 0.22, duration: 0.8, ease: "power2.inOut" }, 2.4);
      tl.fromTo("#f3-caption", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: "power3.out" }, 4.8);`,
  },
  {
    id: "04-crash",
    file: "04-crash.html",
    cream: false,
    markup: `
      <div id="f4-label" class="chip">ETH MOCK FEED · Sync(uint112,uint112)</div>
      <svg id="f4-chart" viewBox="0 0 1500 520" preserveAspectRatio="none">
        <path id="f4-flat" d="M 40 190 L 700 190" class="flat" />
        <path id="f4-drop" d="M 700 190 L 980 420 L 1460 430" class="drop" />
        <text id="f4-mark" x="1010" y="392" class="mark">−36%</text>
      </svg>
      <div id="f4-log" class="log">tx 0x418faf63…ead7ef · reserve1 2000 → 1280</div>
      <div id="f4-readouts" class="readouts">
        <div><span>NAV</span><b>8779 bps</b></div>
        <div><span>DRAWDOWN</span><b>1220 bps</b></div>
        <div><span>LIMIT</span><b>1500 bps · not breached</b></div>
      </div>`,
    tweens: `
      tl.fromTo("#f4-label", { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.1);
      tl.fromTo("#f4-flat", { strokeDashoffset: 700 }, { strokeDashoffset: 0, duration: 1.0, ease: "power2.out" }, 0.4);
      tl.fromTo("#f4-drop", { strokeDashoffset: 900 }, { strokeDashoffset: 0, duration: 1.2, ease: "power3.in" }, 1.4);
      tl.fromTo("#f4-mark", { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 2.4);
      tl.fromTo("#f4-log", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: "power3.out" }, 2.9);
      tl.fromTo("#f4-readouts > div", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.28, ease: "power3.out" }, 4.2);`,
  },
  {
    id: "05-enforce",
    file: "05-enforce.html",
    cream: true,
    markup: `
      <div id="f5-kicker" class="chip">LASNA · react()</div>
      <div id="f5-flow" class="flow">
        <div id="f5-n1" class="node">SEPOLIA<br/><small>Sync event</small></div>
        <div id="f5-a1" class="arrow">────▶</div>
        <div id="f5-n2" class="node hot">LASNA<br/><small>react()</small></div>
        <div id="f5-a2" class="arrow">────▶</div>
        <div id="f5-n3" class="node">SEPOLIA<br/><small>pause()</small></div>
      </div>
      <div id="f5-events" class="events">
        <div>BreachDetected(kind = Drift)</div>
        <div>CallbackRequested(chain = 11155111)</div>
      </div>
      <div id="f5-stat" class="stat"><span>DRIFT</span><b>918 bps</b><em>&gt; 800 bps limit</em></div>
      <div id="f5-hash" class="hash">tx 0xd5d76a95…d6c6b</div>`,
    tweens: `
      tl.fromTo("#f5-kicker", { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: 0.5, ease: "power3.out" }, 0.1);
      tl.fromTo("#f5-n1, #f5-n2, #f5-n3, #f5-a1, #f5-a2", { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.16, ease: "power3.out" }, 0.6);
      tl.to("#f5-n2", { backgroundColor: "#7A3B2A", color: "#FAF9F5", duration: 0.5, ease: "power2.out" }, 2.0);
      tl.to("#f5-n2 small", { color: "#FAF9F5", duration: 0.5, ease: "power2.out" }, 2.0);
      tl.fromTo("#f5-events > div", { opacity: 0, x: 30 }, { opacity: 1, x: 0, duration: 0.55, stagger: 0.25, ease: "power3.out" }, 2.2);
      tl.fromTo("#f5-stat", { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }, 4.4);
      tl.fromTo("#f5-hash", { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "power2.out" }, 5.6);`,
  },
  {
    id: "06-proof",
    file: "06-proof.html",
    cream: false,
    markup: `
      <div id="f6-gate" class="gate"><span>VAULT GATE</span><b>PAUSED</b></div>
      <div id="f6-states" class="states">
        <div><span>pauseCount</span><b>1</b></div>
        <div><span>drawdown</span><b>1220 / 1500</b></div>
        <div><span>drift</span><b>918 / 800</b></div>
        <div><span>position</span><b>3772 / 5000</b></div>
      </div>
      <div id="f6-trail" class="trail">
        <div><span>ORIGIN</span><code>0x418faf63…ead7ef</code></div>
        <div><span>ENFORCER</span><code>0xd5d76a95…d6c6b</code></div>
        <div><span>DESTINATION</span><code>0x049a66f1…b645</code></div>
      </div>
      <div id="f6-honesty" class="honesty">testnet fixture · no trades · human re-arms</div>`,
    tweens: `
      tl.fromTo("#f6-gate span", { opacity: 0, y: -18 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.1);
      tl.fromTo("#f6-gate b", { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.7, ease: "back.out(1.6)" }, 0.7);
      tl.fromTo("#f6-states > div", { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.55, stagger: 0.24, ease: "power3.out" }, 2.0);
      tl.fromTo("#f6-trail > div", { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.26, ease: "power3.out" }, 3.6);
      tl.fromTo("#f6-honesty", { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "power2.out" }, 4.6);`,
  },
];

const common = (f) => `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>${f.file}</title></head>
  <body>
    <template>
      <style>
        #root { position:absolute; inset:0; overflow:hidden; font-family:monospace; color:${f.cream ? "#141413" : "#FAF9F5"}; }
        .bg { position:absolute; inset:0; background:${f.cream ? "#FAF9F5" : "#181715"}; }
        .bg:after { content:""; position:absolute; inset:0; background-image:linear-gradient(${f.cream ? "rgba(20,20,19,.055)" : "rgba(250,249,245,.055)"} 1px, transparent 1px),linear-gradient(90deg,${f.cream ? "rgba(20,20,19,.055)" : "rgba(250,249,245,.055)"} 1px, transparent 1px); background-size:80px 80px; }
        .content { position:absolute; inset:0; padding:80px 96px; }
        .wm { position:absolute; top:70px; right:96px; font-size:28px; letter-spacing:.2em; color:#CC785C; }
        .chip { display:inline-block; font-size:24px; letter-spacing:.16em; text-transform:uppercase; color:#CC785C; border:1px solid ${f.cream ? "rgba(20,20,19,.2)" : "rgba(250,249,245,.2)"}; padding:12px 20px; }
        .chip b { color:${f.cream ? "#141413" : "#FAF9F5"}; }
        .hero { position:absolute; top:280px; left:96px; right:96px; font-family:serif; }
        .quiet { font-size:74px; color:${f.cream ? "#6f6d68" : "#88857e"}; margin-bottom:18px; }
        .voltage { font-size:104px; color:#CC785C; line-height:1.02; }
        .rail { position:absolute; left:96px; right:96px; bottom:92px; display:grid; grid-template-columns:repeat(3,1fr); gap:28px; }
        .rail div { border-top:1px solid ${f.cream ? "rgba(20,20,19,.25)" : "rgba(250,249,245,.25)"}; padding-top:18px; }
        .rail span { display:block; font-size:20px; letter-spacing:.18em; opacity:.65; margin-bottom:10px; }
        .rail code, .hash code, .trail code { font-size:23px; }
        .sig { position:absolute; top:210px; left:96px; font-family:serif; font-size:56px; }
        .sig span { color:#CC785C; }
        .bars { position:absolute; top:370px; left:96px; width:980px; }
        .bar-row { display:grid; grid-template-columns:90px 1fr 130px; align-items:center; gap:18px; font-size:30px; margin-bottom:26px; }
        .bar-row i { display:block; height:16px; background:#CC785C; }
        .bar-row b { text-align:right; font-size:26px; }
        .sum { font-family:serif; font-size:52px; color:#CC785C; margin-top:20px; }
        .rules { position:absolute; top:340px; right:96px; width:640px; }
        .rules div { display:flex; justify-content:space-between; border-bottom:1px solid rgba(20,20,19,.18); padding:18px 0; font-size:28px; }
        .rules code { display:block; margin-top:28px; font-size:20px; opacity:.7; }
        .terminal { position:absolute; top:150px; left:96px; width:820px; background:#1F1E1B; border:1px solid rgba(250,249,245,.16); padding:30px 34px; }
        .term-title { font-size:22px; letter-spacing:.14em; opacity:.7; border-bottom:1px solid rgba(250,249,245,.14); padding-bottom:16px; }
        .term-code { font-size:46px; margin-top:28px; }
        .term-code .red { color:#E8A55A; }
        .term-msg { font-size:25px; line-height:1.5; margin-top:18px; opacity:.85; }
        .path { position:absolute; right:80px; top:270px; width:760px; display:flex; align-items:center; justify-content:center; gap:18px; }
        .node { border:1px solid rgba(250,249,245,.22); padding:26px 22px; text-align:center; font-size:28px; min-width:150px; }
        .node small { display:block; font-size:18px; opacity:.6; margin-top:8px; }
        .node.dim { opacity:.22; }
        .node.live { border-color:#5DB8A6; color:#5DB8A6; }
        .arrow { font-size:30px; opacity:.7; }
        .caption { position:absolute; right:80px; bottom:150px; width:760px; text-align:center; font-family:serif; font-size:42px; color:#5DB8A6; }
        #f4-chart { position:absolute; top:250px; left:96px; width:1728px; height:520px; }
        .flat { stroke:#5DB8A6; stroke-width:5; fill:none; stroke-dasharray:700; stroke-dashoffset:700; }
        .drop { stroke:#E8A55A; stroke-width:7; fill:none; stroke-dasharray:900; stroke-dashoffset:900; }
        .mark { fill:#E8A55A; font-family:monospace; font-size:58px; }
        .log { position:absolute; left:96px; bottom:190px; font-size:24px; opacity:.75; }
        .readouts { position:absolute; left:96px; right:96px; bottom:70px; display:grid; grid-template-columns:repeat(3,1fr); gap:30px; }
        .readouts span { display:block; font-size:18px; letter-spacing:.16em; opacity:.6; }
        .readouts b { display:block; font-size:38px; margin-top:8px; }
        .flow { position:absolute; top:300px; left:96px; right:96px; display:flex; align-items:center; justify-content:space-between; }
        .flow .node { color:#141413; border-color:rgba(20,20,19,.28); min-width:230px; }
        .flow .node.hot { color:#141413; }
        .flow .node small { color:#66635e; }
        .flow .arrow { color:#CC785C; font-size:42px; }
        .events { position:absolute; top:520px; left:96px; font-size:25px; }
        .events div { margin-bottom:12px; }
        .stat { position:absolute; right:96px; top:500px; text-align:right; }
        .stat span { display:block; font-size:20px; letter-spacing:.18em; opacity:.6; }
        .stat b { font-family:serif; font-size:92px; color:#CC785C; }
        .stat em { display:block; font-size:24px; }
        .hash { position:absolute; right:96px; bottom:100px; font-size:21px; opacity:.65; }
        .gate { position:absolute; top:250px; left:96px; width:700px; }
        .gate span { display:block; font-size:22px; letter-spacing:.2em; opacity:.6; }
        .gate b { display:block; font-family:serif; font-size:150px; color:#5DB8A6; line-height:1; }
        .states { position:absolute; top:280px; right:96px; width:820px; }
        .states div { display:flex; justify-content:space-between; border-bottom:1px solid rgba(250,249,245,.16); padding:20px 0; font-size:28px; }
        .states b { color:#FAF9F5; }
        .trail { position:absolute; left:96px; right:96px; bottom:150px; display:grid; grid-template-columns:repeat(3,1fr); gap:28px; }
        .trail span { display:block; font-size:18px; letter-spacing:.16em; opacity:.6; margin-bottom:8px; }
        .honesty { position:absolute; left:96px; right:96px; bottom:70px; text-align:center; font-size:22px; color:#CC785C; }
        /* Reading-text floor: every label on this evidence reel stays >=28px. */
        .chip, .rail span, .rail code, .hash code, .trail code, .bar-row b, .rules code,
        .term-title, .term-msg, .node small, .log, .readouts span, .events,
        .stat span, .stat em, .hash, .gate span, .trail span, .honesty { font-size:28px; }
      </style>
      <div id="root" data-composition-id="${f.id}" data-width="1920" data-height="1080" data-duration="7">
        <div id="frame-bg" class="clip bg" data-start="0" data-duration="7"></div>
        <div id="frame-content" class="clip content" data-start="0" data-duration="7">${f.markup}</div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
        ${f.tweens}
        window.__timelines = window.__timelines || {};
        window.__timelines["${f.id}"] = tl;
      </script>
    </template>
  </body>
</html>`;

for (const f of frames) {
  await writeFile(join(outDir, f.file), common(f), "utf8");
  console.log(`wrote ${f.file}`);
}
