"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Hex } from "viem";

import {
  bpsToPct,
  DEFAULT_RULES,
  RULE_BOUNDS,
  shortHash,
  type Proposal,
  type Rules,
} from "@/lib/mandate";
import {
  explorerAddress,
  explorerTx,
  parseLegs,
  reactiveAddress,
  vaultAddress,
} from "@/lib/chain";
import { useMandate } from "@/lib/useMandate";

type AgentState = {
  asleep: boolean;
  sleptAt: string | null;
  calls: number;
  model: string | null;
  research: boolean;
};

type Bound = { min: number; max: number; step: number };

type ApiError = Error & { status?: number; code?: string };

const SAMPLE_THESIS =
  "Tokenised fund infrastructure keeps compounding, but a single crowded AI name can undo the whole basket before the next review.";

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const error = new Error(
      String(body?.message ?? body?.error ?? `Request failed (${res.status})`)
    ) as ApiError;
    error.status = res.status;
    error.code = typeof body?.error === "string" ? body.error : undefined;
    throw error;
  }
  return body as T;
}

function fmtPrice(price: bigint | undefined) {
  if (price === undefined) return "—";
  return (Number(price) / 1e18).toLocaleString(undefined, {
    maximumFractionDigits: 6,
  });
}

function fmtTime(ts: number | undefined) {
  if (!ts) return "—";
  return new Date(ts * 1000).toLocaleTimeString();
}

function RuleControl({
  label,
  hint,
  value,
  bound,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  bound: Bound;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-md border border-line bg-surface-2/60 px-3 py-3">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-ink">{label}</span>
        <span className="num text-sm text-seal">{bpsToPct(value)}</span>
      </div>
      <input
        aria-label={label}
        className="mt-2"
        type="range"
        min={bound.min}
        max={bound.max}
        step={bound.step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <p className="mt-0.5 text-[11px] leading-snug text-faint">{hint}</p>
      <p className="num mt-1 text-[10px] text-faint">
        {bound.min}–{bound.max} bps
      </p>
    </div>
  );
}

function FlowRow({
  index,
  title,
  detail,
  state,
  tone = "steel",
}: {
  index: string;
  title: string;
  detail: string;
  state: string;
  tone?: "steel" | "ok" | "warn" | "danger";
}) {
  const toneClass = {
    steel: "border-steel/30 bg-steel-dim/60 text-steel",
    ok: "border-ok/30 bg-ok-dim/60 text-ok",
    warn: "border-warn/30 bg-warn-dim/60 text-warn",
    danger: "border-danger/30 bg-danger-dim/60 text-danger",
  }[tone];
  return (
    <div className="flex items-start gap-3 border-t border-line py-3">
      <span className="num mt-0.5 text-[11px] text-faint">{index}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-medium text-ink">{title}</span>
          <span className={`rounded border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.12em] ${toneClass}`}>
            {state}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">{detail}</p>
      </div>
    </div>
  );
}

export default function Page() {
  const m = useMandate();
  const [agent, setAgent] = useState<AgentState | null>(null);
  const [thesis, setThesis] = useState(SAMPLE_THESIS);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [generating, setGenerating] = useState(false);
  const [agentBusy, setAgentBusy] = useState(false);
  const [proofPending, setProofPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [uiError, setUiError] = useState<string | null>(null);
  const [approvalHash, setApprovalHash] = useState<Hex | null>(null);

  const configuredLegs = useMemo(() => parseLegs(), []);

  const pollAgent = useCallback(async () => {
    try {
      setAgent(await apiJson<AgentState>("/api/agent"));
    } catch {
      // The console still works if the agent endpoint is briefly unavailable.
    }
  }, []);

  useEffect(() => {
    void pollAgent();
    const timer = setInterval(() => void pollAgent(), 6000);
    return () => clearInterval(timer);
  }, [pollAgent]);

  const error = uiError ?? m.error;

  const generate = useCallback(async () => {
    setGenerating(true);
    setUiError(null);
    setNote(null);
    try {
      const body = await apiJson<{ proposal: Proposal }>("/api/mandate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ thesis }),
      });
      setProposal(body.proposal);
      setRules(body.proposal.rules);
      setNote("Proposal authored. Review the evidence and adjust the limits before signing.");
      void pollAgent();
    } catch (cause) {
      const err = cause as ApiError;
      if (err.code === "agent_offline" || err.status === 503) {
        setUiError(
          "The agent is offline. Proposal generation was refused — but an already-approved mandate keeps enforcing."
        );
      } else {
        setUiError(err.message);
      }
    } finally {
      setGenerating(false);
    }
  }, [pollAgent, thesis]);

  const toggleAgent = useCallback(async () => {
    if (!agent) return;
    setAgentBusy(true);
    setUiError(null);
    try {
      const next = await apiJson<AgentState>("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: agent.asleep ? "wake" : "sleep" }),
      });
      setAgent(next);
      setNote(
        next.asleep
          ? "Agent killed. Every future proposal call now returns 503. The Reactive contract was not touched."
          : "Agent awake. It may draft a new proposal, but it still cannot enforce anything."
      );
    } catch (cause) {
      setUiError((cause as Error).message);
    } finally {
      setAgentBusy(false);
    }
  }, [agent]);

  const approve = useCallback(async () => {
    if (!proposal) return;
    setUiError(null);
    setNote(null);
    try {
      if (!m.address) await m.connect();
      const hash = await m.approve(proposal, rules);
      setApprovalHash(hash);
      setNote("Mandate sealed on Lasna. From here on, enforcement belongs to the contract.");
    } catch (cause) {
      // The hook already surfaces wallet/RPC errors in its own error channel.
      console.warn("[mandate] approval failed", cause);
    }
  }, [m, proposal, rules]);

  const crash = useCallback(async () => {
    setUiError(null);
    setNote("Origin Sync mined on Ethereum Sepolia. Waiting for Reactive to observe it…");
    try {
      await m.simulateCrash(3600);
      setProofPending(true);
      window.setTimeout(() => {
        void (async () => {
          try {
            let found: Awaited<ReturnType<typeof m.findProofTxs>> = [];
            for (let attempt = 0; attempt < 12; attempt++) {
              found = await m.findProofTxs();
              const hasReact = found.some((tx) => tx.label.startsWith("react()"));
              const hasCallback = found.some((tx) => tx.label.startsWith("pause() callback"));
              if (hasReact && hasCallback) break;
              await new Promise<void>((resolve) => window.setTimeout(resolve, 5000));
            }
            const complete =
              found.some((tx) => tx.label.startsWith("react()")) &&
              found.some((tx) => tx.label.startsWith("pause() callback"));
            await m.refresh();
            setNote(
              complete
                ? "Callback receipt matched. The vault gate was closed by the Reactive contract."
                : "Reactive breach recorded. The destination callback is still pending — check the proof trail."
            );
          } finally {
            setProofPending(false);
          }
        })();
      }, 3000);
    } catch (cause) {
      console.warn("[mandate] crash failed", cause);
      setProofPending(false);
      setNote(null);
    }
  }, [m]);

  const reArm = useCallback(async () => {
    setUiError(null);
    setNote("Re-arming both the mandate and the destination gate…");
    try {
      await m.resume();
      await m.resumeVault();
      setNote("Both gates are live again. The human, not the agent, made that decision.");
    } catch (cause) {
      console.warn("[mandate] re-arm failed", cause);
      setNote(null);
    }
  }, [m]);

  const originTx = m.txs.find((tx) => tx.label.startsWith("Sync "));
  const reactTx = m.txs.find((tx) => tx.label.startsWith("react()"));
  const callbackTx = m.txs.find((tx) => tx.label.startsWith("pause() callback"));
  const vaultPaused = Boolean(m.vault?.paused);
  const paused = Boolean(vaultPaused || m.mandate?.paused);
  const liveResearch = Boolean(proposal?.citations.some((citation) => citation.source === "sosovalue"));
  const busy = Boolean(m.busy || generating || agentBusy);
  const canApprove = Boolean(proposal && m.configured && m.address && !busy);

  return (
    <main className="mx-auto max-w-[1400px] px-5 pb-16 pt-7 lg:px-10">
      <header className="flex flex-wrap items-start justify-between gap-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-md border border-seal/40 bg-seal-dim">
            <span className="num text-sm font-medium tracking-tight text-seal">MF</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-ink">MandateForge</h1>
              <span className="rounded border border-line-2 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em] text-faint">
                buildathon demo
              </span>
            </div>
            <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted">
              AI authors a research-backed basket and the exact rules that would make you exit. Reactive remembers
              those rules on-chain and enforces them across chains — no keepers, no bots, and no AI required after
              approval.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="num rounded border border-line-2 bg-surface px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] text-muted">
            Lasna <span className="text-faint">→</span> Ethereum Sepolia
          </span>
          <span
            className={`num rounded border px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] ${
              agent?.asleep
                ? "border-danger/40 bg-danger-dim text-danger"
                : "border-ok/40 bg-ok-dim text-ok"
            }`}
          >
            agent {agent?.asleep ? "asleep" : "awake"}
          </span>
          <span
            className={`num rounded border px-2.5 py-1.5 text-[10px] uppercase tracking-[0.1em] ${
              vaultPaused
                ? "border-danger/40 bg-danger-dim text-danger"
                : m.mandate?.version
                  ? "border-ok/40 bg-ok-dim text-ok"
                  : "border-line-2 bg-surface text-faint"
            }`}
          >
            vault {vaultPaused ? "paused" : m.mandate?.version ? "active" : "unset"}
          </span>
          <button
            className="rounded-md border border-seal/50 bg-seal/10 px-3 py-1.5 text-[11px] font-medium text-seal transition hover:bg-seal/20 disabled:opacity-40"
            disabled={busy}
            onClick={() => void m.connect()}
            type="button"
          >
            {m.address ? `${m.address.slice(0, 6)}…${m.address.slice(-4)}` : "Connect wallet"}
          </button>
        </div>
      </header>

      {(!m.configured || configuredLegs.length === 0) && (
        <div className="mt-6 rounded-md border border-warn/30 bg-warn-dim/40 px-4 py-3 text-[12px] leading-relaxed text-warn">
          <span className="font-medium">Not deployed yet.</span> Set{" "}
          <code className="num">NEXT_PUBLIC_REACTIVE_ADDRESS</code>,{" "}
          <code className="num">NEXT_PUBLIC_VAULT_ADDRESS</code>, and{" "}
          <code className="num">NEXT_PUBLIC_LEGS</code> in{" "}
          <code className="num">.env.local</code> to enable approvals and live reads. The authoring flow still works
          with configured legs.
        </div>
      )}

      <section className="mt-7 grid gap-5 lg:grid-cols-[1.04fr_0.96fr]">
        {/* ---------------- Author ---------------- */}
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="label">01 — AI authors</span>
            <span className="num text-[10px] text-faint">
              {agent?.model ? `model: ${agent.model}` : "deterministic author"}
            </span>
          </div>
          <h2 className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink">
            A thesis becomes rules a machine can enforce.
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
            The agent may only rank the supplied legs and propose limits from retrieved evidence. It cannot move
            funds, and after approval it is not consulted again.
          </p>

          <label className="label mt-5 block" htmlFor="thesis">
            Your thesis
          </label>
          <textarea
            className="mt-2 min-h-[88px] w-full resize-y rounded-md border border-line-2 bg-bg/70 px-3 py-2.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-faint focus:border-seal/50"
            disabled={busy}
            id="thesis"
            onChange={(event) => setThesis(event.target.value)}
            placeholder="Describe the view you want the basket to express…"
            value={thesis}
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-faint">
              {agent?.research
                ? "Live SoSoValue research enabled."
                : "No research key: citations are clearly labelled illustrative fixtures."}
            </p>
            <button
              className="rounded-md bg-seal px-4 py-2 text-[12px] font-semibold text-[#14110a] transition hover:bg-[#dcbd80] disabled:cursor-not-allowed disabled:opacity-40"
              disabled={busy || agent?.asleep || thesis.trim().length < 12 || configuredLegs.length === 0}
              onClick={() => void generate()}
              type="button"
            >
              {generating ? "Authoring…" : agent?.asleep ? "Agent offline" : "Forge proposal"}
            </button>
          </div>

          {proposal ? (
            <div className="rule mt-6">
              <div className="flex flex-wrap items-center gap-2 pt-5">
                <span
                  className={`rounded border px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] ${
                    liveResearch
                      ? "border-steel/40 bg-steel-dim text-steel"
                      : "border-warn/40 bg-warn-dim text-warn"
                  }`}
                >
                  {liveResearch ? "live sources" : "illustrative fixtures"}
                </span>
                <span className="num text-[10px] text-faint">
                  {proposal.mode === "model" ? "model-authored" : "deterministic author"} ·{" "}
                  {new Date(proposal.generatedAt).toLocaleTimeString()}
                </span>
                {agent?.asleep && (
                  <span className="rounded border border-danger/40 bg-danger-dim px-2 py-0.5 text-[9px] uppercase tracking-[0.12em] text-danger">
                    drafted before sleep
                  </span>
                )}
              </div>

              <p className="mt-3 text-[12px] leading-relaxed text-ink">{proposal.reasoning}</p>

              <div className="mt-5">
                <span className="label">Proposed basket</span>
                <div className="mt-2 space-y-2">
                  {proposal.legs.map((leg) => (
                    <div key={leg.symbol} className="grid grid-cols-[44px_1fr_52px] items-center gap-3">
                      <span className="num text-[11px] font-medium text-ink">{leg.symbol}</span>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                        <div
                          className="h-full rounded-full bg-steel/70"
                          style={{ width: `${leg.weightBps / 100}%` }}
                        />
                      </div>
                      <span className="num text-right text-[11px] text-muted">{bpsToPct(leg.weightBps, 0)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5">
                <span className="label">Exit rules — edit before signing</span>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  <RuleControl
                    label="Drift"
                    hint="How far the basket may wander from target."
                    value={rules.maxDriftBps}
                    bound={RULE_BOUNDS.maxDriftBps}
                    disabled={busy}
                    onChange={(value) => setRules((current) => ({ ...current, maxDriftBps: value }))}
                  />
                  <RuleControl
                    label="Drawdown"
                    hint="Peak-to-now NAV fall that forces a pause."
                    value={rules.maxDrawdownBps}
                    bound={RULE_BOUNDS.maxDrawdownBps}
                    disabled={busy}
                    onChange={(value) => setRules((current) => ({ ...current, maxDrawdownBps: value }))}
                  />
                  <RuleControl
                    label="Max position"
                    hint="Largest single leg the basket may hold."
                    value={rules.maxPositionBps}
                    bound={RULE_BOUNDS.maxPositionBps}
                    disabled={busy}
                    onChange={(value) => setRules((current) => ({ ...current, maxPositionBps: value }))}
                  />
                </div>
              </div>

              <div className="mt-5">
                <span className="label">Evidence packet</span>
                <ol className="mt-2 space-y-2">
                  {proposal.citations.map((citation) => (
                    <li key={citation.n} className="rounded-md border border-line bg-surface-2/50 px-3 py-2.5">
                      <div className="flex items-start gap-2">
                        <span className="num text-[10px] text-seal">[{citation.n}]</span>
                        <div className="min-w-0">
                          {citation.url ? (
                            <a
                              className="text-[12px] font-medium leading-snug text-ink underline decoration-line-2 underline-offset-2 hover:text-seal"
                              href={citation.url}
                              rel="noreferrer"
                              target="_blank"
                            >
                              {citation.title}
                            </a>
                          ) : (
                            <p className="text-[12px] font-medium leading-snug text-ink">{citation.title}</p>
                          )}
                          <p className="mt-0.5 text-[10px] uppercase tracking-[0.1em] text-faint">
                            {citation.publisher}
                            {citation.symbols.length > 0 ? ` · ${citation.symbols.join(", ")}` : ""}
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-muted">{citation.takeaway}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-bg/50 px-3 py-3">
                <div>
                  <span className="label">Evidence hash</span>
                  <p className="num mt-1 text-[11px] text-steel">{shortHash(proposal.evidenceHash, 10)}</p>
                </div>
                <button
                  className="rounded-md border border-seal/60 bg-seal/10 px-4 py-2 text-[12px] font-semibold text-seal transition hover:bg-seal/20 disabled:cursor-not-allowed disabled:opacity-40"
                  disabled={!canApprove || m.mandate?.version !== 0}
                  onClick={() => void approve()}
                  type="button"
                >
                  {m.mandate?.version ? "Mandate already sealed" : busy ? "Signing…" : "Approve & seal on-chain"}
                </button>
              </div>
              {!m.address && (
                <p className="mt-2 text-[11px] text-faint">Connect the deployer wallet to sign the approval.</p>
              )}
            </div>
          ) : (
            <div className="rule mt-6 flex min-h-[150px] flex-col items-center justify-center px-4 pt-6 text-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-line-2 text-faint">
                <span className="num text-xs">?</span>
              </div>
              <p className="mt-3 text-[12px] text-muted">No proposal yet.</p>
              <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-faint">
                Forge one to see the cited basket and the exact limits that will be written to the Reactive contract.
              </p>
            </div>
          )}
        </div>

        {/* ---------------- Enforce ---------------- */}
        <div className="card flex flex-col p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="label">02 — Reactive enforces</span>
            <span className="num text-[10px] text-faint">
              {m.syncing ? "syncing…" : `v${m.mandate?.version ?? 0}`}
            </span>
          </div>
          <h2 className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink">
            Turn the AI off. The mandate stays on.
          </h2>
          <p className="mt-2 max-w-2xl text-[12px] leading-relaxed text-muted">
            This is the claim the whole build exists to prove. Sleep the agent, move the market, and watch the
            destination vault close from a callback the model never saw.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ["Mandate", m.mandate?.version ? `v${m.mandate.version}` : "unset"],
              ["Vault gate", paused ? "PAUSED" : "OPEN"],
              [
                "NAV",
                m.health?.nav
                  ? bpsToPct(Number((m.health.nav * 10_000n) / 1_000_000_000_000_000_000n), 1)
                  : "—",
              ],
              ["Drawdown", m.health ? bpsToPct(m.health.drawdownBps) : "—"],
              ["Drift", m.health ? bpsToPct(m.health.driftBps) : "—"],
              ["Max leg", m.health ? bpsToPct(m.health.positionBps) : "—"],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border border-line bg-surface-2/60 px-3 py-2.5">
                <p className="label">{label}</p>
                <p
                  className={`num mt-1 text-[13px] ${
                    label === "Vault gate" && paused ? "text-danger" : "text-ink"
                  }`}
                >
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-6">
            <FlowRow
              index="01"
              title="Human approves the mandate"
              detail="Weights, rules, and evidence hash are sealed together in one signed transaction on Lasna."
              state={m.mandate?.version ? "sealed" : "waiting"}
              tone={m.mandate?.version ? "ok" : "steel"}
            />
            <FlowRow
              index="02"
              title="Agent goes offline"
              detail="The authoring API now returns 503. No replacement model, keeper, or bot is started."
              state={agent?.asleep ? "offline" : "awake"}
              tone={agent?.asleep ? "danger" : "steel"}
            />
            <FlowRow
              index="03"
              title="Origin price event"
              detail="A Uniswap-V2-shaped Sync is emitted on Ethereum Sepolia. Nothing calls the AI."
              state={originTx ? "observed" : "waiting"}
              tone={originTx ? "ok" : "steel"}
            />
            <FlowRow
              index="04"
              title="react() on Lasna"
              detail="The Reactive contract recomputes NAV, drift, drawdown, and position from stored state."
              state={reactTx ? "executed" : proofPending ? "pending" : "waiting"}
              tone={reactTx ? "ok" : proofPending ? "warn" : "steel"}
            />
            <FlowRow
              index="05"
              title="Callback pauses the vault"
              detail="The authenticated callback closes the allocation gate on Ethereum Sepolia."
              state={m.vault?.pauseCount ? `paused ×${m.vault.pauseCount}` : "waiting"}
              tone={m.vault?.pauseCount ? "danger" : "steel"}
            />
          </div>

          <div className="mt-5 rounded-md border border-line bg-bg/50 px-4 py-3">
            <p className="label">The off switch</p>
            <p className="mt-2 text-[12px] leading-relaxed text-ink">
              {agent?.asleep ? (
                <>
                  The agent is <span className="text-danger">asleep</span>
                  {agent.sleptAt ? ` since ${new Date(agent.sleptAt).toLocaleTimeString()}` : ""}. Any new proposal
                  request is refused. The enforcement path never included it, so the vault still pauses.
                </>
              ) : (
                <>Sleep the agent before simulating the breach. That is the whole point of the demo.</>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                className={`rounded-md border px-3 py-2 text-[11px] font-semibold transition disabled:opacity-40 ${
                  agent?.asleep
                    ? "border-ok/40 bg-ok-dim text-ok hover:bg-ok/20"
                    : "border-danger/40 bg-danger-dim text-danger hover:bg-danger/20"
                }`}
                disabled={!agent || busy}
                onClick={() => void toggleAgent()}
                type="button"
              >
                {agentBusy ? "Changing…" : agent?.asleep ? "Wake agent" : "Sleep the agent"}
              </button>
              <button
                className="rounded-md border border-line-2 bg-surface-3 px-3 py-2 text-[11px] font-medium text-ink transition hover:border-seal/40 hover:text-seal disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!m.mandate?.version || paused || busy}
                onClick={() => void crash()}
                type="button"
              >
                {busy ? "Working…" : "Simulate 36% crash"}
              </button>
              {paused && (
                <button
                  className="rounded-md border border-line-2 bg-surface-3 px-3 py-2 text-[11px] font-medium text-ink transition hover:border-seal/40 hover:text-seal disabled:opacity-40"
                  disabled={busy}
                  onClick={() => void reArm()}
                  type="button"
                >
                  Re-arm both gates
                </button>
              )}
            </div>
          </div>

          {(note || m.busy) && (
            <p className="mt-3 text-[11px] leading-relaxed text-steel">{m.busy ?? note}</p>
          )}
          {m.vault?.lastPauseTimestamp ? (
            <p className="num mt-2 text-[10px] text-faint">
              last pause {fmtTime(m.vault.lastPauseTimestamp)} · NAV {bpsToPct(m.vault.lastNavBps)} · drawdown{" "}
              {bpsToPct(m.vault.lastDrawdownBps)} · drift {bpsToPct(m.vault.lastDriftBps)}
            </p>
          ) : null}

          <div className="mt-auto pt-5">
            <p className="text-[10px] leading-relaxed text-faint">
              Simulation moves a mock pair only. No real trades are placed. A human reviews the breach and decides
              whether to re-arm; the agent has no resume power.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-5 grid gap-5 lg:grid-cols-[1.12fr_0.88fr]">
        <div className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <span className="label">Cross-chain proof trail</span>
            <span className="num text-[10px] text-faint">{m.txs.length} receipts</span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {[
              ["Origin", originTx, "Sync on Ethereum Sepolia"],
              ["Reaction", reactTx, "react() on Lasna"],
              ["Callback", callbackTx, "pause() on Ethereum Sepolia"],
            ].map(([label, tx, fallback]) => {
              const ref = tx as typeof originTx;
              return (
                <div key={label as string} className="rounded-md border border-line bg-surface-2/50 px-3 py-3">
                  <p className="label">{label as string}</p>
                  {ref ? (
                    <a
                      className="num mt-1.5 block truncate text-[11px] text-steel underline decoration-line-2 underline-offset-2 hover:text-seal"
                      href={explorerTx(ref.chainId, ref.hash)}
                      rel="noreferrer"
                      target="_blank"
                      title={ref.hash}
                    >
                      {shortHash(ref.hash, 8)}
                    </a>
                  ) : (
                    <p className="num mt-1.5 text-[11px] text-faint">{fallback as string} — pending</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rule mt-4">
            {m.txs.length === 0 ? (
              <p className="py-5 text-center text-[11px] text-faint">
                Approve a mandate, sleep the agent, then simulate a crash to produce the three-proof trail.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {m.txs.map((tx) => (
                  <li key={tx.hash} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-ink">{tx.label}</p>
                      <a
                        className="num text-[10px] text-steel hover:text-seal"
                        href={explorerTx(tx.chainId, tx.hash)}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {shortHash(tx.hash, 10)}
                      </a>
                    </div>
                    <span className="num text-[9px] uppercase tracking-[0.12em] text-faint">
                      {tx.chainId === 5_318_007 ? "lasna" : "ethereum sepolia"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {approvalHash && (
            <p className="num mt-3 text-[10px] text-faint">
              approval receipt {shortHash(approvalHash, 10)}
            </p>
          )}
        </div>

        <div className="card p-5 sm:p-6">
          <span className="label">Why this survives the agent being asleep</span>
          <h3 className="mt-3 text-[18px] font-semibold leading-snug tracking-[-0.02em] text-ink">
            The model is an author, not an operator.
          </h3>
          <div className="mt-4 space-y-3 text-[12px] leading-relaxed text-muted">
            <p>
              <span className="text-ink">Approval is the handoff.</span> The signed transaction writes the basket and
              limits into Reactive state. The evidence hash pins exactly what the human agreed to.
            </p>
            <p>
              <span className="text-ink">react() is the whole enforcement path.</span> Every subscribed Sync triggers a
              local NAV recalculation and, on breach, a callback request. There is no queue to monitor and no service
              to keep alive.
            </p>
            <p>
              <span className="text-ink">Local state closes first.</span> Even if the cross-chain message were lost,
              the mandate is paused. The vault callback is the cross-chain proof, not the decision itself.
            </p>
            <p>
              <span className="text-ink">The human has the last word.</span> Resuming is owner-only on both chains.
              The agent cannot un-pause what it never had permission to pause.
            </p>
          </div>
          <div className="rule mt-5 pt-4">
            <p className="label">Deployed contracts</p>
            <div className="mt-2 space-y-2 text-[11px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">MandateReactive · Lasna</span>
                {reactiveAddress ? (
                  <a
                    className="num text-steel hover:text-seal"
                    href={explorerAddress(5_318_007, reactiveAddress)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {shortHash(reactiveAddress, 5)}
                  </a>
                ) : (
                  <span className="num text-faint">unset</span>
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">MandateVault · Ethereum Sepolia</span>
                {vaultAddress ? (
                  <a
                    className="num text-steel hover:text-seal"
                    href={explorerAddress(11_155_111, vaultAddress)}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {shortHash(vaultAddress, 5)}
                  </a>
                ) : (
                  <span className="num text-faint">unset</span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="mt-5 rounded-md border border-danger/40 bg-danger-dim/50 px-4 py-3 text-[12px] leading-relaxed text-danger">
          {error}
        </div>
      )}

      <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[10px] uppercase tracking-[0.12em] text-faint">
        <span>MandateForge · Reactive Omni Buildathon</span>
        <span>legs {configuredLegs.map((leg) => leg.symbol).join(" / ") || "unset"} · reward is off-chain context</span>
      </footer>
    </main>
  );
}
