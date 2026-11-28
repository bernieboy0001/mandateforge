"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { encodeFunctionData, toHex, type Abi, type Address, type Hex } from "viem";
import { sepolia } from "viem/chains";

import { mandateReactiveAbi, mandateVaultAbi, mockSyncPairAbi } from "./abi";
import {
  SEPOLIA_CHAIN_ID,
  destinationClient,
  isConfigured,
  lasna,
  lasnaClient,
  LASNA_CHAIN_ID,
  parseLegs,
  reactiveAddress,
  vaultAddress,
} from "./chain";
import type { Proposal, Rules } from "./mandate";

export type OnChainMandate = {
  thesisId: Hex;
  owner: Address;
  maxDriftBps: number;
  maxDrawdownBps: number;
  maxPositionBps: number;
  paused: boolean;
  version: number;
  evidenceHash: Hex;
  highWaterMark: bigint;
};

export type Health = { nav: bigint; drawdownBps: number; driftBps: number; positionBps: number };

export type VaultState = {
  paused: boolean;
  pauseCount: number;
  lastPauseTimestamp: number;
  lastNavBps: number;
  lastDrawdownBps: number;
  lastDriftBps: number;
};

export type LegState = {
  symbol: string;
  feed: Address;
  weightBps: number;
  lastPrice: bigint;
  entryPrice: bigint;
};

export type TxRef = { label: string; hash: Hex; chainId: number };

type EthereumProvider = {
  request(args: { method: string; params?: unknown[] | object }): Promise<unknown>;
};

function provider(): EthereumProvider | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { ethereum?: EthereumProvider }).ethereum ?? null;
}

const CHAINS = { [lasna.id]: lasna, [sepolia.id]: sepolia } as const;

async function useChain(p: EthereumProvider, chainId: number) {
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: toHex(chainId) }] });
  } catch (error) {
    if (chainId !== lasna.id) throw error;
    // Wallets do not know Lasna yet; add it, then the retry switches to it.
    await p.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId: toHex(lasna.id),
          chainName: lasna.name,
          nativeCurrency: lasna.nativeCurrency,
          rpcUrls: lasna.rpcUrls.default.http,
          blockExplorerUrls: [lasna.blockExplorers.default.url],
        },
      ],
    });
  }
}

async function send(
  chainId: number,
  to: Address,
  abi: Abi,
  functionName: string,
  args: readonly unknown[]
): Promise<Hex> {
  const p = provider();
  if (!p) throw new Error("No injected wallet found. Install MetaMask or use a browser with window.ethereum.");
  const accounts = (await p.request({ method: "eth_requestAccounts" })) as Address[];
  const from = accounts[0];
  if (!from) throw new Error("Wallet returned no account.");

  await useChain(p, chainId);

  // The ABI is chosen at runtime, so the call is narrowed here rather than
  // duplicating four typed wrappers.
  const data = encodeFunctionData({ abi, functionName, args } as never);
  return (await p.request({
    method: "eth_sendTransaction",
    params: [{ from, to, data }],
  })) as Hex;
}

export function useMandate() {
  const [address, setAddress] = useState<Address | null>(null);
  const [walletChainId, setWalletChainId] = useState<number | null>(null);
  const [mandate, setMandate] = useState<OnChainMandate | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [vault, setVault] = useState<VaultState | null>(null);
  const [legs, setLegs] = useState<LegState[]>([]);
  const [feedCount, setFeedCount] = useState(0);
  const [txs, setTxs] = useState<TxRef[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const mounted = useRef(true);
  useEffect(() => {
    // React Strict Mode dev-remounts this hook; reset on every mount so the
    // first cleanup cannot permanently suppress state updates.
    mounted.current = true;
    return () => void (mounted.current = false);
  }, []);

  const refresh = useCallback(async () => {
    if (!isConfigured) return;
    setSyncing(true);
    try {
      const [rawMandate, rawHealth, count, rawVault] = await Promise.all([
        lasnaClient.readContract({ address: reactiveAddress, abi: mandateReactiveAbi, functionName: "mandate" }),
        lasnaClient.readContract({ address: reactiveAddress, abi: mandateReactiveAbi, functionName: "health" }),
        lasnaClient.readContract({ address: reactiveAddress, abi: mandateReactiveAbi, functionName: "feedCount" }),
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "paused" }),
      ]);

      const m = rawMandate as unknown as readonly [Hex, Address, number, number, number, boolean, bigint, Hex, bigint];
      const h = rawHealth as unknown as readonly [bigint, bigint, bigint, bigint];
      const total = Number(count);

      const [pauses, lastPause, lastNav, lastDrawdown, lastDrift] = (await Promise.all([
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "pauseCount" }),
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "lastPauseTimestamp" }),
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "lastNavBps" }),
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "lastDrawdownBps" }),
        destinationClient.readContract({ address: vaultAddress, abi: mandateVaultAbi, functionName: "lastDriftBps" }),
      ])) as bigint[];

      const configured = parseLegs();
      const legRows = await Promise.all(
        configured.slice(0, total).map(async (leg, index) => {
          const [weight, lastPrice, entryPrice] = await Promise.all([
            lasnaClient.readContract({
              address: reactiveAddress,
              abi: mandateReactiveAbi,
              functionName: "weights",
              args: [BigInt(index)],
            }),
            lasnaClient.readContract({
              address: reactiveAddress,
              abi: mandateReactiveAbi,
              functionName: "lastPrices",
              args: [BigInt(index)],
            }),
            lasnaClient.readContract({
              address: reactiveAddress,
              abi: mandateReactiveAbi,
              functionName: "entryPrices",
              args: [BigInt(index)],
            }),
          ]);
          return {
            symbol: leg.symbol,
            feed: leg.feed,
            // Contract stores weightBps * (1e18 / 10_000) = weightBps * 1e14.
            weightBps: Number((weight as bigint) / 100_000_000_000_000n),
            lastPrice: lastPrice as bigint,
            entryPrice: entryPrice as bigint,
          } satisfies LegState;
        })
      );

      if (!mounted.current) return;
      setFeedCount(total);
      setMandate({
        thesisId: m[0],
        owner: m[1],
        maxDriftBps: Number(m[2]),
        maxDrawdownBps: Number(m[3]),
        maxPositionBps: Number(m[4]),
        paused: Boolean(m[5]),
        version: Number(m[6]),
        evidenceHash: m[7],
        highWaterMark: m[8],
      });
      setHealth({
        nav: h[0],
        drawdownBps: Number(h[1]),
        driftBps: Number(h[2]),
        positionBps: Number(h[3]),
      });
      setVault({
        paused: Boolean(rawVault),
        pauseCount: Number(pauses),
        lastPauseTimestamp: Number(lastPause),
        lastNavBps: Number(lastNav),
        lastDrawdownBps: Number(lastDrawdown),
        lastDriftBps: Number(lastDrift),
      });
      setLegs(legRows);
      setError(null);
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (mounted.current) setSyncing(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 4000);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    const p = provider();
    if (!p) return;
    void (async () => {
      const accounts = (await p.request({ method: "eth_accounts" }).catch(() => [])) as Address[];
      if (accounts[0]) setAddress(accounts[0]);
      const chainId = (await p.request({ method: "eth_chainId" }).catch(() => null)) as Hex | null;
      if (chainId) setWalletChainId(Number(chainId));
    })();
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    const p = provider();
    if (!p) {
      setError("No injected wallet found.");
      return null;
    }
    const accounts = (await p.request({ method: "eth_requestAccounts" })) as Address[];
    const chainId = (await p.request({ method: "eth_chainId" })) as Hex;
    setAddress(accounts[0] ?? null);
    setWalletChainId(Number(chainId));
    return accounts[0] ?? null;
  }, []);

  const record = useCallback((ref: TxRef) => {
    setTxs((current) => [ref, ...current].slice(0, 12));
  }, []);

  /// Registers the basket's price feeds if this deployment has none, then writes
  /// the approved basket and rules in a single transaction.
  const approve = useCallback(
    async (proposal: Proposal, rules: Rules) => {
      if (!isConfigured) throw new Error("Contracts are not configured for this deployment.");
      setBusy("Signing approval");
      setError(null);
      try {
        const existing = await lasnaClient.readContract({
          address: reactiveAddress,
          abi: mandateReactiveAbi,
          functionName: "feeds",
          args: [0n],
        }).catch(() => "0x0000000000000000000000000000000000000000" as Address);

        if (feedCount === 0) {
          for (const leg of proposal.legs) {
            setBusy(`Registering ${leg.symbol} feed`);
            const price = (await destinationClient.readContract({
              address: leg.feed,
              abi: mockSyncPairAbi,
              functionName: "price",
            })) as bigint;
            const hash = await send(LASNA_CHAIN_ID, reactiveAddress, mandateReactiveAbi as Abi, "addFeed", [
              leg.feed,
              leg.weightBps,
              price,
            ]);
            record({ label: `addFeed ${leg.symbol}`, hash, chainId: LASNA_CHAIN_ID });
            await lasnaClient.waitForTransactionReceipt({ hash });
          }
        } else if (String(existing).toLowerCase() !== proposal.legs[0]?.feed.toLowerCase()) {
          throw new Error(
            "This deployment already tracks a different basket. Use a fresh deployment for a new mandate."
          );
        }

        setBusy("Signing mandate");
        const hash = await send(LASNA_CHAIN_ID, reactiveAddress, mandateReactiveAbi as Abi, "approveMandate", [
          proposal.thesisId,
          proposal.legs.map((leg) => leg.weightBps),
          rules.maxDriftBps,
          rules.maxDrawdownBps,
          rules.maxPositionBps,
          proposal.evidenceHash,
        ]);
        record({ label: "approveMandate", hash, chainId: LASNA_CHAIN_ID });
        await lasnaClient.waitForTransactionReceipt({ hash });
        await refresh();
        return hash;
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setError(message);
        throw cause;
      } finally {
        setBusy(null);
      }
    },
    [feedCount, record, refresh]
  );

  /// Moves the first leg's price down by `crashBps`. This is the origin event the
  /// mandate is subscribed to — nothing about the pause is scripted.
  const simulateCrash = useCallback(
    async (crashBps: number) => {
      const leg = parseLegs()[0];
      if (!leg) throw new Error("No feeds configured.");
      setBusy("Moving the market");
      setError(null);
      try {
        const [reserve0, reserve1] = (await Promise.all([
          destinationClient.readContract({ address: leg.feed, abi: mockSyncPairAbi, functionName: "reserve0" }),
          destinationClient.readContract({ address: leg.feed, abi: mockSyncPairAbi, functionName: "reserve1" }),
        ])) as bigint[];

        const next = (reserve1 * BigInt(10_000 - crashBps)) / 10_000n;
        const hash = await send(SEPOLIA_CHAIN_ID, leg.feed, mockSyncPairAbi as Abi, "setReserves", [reserve0, next]);
        record({ label: `Sync ${leg.symbol} −${(crashBps / 100).toFixed(0)}%`, hash, chainId: SEPOLIA_CHAIN_ID });
        await destinationClient.waitForTransactionReceipt({ hash });
        await refresh();
        return hash;
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause);
        setError(message);
        throw cause;
      } finally {
        setBusy(null);
      }
    },
    [record, refresh]
  );

  const resume = useCallback(async () => {
    setBusy("Re-arming the mandate");
    try {
      const hash = await send(LASNA_CHAIN_ID, reactiveAddress, mandateReactiveAbi as Abi, "resumeMandate", []);
      record({ label: "resumeMandate", hash, chainId: LASNA_CHAIN_ID });
      await lasnaClient.waitForTransactionReceipt({ hash });
      await refresh();
      return hash;
    } finally {
      setBusy(null);
    }
  }, [record, refresh]);

  /// The destination gate is owner-only; the human resumes it explicitly after
  /// reviewing what happened. This is deliberately not part of `react()`.
  const resumeVault = useCallback(async () => {
    setBusy("Re-arming vault");
    setError(null);
    try {
      const hash = await send(SEPOLIA_CHAIN_ID, vaultAddress, mandateVaultAbi as Abi, "resume", []);
      record({ label: "vault resume", hash, chainId: SEPOLIA_CHAIN_ID });
      await destinationClient.waitForTransactionReceipt({ hash });
      await refresh();
      return hash;
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      setError(message);
      throw cause;
    } finally {
      setBusy(null);
    }
  }, [record, refresh]);

  /// Finds the two hashes the app does not submit: the reactive transaction and
  /// the callback delivery, both discovered from their event logs. Public RPCs
  /// reject `fromBlock: 0`, so each query is bounded to a recent window.
  const findProofTxs = useCallback(async () => {
    try {
      const [lasnaHead, sepoliaHead] = await Promise.all([
        lasnaClient.getBlockNumber().catch(() => 0n),
        destinationClient.getBlockNumber().catch(() => 0n),
      ]);
      const window = 4_000n;
      const lasnaFrom = lasnaHead > window ? lasnaHead - window : 0n;
      const sepoliaFrom = sepoliaHead > window ? sepoliaHead - window : 0n;

      const [breach, pause] = await Promise.all([
        lasnaClient
          .getContractEvents({
            address: reactiveAddress,
            abi: mandateReactiveAbi,
            eventName: "BreachDetected",
            fromBlock: lasnaFrom,
            toBlock: "latest",
          })
          .catch(() => []),
        destinationClient
          .getContractEvents({
            address: vaultAddress,
            abi: mandateVaultAbi,
            eventName: "AllocationsPaused",
            fromBlock: sepoliaFrom,
            toBlock: "latest",
          })
          .catch(() => []),
      ]);

      const found: TxRef[] = [];
      const lastBreach = breach.at(-1);
      const lastPause = pause.at(-1);
      if (lastBreach?.transactionHash) {
        found.push({ label: "react() on Lasna", hash: lastBreach.transactionHash, chainId: LASNA_CHAIN_ID });
      }
      if (lastPause?.transactionHash) {
        found.push({ label: "pause() callback on Sepolia", hash: lastPause.transactionHash, chainId: SEPOLIA_CHAIN_ID });
      }
      setTxs((current) => {
        const seen = new Set(current.map((tx) => tx.hash));
        return [...found.filter((tx) => !seen.has(tx.hash)), ...current];
      });
      return found;
    } catch {
      return [];
    }
  }, []);

  return {
    configured: isConfigured,
    address,
    walletChainId,
    mandate,
    health,
    vault,
    legs,
    feedCount,
    txs,
    busy,
    error,
    syncing,
    connect,
    refresh,
    approve,
    simulateCrash,
    resume,
    resumeVault,
    findProofTxs,
    setError,
  };
}
