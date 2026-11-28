import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const timing = JSON.parse(readFileSync(join(root, "scripts/timing.json"), "utf8"));
const scenes = timing.scenes;
const outDir = join(root, "compositions", "scenes");
mkdirSync(outDir, { recursive: true });

// Each scene is driven by the real console capture, the verified on-chain
// values from the completed run, and the narration segment at the same index.
const META = [
  {
    img: "01-header.png",
    eyebrow: "THE CLAIM · OPENING",
    title: "AI authors. Reactive enforces.",
    button: "Thesis → cited basket → sealed rules",
    bullets: [
      "The AI may write the mandate, but it never enforces it.",
      "A human reviews, edits, and seals the rules on-chain.",
      "Now I press every button in the real console, in order.",
    ],
    chips: ["AGENT AWAKE", "VAULT PAUSED"],
    hash: "",
  },
  {
    img: "02-header-connect.png",
    eyebrow: "STEP 01 · CONNECT WALLET",
    title: "Connect wallet",
    button: "Connect wallet",
    bullets: [
      "This capture harness has no injected MetaMask.",
      "A temporary local signer relay signs with Foundry.",
      "The address becomes the owner signer for approval and re-arm.",
    ],
    chips: ["TESTNET RELAY", "OWNER SIGNER"],
    hash: "",
  },
  {
    img: "02-forge.png",
    eyebrow: "STEP 02 · AUTHOR",
    title: "Forge proposal",
    button: "Forge proposal",
    bullets: [
      "The thesis goes to the authoring API.",
      "A deterministic author ranks the three supplied legs.",
      "No research key, so citations stay illustrative fixtures.",
      "Out comes weights, exit rules, and an evidence hash.",
    ],
    chips: ["ILLUSTRATIVE FIXTURES", "EVIDENCE HASH"],
    hash: "fresh proposal hash 0x841858dd2e…17d9",
  },
  {
    img: "03-rules.png",
    eyebrow: "STEP 03 · HUMAN REVIEW",
    title: "Review and edit",
    button: "Weights + exit-rule inputs",
    bullets: [
      "Weights: ETH 3391 · LINK 3297 · TAO 3312 bps.",
      "Drift 800 · drawdown 1500 · position 5000 bps.",
      "Every weight and every limit is editable before signing.",
      "The human decides what the contract will enforce.",
    ],
    chips: ["EDITABLE", "HUMAN DECISION"],
    hash: "",
  },
  {
    img: "04-evidence.png",
    eyebrow: "STEP 04 · APPROVAL",
    title: "Approve and seal",
    button: "Approve mandate",
    bullets: [
      "One signed transaction on Lasna seals it all.",
      "Weights, limits, and evidence hash are sealed together.",
      "The proof trail records approval; the mandate is sealed.",
      "The AI has no pause and no resume authority.",
    ],
    chips: ["LASNA 5318007", "MANDATE SEALED"],
    hash: "approved evidence 0x1841858d…4917d9",
  },
  {
    img: "12-asleep-switches.png",
    eyebrow: "STEP 05 · THE OFF SWITCH",
    title: "Sleep the agent",
    button: "Sleep the agent  →  Wake agent",
    bullets: [
      "The local agent API flips into a hard offline state.",
      "A new proposal call now returns 503 agent_offline.",
      "Lasna mandate state is untouched by the sleep.",
      "The AI was never in the enforcement path.",
    ],
    chips: ["AGENT ASLEEP", "503 agent_offline"],
    hash: 'POST /api/mandate → {"error":"agent_offline","message":"No proposal can be generated."}',
  },
  {
    img: "06-switches.png",
    eyebrow: "STEP 06 · ORIGIN EVENT",
    title: "Simulate 36% crash",
    button: "Simulate 36% crash",
    bullets: [
      "Emits a Uniswap-V2 Sync(uint112,uint112) on Sepolia.",
      "A mock pair moves; no trade and no real market.",
      "ETH leg falls 36%; its basket weight is about 33.91%.",
      "Basket NAV drops roughly 12.2%.",
    ],
    chips: ["SEPOLIA 11155111", "SYNC EVENT"],
    hash: "origin 0x418faf63…ead7ef",
  },
  {
    img: "05-status.png",
    eyebrow: "STEP 07 · ENFORCEMENT",
    title: "Reactive recomputes",
    button: "react() on Lasna",
    bullets: [
      "NAV 8779 bps · drawdown 1220 bps, under 1500.",
      "Drift 918 bps, over the 800 bps limit — the breach.",
      "Position 3772 bps, under 5000.",
      "The contract follows the human's numbers exactly.",
    ],
    chips: ["DRIFT BREACH", "LASNA 5318007"],
    hash: "breach 0xd5d76a95…d6c6b",
  },
  {
    img: "07-proof.png",
    eyebrow: "STEP 08 · CROSS-CHAIN CALLBACK",
    title: "Callback pauses the vault",
    button: "authenticated callback → pause()",
    bullets: [
      "Lasna requests an authenticated callback on breach.",
      "extraGas 150000 covers the callback proxy overhead.",
      "The demo vault gate closes on Sepolia.",
      "Proof trail: origin → reaction → callback.",
    ],
    chips: ["3 RECEIPTS", "VAULT PAUSED"],
    hash: "pause 0x049a66f1…b645",
  },
  {
    img: "10-status-result.png",
    eyebrow: "STEP 09 · RESULT",
    title: "Inspect the state",
    button: "Vault state panel",
    bullets: [
      "Vault gate paused; pause count is one.",
      "Last NAV, drawdown, drift, and position are retained.",
      "The agent is still asleep — never woken to enforce.",
      "Only the human owner can resume the gates.",
    ],
    chips: ["PAUSED ×1", "AGENT ASLEEP"],
    hash: "NAV 8779 · DD 1220 · drift 918 · position 3772",
  },
  {
    img: "08-why.png",
    eyebrow: "STEP 10 · HUMAN RECOVERY",
    title: "Re-arm both gates",
    button: "Re-arm both gates",
    bullets: [
      "Owner-only resume on mandate and on vault.",
      "The human reviews the breach and decides to re-arm.",
      "The agent cannot unpause what it never controlled.",
      "Deterministic enforcement, human recovery.",
    ],
    chips: ["OWNER ONLY", "HUMAN DECISION"],
    hash: "",
  },
  {
    img: "09-footer.png",
    eyebrow: "CLOSE · WHAT TO REMEMBER",
    title: "AI authors. Human approves. Reactive enforces.",
    button: "The whole loop, in one line",
    bullets: [
      "Testnet fixture · illustrative citations · no real trades.",
      "Pause only closes a demo vault gate.",
      "The short proof reel carries the same three hashes.",
      "This long demo shows what every button click does.",
    ],
    chips: ["SEPOLIA → LASNA", "NO REAL TRADES"],
    hash: "",
  },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const SCENE_CSS = `
        #root { position:absolute; inset:0; width:100%; height:100%; overflow:hidden; background:#0e1116; color:#e9e6dd; font-family:ui-sans-serif, system-ui, sans-serif; }
        .scene-wash { position:absolute; inset:0; background-image:linear-gradient(rgba(232,230,223,0.035) 1px, transparent 1px),linear-gradient(90deg,rgba(232,230,223,0.035) 1px, transparent 1px); background-size:64px 64px; }
        .scene-wash:after { content:""; position:absolute; inset:0; background:radial-gradient(ellipse at 30% 40%, rgba(130,174,199,0.08), transparent 65%); }
        .browser { position:absolute; left:56px; top:118px; width:1176px; }
        .chrome { height:40px; display:flex; align-items:center; gap:8px; padding:0 16px; background:#1a1f27; border:1px solid rgba(232,230,223,0.18); border-bottom:none; border-radius:10px 10px 0 0; }
        .dot { width:10px; height:10px; border-radius:50%; background:#39414d; }
        .chrome-url { margin-left:14px; font:13px/1 ui-monospace, SFMono-Regular, monospace; color:#8b877c; }
        .screen { position:relative; width:1176px; height:860px; overflow:hidden; border:1px solid rgba(232,230,223,0.18); border-radius:0 0 10px 10px; background:#0e1116; }
        .screen img { display:block; width:100%; height:100%; object-fit:cover; }
        .screen-scan { position:absolute; inset:0; box-shadow:inset 0 0 0 1px rgba(232,230,223,0.05), inset 0 0 80px rgba(0,0,0,0.35); }
        .panel { position:absolute; left:1276px; top:132px; width:588px; bottom:88px; display:flex; flex-direction:column; }
        .eyebrow { font:600 15px/1 ui-monospace, SFMono-Regular, monospace; letter-spacing:0.2em; color:#c9a86a; }
        .title { margin-top:20px; font-size:48px; line-height:1.08; font-weight:600; letter-spacing:-0.03em; color:#e9e6dd; max-width:560px; }
        .button-card { position:relative; margin-top:28px; padding:16px 18px; border:1px solid rgba(130,174,199,0.55); border-radius:8px; background:#16242c; display:flex; align-items:center; gap:16px; }
        .click-label { font:600 12px/1 ui-monospace, SFMono-Regular, monospace; letter-spacing:0.16em; color:#82aec7; }
        .button-text { font-size:21px; line-height:1.2; color:#e9e6dd; font-weight:500; }
        .click-ring { position:absolute; left:50%; top:50%; width:36px; height:36px; margin-left:-18px; margin-top:-18px; border:2px solid #c9a86a; border-radius:50%; }
        .rule { height:1px; background:rgba(232,230,223,0.18); margin:26px 0 22px; }
        .bullets { display:flex; flex-direction:column; gap:15px; }
        .bullet { display:flex; gap:12px; align-items:flex-start; font-size:20px; line-height:1.4; color:#ada89b; }
        .marker { flex:0 0 7px; width:7px; height:7px; margin-top:10px; background:#c9a86a; }
        .spacer { flex:1 1 auto; min-height:12px; }
        .chips { display:flex; flex-wrap:wrap; gap:8px; }
        .chip { padding:7px 11px; border:1px solid rgba(232,230,223,0.18); border-radius:5px; font:600 13px/1 ui-monospace, SFMono-Regular, monospace; letter-spacing:0.08em; color:#e9e6dd; background:rgba(20,24,31,0.85); }
        .hash { margin-top:14px; font:14px/1.45 ui-monospace, SFMono-Regular, monospace; color:#82aec7; word-break:break-all; }
        .scene-count { position:absolute; right:56px; bottom:34px; font:600 13px/1 ui-monospace, SFMono-Regular, monospace; letter-spacing:0.18em; color:#8b877c; }
`;

const tweenBlock = `
      tl.fromTo(".eyebrow", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 0.2);
      tl.fromTo(".title", { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: "power3.out" }, 0.45);
      tl.fromTo(".browser", { opacity: 0, scale: 0.985 }, { opacity: 1, scale: 1, duration: 0.7, ease: "power2.out" }, 0.3);
      tl.fromTo(".button-card", { opacity: 0, x: 18 }, { opacity: 1, x: 0, duration: 0.5, ease: "power2.out" }, 1.1);
      tl.fromTo(".click-ring", { scale: 0.6, opacity: 0.9 }, { scale: 1.9, opacity: 0, duration: 0.85, ease: "power2.out" }, 1.75);
      tl.to(".button-card", { scale: 0.97, duration: 0.12, yoyo: true, repeat: 1, ease: "power2.inOut" }, 1.75);
      tl.fromTo(".bullet", { opacity: 0, x: 14 }, { opacity: 1, x: 0, duration: 0.45, stagger: 0.18, ease: "power2.out" }, 2.2);
      tl.fromTo(".chip", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.12, ease: "power2.out" }, 3.0);
`;

for (let i = 0; i < scenes.length; i += 1) {
  const scene = scenes[i];
  const meta = META[i];
  const n = String(i + 1).padStart(2, "0");
  const id = `scene-${n}`;
  const bullets = meta.bullets.map((b) => `<div class="bullet"><span class="marker"></span><span>${esc(b)}</span></div>`).join("\n        ");
  const chips = meta.chips.map((c) => `<span class="chip">${esc(c)}</span>`).join("\n        ");
  const hash = meta.hash ? `<div class="hash">${esc(meta.hash)}</div>` : "";

  const file = `<!doctype html>
<html lang="en">
  <head><meta charset="UTF-8" /><title>${id}.html</title></head>
  <body>
    <template>
      <style>${SCENE_CSS}
      </style>
      <div id="root" data-composition-id="${id}" data-width="1920" data-height="1080" data-duration="${scene.duration}">
        <div class="scene-wash"></div>
        <div class="browser">
          <div class="chrome">
            <span class="dot"></span><span class="dot"></span><span class="dot"></span>
            <span class="chrome-url">localhost:3000 — MandateForge console</span>
          </div>
          <div class="screen">
            <img src="capture/${meta.img}" alt="Real MandateForge console capture: ${esc(meta.eyebrow)}" />
            <div class="screen-scan"></div>
          </div>
        </div>
        <div class="panel">
          <div class="eyebrow">${esc(meta.eyebrow)}</div>
          <h2 class="title">${esc(meta.title)}</h2>
          <div class="button-card">
            <span class="click-label">CLICK</span>
            <span class="button-text">${esc(meta.button)}</span>
            <span class="click-ring"></span>
          </div>
          <div class="rule"></div>
          <div class="bullets">
        ${bullets}
          </div>
          <div class="spacer"></div>
          <div class="chips">
        ${chips}
          </div>
          ${hash}
        </div>
        <div class="scene-count">${n} / 12</div>
      </div>
      <script>
        const tl = gsap.timeline({ paused: true });
${tweenBlock}
        window.__timelines = window.__timelines || {};
        window.__timelines["${id}"] = tl;
      </script>
    </template>
  </body>
</html>
`;
  writeFileSync(join(outDir, `${n}.html`), file);
}

const hosts = scenes
  .map((scene, i) => {
    const n = String(i + 1).padStart(2, "0");
    return `      <div
        id="host-${n}"
        data-composition-id="scene-${n}"
        data-composition-src="compositions/scenes/${n}.html"
        data-start="${scene.start}"
        data-duration="${scene.duration}"
        data-track-index="${i % 2}"
      ></div>`;
  })
  .join("\n");

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1920, height=1080" />
    <title>MandateForge — Long Demo</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
    <style>
      * { margin:0; padding:0; box-sizing:border-box; }
      html, body { width:1920px; height:1080px; overflow:hidden; background:#0e1116; }
      #root { position:relative; width:100%; height:100%; overflow:hidden; background:#0e1116; font-family:ui-sans-serif, system-ui, sans-serif; }
      .masthead { position:absolute; top:34px; left:56px; right:56px; display:flex; justify-content:space-between; align-items:baseline; font:600 14px/1 ui-monospace, SFMono-Regular, monospace; letter-spacing:0.18em; color:#8b877c; z-index:40; }
      .masthead b { color:#c9a86a; font-weight:600; }
      .progress { position:absolute; left:0; top:0; height:3px; width:100%; z-index:50; background:#c9a86a; transform-origin:left center; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${timing.duration}" data-width="1920" data-height="1080">
      <div class="progress" id="progress"></div>
      <div class="masthead"><span><b>MANDATEFORGE</b> &nbsp;·&nbsp; LONG DEMO</span><span>SEPOLIA → LASNA → SEPOLIA</span></div>

${hosts}

      <audio id="narration" src="audio/narration.wav" data-start="0" data-duration="${timing.duration}" data-track-index="10" data-volume="1"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      var tl = gsap.timeline({ paused: true });
      tl.fromTo("#progress", { scaleX: 0 }, { scaleX: 1, duration: ${timing.duration}, ease: "none" }, 0);
      tl.to({}, { duration: ${timing.duration} }, 0);
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;

writeFileSync(join(root, "index.html"), html);
console.log(`Wrote index.html + ${scenes.length} scene sub-compositions — ${timing.duration}s`);
