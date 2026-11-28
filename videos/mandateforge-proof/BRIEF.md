---
workflow: faceless-explainer
flow: automation
storyboard: no
message: "With the AI asleep and the ETH feed crashed, Reactive still paused the destination vault on-chain."
destination: youtube
aspect: 1920x1080
language: en
length: 45s
angle: narrative
style_preset: code-editorial
---

## Intent

A short, silent proof reel for the MandateForge buildathon demo. It shows the claim in four beats: a human approves a cited basket and rules; the agent is put to sleep; the mock ETH price feed crashes; Reactive enforces the mandate and the Sepolia vault pauses with real transaction hashes. Tone: precise, technical, evidence-first — no hype, no stock footage, no invented research.

## Assets

None. All visuals are invented typography, diagrams, and data-viz from the verified on-chain trail.

## Customizations

- Show the exact verified hashes: crash `0x418faf63…ead7ef`, Lasna breach `0xd5d76a95…d6c6b`, Sepolia pause `0x049a66f1…b645`.
- Show the observed breach numbers: NAV 8779 bps, drawdown 1220 bps (under the 1500 limit), drift 918 bps (over the 800 limit), position 3772 bps (under the 5000 limit).
- Cite that fixture research is clearly labelled illustrative; this is a testnet demo, not a trade.

## Notes

- Fully silent: no narration, no BGM, no SFX. On-screen text carries the story.
- Do not claim the exposed deployer key was rotated on-chain; only the local signing key file was rotated.
- No real trades: "pause" closes a demo vault gate.
