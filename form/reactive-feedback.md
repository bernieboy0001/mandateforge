# Feedback on Reactive / Reactive MCP

We used the Reactive Network in MandateForge — specifically a `MandateReactive` contract on Lasna that subscribes to `Sync` events on Sepolia, stores the human-approved mandate, and sends an authenticated callback that pauses the destination vault. We did not use a separate dedicated Reactive MCP.

The core model worked very well. Enforcement lives entirely on-chain after approval: no keeper, no bot, and no AI in the enforcement path. In the demo we sleep the agent, crash the ETH feed, and the Reactive contract still recomputes drift, emits the breach, and pauses the Sepolia vault. The three-receipt trail — origin `Sync`, `react()` on Lasna, authenticated `pause()` callback on Sepolia — made the claim easy to prove with real hashes.

The sharpest friction was callback funding and gas. `depositTo` credits a ledger, not the address balance: a plain ETH transfer raises the balance but leaves `reserves(address) == 0`, and callbacks silently never arrive. A tool that exposed reserves and subscription state, or explained why a callback was not delivered, would have saved significant debugging time. Second, the callback proxy withholds `extraGas` and `maxChargeGas` before forwarding, so we had to pack the vault gate into one storage slot to keep `pause()` a single `SSTORE` under `CALLBACK_GAS`. A callback gas estimator would be very useful. Finally, Lasna is not in viem's chain list, so the chain config had to be written by hand.

A Reactive MCP that could (1) show reserves/deposits, (2) trace an origin event through `react()` to the callback receipt, (3) estimate callback gas, and (4) provide ready-made chain/RPC config would remove most of that friction.

## Short version

Reactive's event → `react()` → authenticated callback model worked well and made the "agent asleep, vault still pauses" demo real. Biggest friction: `depositTo` is a ledger, not a plain balance, so undelivered callbacks fail silently; callback gas overhead forced us to pack the vault gate into one slot. An MCP exposing reserves, receipt tracing and gas estimation would be a big improvement.
