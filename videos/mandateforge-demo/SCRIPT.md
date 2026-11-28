# MandateForge long demo — narration

Voice: local Kokoro `am_michael`, speed 0.94. No BGM, no SFX. Pace for readable UI callouts.

## Opening

This is MandateForge. The idea is simple: an AI may author an investment mandate, but it must not be the thing that enforces it. In this long demo, I will press the actual buttons in the console and show what each one does. We will go from a thesis, to a cited basket, to a human-approved contract, then turn the AI off, crash a mock price feed, and watch a cross-chain callback pause the destination vault anyway.

## 1 — Connect wallet

First, Connect wallet. The demo runs without MetaMask, so a temporary local signer relay signs the transactions with Foundry. That is a convention of this captured testnet demo, not a product requirement. The wallet address gives the console a signer for the owner-only approval and re-arm calls.

## 2 — Forge proposal

The thesis is already filled in. Forge proposal sends it to the authoring API. The agent may only rank the supplied legs and propose limits from retrieved evidence. It cannot move funds, and after approval it is not consulted again. There is no research key here, so the citations are clearly labelled illustrative fixtures. Watch this button: it authoring, then the proposal card appears with weights, rules, citations, and an evidence hash.

## 3 — Review and edit

Before signing, the human reviews and can edit every weight and every exit rule. The basket here is ETH, LINK, and TAO, with weights near thirty-three percent each. The limits are max drift eight percent, max drawdown fifteen percent, and max position fifty percent. The sliders and numerical inputs change what will be sealed on-chain. That matters: the agent proposes, but the human decides what the contract will enforce.

## 4 — Approve and seal

Now Approve mandate. This reaffirms the displayed weights and rules and seals them with the evidence hash in one signed transaction on Lasna. From this point enforcement belongs to the Reactive contract. The proof trail records the approval, and the console marks the mandate sealed. The AI has no pause authority and no resume authority. It only authored the proposal.

## 5 — Sleep the agent

Here is the part that matters. Sleep the agent calls the local agent API and flips it into a hard offline state. If I now ask for another proposal, the endpoint returns five oh three, agent offline. No replacement model, no keeper, no bot is started. But the mandate state on Lasna is untouched. The enforcement path never included the AI.

## 6 — Simulate a crash

Simulate thirty-six percent crash emits a Uniswap-V2-shaped Sync event from a mock pair on Ethereum Sepolia. This is not a trade; it only moves a fixture price. The ETH leg drops thirty-six percent. Because ETH is about thirty-three point nine one percent of the basket, NAV falls roughly twelve point two percent.

## 7 — Reactive reacts

The Reactive contract on Lasna observes the Sync and recomputes from stored state. NAV is about eighty-seven point seven nine percent. Drawdown is twelve point two zero percent, which is under the fifteen percent limit. Drift is nine point one eight percent, which is over the eight percent limit. Position is thirty-seven point seven two percent, under the fifty percent limit. So the breach is drift, not drawdown. That distinction is important: the contract is enforcing the human's rules, not guessing what the model would have wanted.

## 8 — Callback proof

On breach, Reactive requests an authenticated callback. The transaction on Lasna records the breach and callback request. Then a callback is delivered to the destination vault on Sepolia and pause closes the demo vault gate. The proof trail now shows three receipts: the origin Sync, the reaction on Lasna, and the pause callback on Sepolia. The callback gas includes proxy overhead, so the vault pause does not run out of gas.

## 9 — Inspect the result

Look at the state panel. Vault gate is paused. Pause count is one. NAV, drawdown, drift, and position are preserved as the last observed values. The agent is still asleep: we never woke it to enforce anything. The destination vault is closed by code that the AI could not call and cannot undo.

## 10 — Re-arm

Finally, Re-arm both gates. This calls owner-only resume on the mandate and owner-only resume on the vault. I, the human operator, make that decision after reviewing the breach. The agent cannot un-pause what it never had permission to pause. That is the whole point: use the model where it is useful, authoring, and keep enforcement and recovery with deterministic contracts and a human owner.

## Close

MandateForge: AI authors, human approves, Reactive enforces. Testnet fixture, illustrative citations, no real trades. The silent proof reel has the same hashes in a shorter form; this long demo shows what every button click actually does.
