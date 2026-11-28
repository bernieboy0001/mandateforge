---
format: 1920x1080
duration: 42s
message: "With the AI asleep and the ETH feed crashed, Reactive still paused the destination vault on-chain."
arc: Claim → Approval → Sleep → Crash → Enforce → Proof
audience: buildathon judges and technical reviewers
mode: autonomous
music: none
---

## Video direction

Silent, code-editorial proof reel. The camera never wanders; each frame earns attention through staged typography, thin-rule diagrams, and one accent color per state (cyan = approved/live, amber = sleeping, red = breach, green = paused). Framings alternate between centered hero, asymmetric 60/40, split-screen, and full-width strip so no two adjacent frames share a template. Every reveal is paced to the argument, not front-loaded: a status appears, then the claim, then the evidence. Final frame holds the hash trail for reading.

## Frame 1 — Claim

- scene: The agent status dims while the enforcement path stays lit
- duration: 7s
- poster: 5s
- transition_in: cut
- status: animated
- blueprint: compose
- focal: the words "STILL PAUSES"
- roles: status chip = foreground subject · hero phrase = foreground subject · hash rail = supporting · grid field = background
- sfx: none
- src: compositions/frames/01-claim.html

Scene 1 (0.0–1.6s): a small monospace status chip `agent: SLEEPING` slides in upper-left on a dim grid field; Centered-to-editorial reframing, 3 depth layers.
Scene 2 (1.6–4.2s): the hero line builds per word — `THE AGENT IS ASLEEP` in quiet grey, `THE VAULT STILL PAUSES` in bright cyan — each clause reveal staggered; centered, ~60% of frame.
Scene 3 (4.2–7.0s): a thin hash rail lands beneath with `Sepolia · Lasna · Sepolia` and the three proof hashes shorten to readable prefixes; full-width strip, holds still.

## Frame 2 — Human approves

- scene: Weighted basket and exit rules assemble behind a human signature
- duration: 7s
- poster: 5s
- transition_in: crossfade
- status: animated
- blueprint: compose
- focal: the three weight bars summing to 10,000 bps
- roles: weight bars = foreground subject · rule chips = supporting · signature line = foreground subject · evidence hash = supporting
- sfx: none
- src: compositions/frames/02-approve.html

Scene 1 (0.0–2.0s): a signature line draws across the upper third; asymmetric 60/40, signature foreground.
Scene 2 (2.0–4.6s): three horizontal weight bars reveal left-to-right with labels ETH 33.91%, LINK 32.97%, TAO 33.12%, then a `Σ 10,000 bps` badge lands; dense diagram left, caption rail right.
Scene 3 (4.6–7.0s): rule chips slide into the right rail one at a time — drift 800, drawdown 1500, position 5000 — and the evidence hash settles underneath; holds clean.

## Frame 3 — Agent offline

- scene: Authoring path goes dark; enforcement path stays on
- duration: 7s
- poster: 5s
- transition_in: cut
- status: animated
- blueprint: compose
- focal: the 503 agent_offline response card
- roles: response card = foreground subject · dim authoring lane = background · lit enforcement lane = foreground subject · node dots = supporting
- sfx: none
- src: compositions/frames/03-sleep.html

Scene 1 (0.0–2.2s): a terminal card types `503  agent_offline` and the message `The mandate agent is offline. No proposal can be generated.`; split-screen left, monospace.
Scene 2 (2.2–4.8s): the authoring node dims to 20% opacity while the Reactive node and its callback arrow stay bright cyan; split-screen right, diagram.
Scene 3 (4.8–7.0s): a caption `No new proposal. Enforcement unchanged.` resolves under the lit path and holds.

## Frame 4 — Crash

- scene: ETH feed drops 36 percent and emits Sync
- duration: 7s
- poster: 5s
- transition_in: crossfade
- status: animated
- blueprint: compose
- focal: the falling price line and the `-36%` marker
- roles: price line = foreground subject · Sync log line = supporting · NAV/drawdown readouts = foreground subject · grid = background
- sfx: none
- src: compositions/frames/04-crash.html

Scene 1 (0.0–2.0s): a flat cyan price line holds for one beat, then a red segment falls sharply to a `-36%` marker; full-width chart, 3 depth layers.
Scene 2 (2.0–4.2s): a monospace `Sync(uint112,uint112)` log line lands with the crash transaction prefix; lower strip.
Scene 3 (4.2–7.0s): readouts count in — NAV 8779 bps, drawdown 1220 bps — and a small `limit 1500 — not breached` note keeps the math honest; holds.

## Frame 5 — Enforcement

- scene: Lasna recomputes and requests the callback
- duration: 7s
- poster: 5s
- transition_in: blur-crossfade
- status: animated
- blueprint: compose
- focal: the drift comparison `918 > 800 bps`
- roles: flow nodes = foreground subject · callback arrow = foreground subject · drift comparison = foreground subject · chain labels = supporting
- sfx: none
- src: compositions/frames/05-enforce.html

Scene 1 (0.0–2.0s): three nodes appear left-to-right — Sepolia feed, Lasna react, Sepolia vault — with a thin connecting rule; asymmetric 60/40.
Scene 2 (2.0–4.4s): the middle node flashes amber then red as `BreachDetected` and `CallbackRequest` land; the callback arrow travels right on beat.
Scene 3 (4.4–7.0s): the drift comparison resolves large — `918 bps > 800 bps limit` — with the Lasna transaction prefix beneath; holds.

## Frame 6 — Proof

- scene: Vault gate closes and the hash trail lands
- duration: 7s
- poster: 5s
- transition_in: crossfade
- status: animated
- blueprint: compose
- focal: the `PAUSED` gate badge
- roles: gate badge = foreground subject · hash trail = supporting · state readouts = supporting · honesty line = foreground subject
- sfx: none
- src: compositions/frames/06-proof.html

Scene 1 (0.0–2.0s): a thin gate line snaps shut and a green `PAUSED` badge stamps center; centered hero.
Scene 2 (2.0–4.6s): readouts land in a tidy column — `pauseCount 1`, `drawdown 1220 / 1500`, `drift 918 / 800`, `position 3772 / 5000`; asymmetric 60/40.
Scene 3 (3.6–7.0s): the three verified transaction prefixes line up and the honesty line `testnet fixture · no trades · human re-arms` settles underneath; holds to end.
