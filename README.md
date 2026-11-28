# MandateForge

**AI authors a cited basket and the exact rules that would make you exit or pause. Reactive remembers those rules on-chain and enforces them across chains with no keepers, no bots, and no AI required after approval.**

Built for the Reactive Omni Buildathon (“Reactive Meets AI”). The demo’s central moment is deliberately blunt: **sleep the agent, crash the market, and the destination vault still pauses.**

Repository: https://github.com/bernieboy0001/mandateforge

Live console: https://mandateforge.vercel.app — public, no Vercel login required. The five `NEXT_PUBLIC_*` contract/RPC values are configured in the Vercel project for all environments; the browser still needs an injected wallet for owner-only approve/re-arm transactions.

---

## What exists

```
mandateforge/
├── contracts/                 Foundry project
│   ├── src/
│   │   ├── MockSyncPair.sol   Uniswap-V2-shaped Sync(uint112,uint112) fixture
│   │   ├── MandateReactive.sol Persistent mandate + react() on Lasna
│   │   └── MandateVault.sol    Destination gate, packed into one storage slot
│   ├── test/Mandate.t.sol      9 tests: event → react → callback → pause
│   └── scripts/deploy.ps1      Lasna + Ethereum Sepolia deploy orchestrator
└── app/                       Next.js 16 console
    ├── app/page.tsx           Thesis → proposal → approval → breach → proof
    ├── app/api/agent/         Kill / wake switch for the model
    ├── app/api/mandate/       Proposal author (hard-fails when asleep)
    └── lib/                   ABIs, chain config, research, hook
```

The AI is **only** in the authoring path. It ranks supplied legs and proposes limits from citations. The human signs the basket, rules, and evidence hash together. After that, `MandateReactive.react()` is the entire enforcement path.

---

## Local checks

```powershell
# contracts
$env:PATH = "$env:USERPROFILE\.foundry\bin;$env:PATH"
cd mandateforge\contracts
forge test        # 9 passed, 0 failed
forge build

# app
cd ..\app
npm install
npx tsc --noEmit
npm run build
```

Verified on the final stack: **9/9 Foundry tests passed**, TypeScript clean, production build clean.

---

## Networks

| Role | Chain | Chain ID | RPC | Explorer |
| --- | --- | --- | --- | --- |
| Enforcer | Reactive Lasna | `5318007` | `https://lasna-rpc.rnk.dev/` | `https://lasna.reactscan.net` |
| Origin + destination | Ethereum Sepolia | `11155111` | `https://ethereum-sepolia-rpc.publicnode.com` | `https://sepolia.etherscan.io` |

`MandateReactive` runs on Lasna, but both `originChainId` and `destinationChainId` are Sepolia: the feeds are on Sepolia and the callback returns to Sepolia.

---

## Deployed stack

| Component | Address |
| --- | --- |
| Reactive enforcer (Lasna) | `0x99875866b9642Ad4693580286C7F16d043772bc8` |
| Destination vault (Sepolia) | `0x04371C54613e689B713A20F9F60D6A94a956D9E7` |
| ETH `MockSyncPair` | `0xf525628748Fd1d6718CAf6Bbb1890db8FA4b6827` |
| LINK `MockSyncPair` | `0x14f9Fc657d6Fc28fc595e5141A803b265a79DAC8` |
| TAO `MockSyncPair` | `0x9234303bbF840ab3C37cAB480511896CFd906Ef8` |
| Sepolia callback proxy | `0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4` |
| Lasna system contract | `0x8888888888888888888888888888888888888888` |

Key setup transactions:

| Step | Chain | Transaction |
| --- | --- | --- |
| Vault deployment | Sepolia | `0x781220c8072ad85946045f85409907c3b145fd85e1a125ec3d2462906b66a324` |
| Vault callback funding (`depositTo`) | Sepolia | `0x51d97a952f314a11b9ccdd4e092bc7ec1e8fe38c2b4a119b5b9ca9ecdff044aa` |
| Enforcer callback funding (`depositTo`) | Lasna | `0x347cb0dc35e739eae29548f9228b3e02c5f77042670956a9d8286ca38c51b62c` |
| `setDestination(vault, 11155111)` | Lasna | `0xa295a167db46e44d3a089c8ac398614388ce292d4e7b6b0688059c1c66a527b6` |
| `addFeed` × 3 + `approveMandate` | Lasna | `0x05edbd2b…98130aee`, `0xbe920a07…5b653`, `0xabe8ee33…b8da95`, `0x4b8e6746…f03b1` |

### Callback funding is a ledger, not a balance

Both sides must be funded through the Reactive payment entry point:

- Lasna: `systemContract.depositTo(reactiveAddress)`.
- Sepolia: `callbackProxy.depositTo(vaultAddress)`.

A direct ETH transfer raises the address balance but leaves `reserves(address) == 0`, so validators never deliver the callback. The Sepolia proxy also withholds `extraGas = 150000` and `maxChargeGas = 50000` before forwarding, which is why the final vault packs all gate state into one storage slot: `pause()` is a single `SSTORE` and fits inside the enforcer’s `CALLBACK_GAS = 400000`.

### Deploy

You need a **funded Ethereum Sepolia deployer key**. The script requests 0.1 Sepolia ETH from the official Lasna faucet (0.1 ETH → 10 lREACT) so the deployer can pay for `react()` on Lasna.

```powershell
cd mandateforge\contracts
"DEPLOYER_PRIVATE_KEY=0x..." | Set-Content .env.deploy
.\scripts\deploy.ps1
```

The script builds the contracts, requests lREACT (skip with `SKIP_FAUCET=1`), deploys three feeds, deploys the enforcer on Lasna, funds it via the system contract, deploys the vault pinning the proxy and enforcer, points the enforcer at the vault, funds the vault via the Sepolia proxy, and writes `app/.env.local` plus `scripts/deployment.json`. Deployment order matters: the vault’s `_CALLBACK_SENDER` is immutable.

The browser in this demo has no wallet extension, so a temporary local signer relay stands in for MetaMask. It signs with the deployer key and produces real on-chain transactions; it is a harness, not a production wallet pattern.

Optional app keys (without them, citations are labelled **illustrative fixtures**):

```dotenv
SOSO_API_KEY=...
GEMINI_API_KEY=...   # or GOOGLE_API_KEY / OPENAI_API_KEY
```

---

## Demo run

1. **Author** — Enter a thesis and forge a proposal. The UI shows the cited basket, reasoning, evidence hash, and editable exit rules.
2. **Approve** — Review and edit the weights/rules, then seal the mandate. This is the only moment rules are written. The weights must sum to 10,000 bps.
3. **Kill the agent** — Press **Sleep the agent**. `/api/mandate` now returns `503 {"error":"agent_offline","message":"The mandate agent is offline. No proposal can be generated."}`. No new proposal can be authored.
4. **Break the market** — Press **Simulate 36% crash** (or call `MockSyncPair.setReserves`). The ETH leg emits `Sync`; LINK and TAO do not move.
5. **Watch the proof** — `react()` runs on Lasna, requests a callback, and the authenticated callback flips `paused` on the Sepolia vault. The console fills in all three transaction hashes from logs.

Then, manually:

- Re-arm both gates as the owner (`resumeMandate()` on Lasna, `resume()` on Sepolia).
- Wake the agent and show that nothing about enforcement changed.

### Verified on-chain trail

| Step | Chain | Transaction |
| --- | --- | --- |
| Feed reset to approved baseline | Sepolia | `0x84e9a8c4d96298d559e72e699b63e58738ff9abd00c2912bd5dcf8c12e697c90` |
| Origin `Sync` — ETH −36% | Sepolia | `0x418faf6386e7433653d7a0f7061b13cdbb71ac06f0f5d39ac384ff4534ead7ef` |
| `react()` + `BreachDetected` + `CallbackRequest` | Lasna | `0xd5d76a955f9e573451c40fa300ec72532ce36b33859780182ef359b7976edc6b` |
| `pause()` + `AllocationsPaused` | Sepolia | `0x049a66f192632e969ee2bb55a55b090d4e5cdff8c6ea09cd7b546b3c0aaeb645` |

Observed final state: `vaultPaused = true`, `pauseCount = 1`, NAV `8779` bps, drawdown `1220` bps, drift `918` bps, position `3772` bps.

The UI discovers the Lasna and Sepolia enforcement hashes from event logs, so the trail is real or absent — no placeholder hashes are baked into the page.

### Why this specific breach fired

Approved weights are ETH `33.91%`, LINK `32.97%`, TAO `33.12%`. A 36% shock to only the ETH leg implies a NAV drawdown of `0.36 × 0.3391 = 12.21%` (observed `12.20%` after rounding). That is **below** the 15% drawdown limit, so the pause was triggered by **drift**: the ETH weight fell to roughly `24.2%`, a `9.18%` absolute drift against the `8%` limit. The max single position was `37.72%`, below the 50% limit.

This matters for the thesis: the agent is not needed to notice “the market moved.” The on-chain contract recomputes every subscribed `Sync` and pauses on whichever approved rule breaks first.

### Proof reel

A silent 42-second, 1920×1080 proof reel walks through the claim, human approval, agent sleep, feed crash, Lasna enforcement, and the final vault pause with the verified hashes. The editable HyperFrames project and rendered MP4 live at [`videos/mandateforge-proof/`](videos/mandateforge-proof/) ([`renders/video.mp4`](videos/mandateforge-proof/renders/video.mp4)); all frame content is generated from the verified on-chain trail by `scripts/build-frames.mjs`, and the composition passes `npm run check` with zero errors.

### Long narrated demo

A five-minute, 1920×1080 walkthrough narrated with the local Kokoro `am_michael` voice. It presses through every control in the real console — **Connect wallet**, **Forge proposal**, the weight and rule editors, **Approve mandate**, **Sleep the agent**, the hard `503 agent_offline` response, **Simulate 36% crash**, `react()` on Lasna, the authenticated pause callback on Sepolia, the state panel, and **Re-arm both gates** — and explains the effect of each click. The 12 scenes use real console captures plus the verified hashes from the completed run; the freshly generated illustrative proposal is labelled as such and is never presented as the approved hash. No new on-chain transactions were made for this recording.

The editable project and render live at [`videos/mandateforge-demo/`](videos/mandateforge-demo/) ([`renders/video.mp4`](videos/mandateforge-demo/renders/video.mp4)). Narration is `audio/narration.txt` → `audio/narration.wav` (304.17s); scene boundaries are derived from paragraph word counts and snapped to detected pauses in `scripts/timing.json`; the static composition is generated by `scripts/build-composition.mjs`. `npm run check` passes with zero errors and zero warnings.

---

## Rules enforced

The mandate stores `maxDriftBps`, `maxDrawdownBps`, `maxPositionBps`, `paused`, `version`, `evidenceHash`, and `highWaterMark`. On every subscribed `Sync`, the contract recomputes a weighted NAV from stored entry and last prices, then checks:

- **Drawdown** from the high-water mark (limit: 1500 bps).
- **Drift** from the approved target weights (limit: 800 bps).
- **Largest single position** (limit: 5000 bps).

A breach pauses the mandate locally *before* requesting the callback, so the decision never depends on cross-chain delivery. The vault only accepts `pause()` from the Reactive callback proxy with the pinned reactive sender. `resume()` on the vault and `resumeMandate()` on the enforcer are owner-only, so a human keeps the final re-arm authority.

---

## Honesty notes

- The price feeds are deliberately mock Uniswap-V2-shaped pairs. The event topic and payload are byte-identical to a real `Sync`; the venue is a testnet fixture, not a market.
- With no research key, citations are clearly labelled **illustrative fixtures** and carry no URL. Do not present them as live research.
- The model is given the retrieved evidence and told never to invent a source. If the model call fails, a deterministic author produces the proposal and the UI says so.
- No real trades are placed. “Pause” closes a gate on a demo vault; a human decides whether to re-arm.
- The deployer key used for the testnet demo was pasted into a chat. The local signing key file has been rotated and is git-ignored, but the on-chain owner of the deployed demo contracts remains the exposed address; do not treat these testnet contracts as a production key setup.
- ThesisForge is a separate, already-submitted project and is not part of this build.
