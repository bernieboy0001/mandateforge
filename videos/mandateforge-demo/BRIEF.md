---
workflow: product-launch-video
flow: automation
storyboard: no
message: "A long, narrated walkthrough of what every MandateForge button click does — from authoring and human approval to an on-chain pause while the AI is asleep."
destination: youtube
aspect: 1920x1080
language: en
length: long-form
angle: walkthrough
style_preset: console-editorial
---

## Intent

A long demo of the actual MandateForge console, narrated in English with the saved local voice `am_michael`. Each scene follows a real button click and shows the resulting UI state and on-chain proof: connect wallet, forge proposal, review/edit weights and limits, approve/seal, sleep the agent, verify 503, simulate the 36% crash, follow the cross-chain proof trail, inspect the paused vault, and re-arm as the human owner.

## Assets

- Real console capture and verified on-chain values from the funded Sepolia/Lasna demo.
- Voiceover generated locally with Kokoro; no HeyGen sign-in is available in this environment.
- No BGM or SFX unless explicitly requested; narration and UI evidence carry the film.

## Customizations

- The agent must be asleep before the crash; the already-approved mandate still pauses the destination vault.
- Human reviews/edits weights and rules before on-chain approval; human alone re-arms.
- Fixture research must stay labelled illustrative; no real trades.
- Pause closes a demo vault gate.
- Show exact verified hashes where useful: crash `0x418faf63…ead7ef`, Lasna breach `0xd5d76a95…d6c6b`, Sepolia pause `0x049a66f1…b645`.

## Notes

- Keep the completed silent proof reel at `videos/mandateforge-proof` intact; this is a separate long-demo project.
- The on-chain owner key was previously exposed; only the local signing key file was rotated. Do not claim the owner was rotated.
