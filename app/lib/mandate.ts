import { keccak256, stringToHex } from "viem";

export type Citation = {
  n: number;
  title: string;
  publisher: string;
  url: string | null;
  takeaway: string;
  symbols: string[];
  source: "sosovalue" | "fixture";
};

export type Leg = { symbol: string; feed: `0x${string}`; weightBps: number };

export type Rules = {
  maxDriftBps: number;
  maxDrawdownBps: number;
  maxPositionBps: number;
};

export type Proposal = {
  thesis: string;
  legs: Leg[];
  rules: Rules;
  citations: Citation[];
  reasoning: string;
  mode: "model" | "fixture";
  evidenceHash: `0x${string}`;
  thesisId: `0x${string}`;
  generatedAt: string;
};

export const RULE_BOUNDS = {
  maxDriftBps: { min: 100, max: 3_000, step: 50 },
  maxDrawdownBps: { min: 300, max: 4_000, step: 50 },
  maxPositionBps: { min: 1_000, max: 10_000, step: 100 },
} as const;

export const DEFAULT_RULES: Rules = {
  maxDriftBps: 800,
  maxDrawdownBps: 1_500,
  maxPositionBps: 5_000,
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function clampRules(input: Partial<Rules> | undefined): Rules {
  return {
    maxDriftBps: clamp(
      Math.round(input?.maxDriftBps ?? DEFAULT_RULES.maxDriftBps),
      RULE_BOUNDS.maxDriftBps.min,
      RULE_BOUNDS.maxDriftBps.max
    ),
    maxDrawdownBps: clamp(
      Math.round(input?.maxDrawdownBps ?? DEFAULT_RULES.maxDrawdownBps),
      RULE_BOUNDS.maxDrawdownBps.min,
      RULE_BOUNDS.maxDrawdownBps.max
    ),
    maxPositionBps: clamp(
      Math.round(input?.maxPositionBps ?? DEFAULT_RULES.maxPositionBps),
      RULE_BOUNDS.maxPositionBps.min,
      RULE_BOUNDS.maxPositionBps.max
    ),
  };
}

/// Turns arbitrary positive scores into integer basis points that sum to
/// exactly 10,000, which is what the contract requires before it will approve.
export function normaliseWeights(scores: number[]): number[] {
  const safe = scores.map((score) => (Number.isFinite(score) && score > 0 ? score : 0));
  const total = safe.reduce((sum, score) => sum + score, 0);
  if (total <= 0) {
    const even = Math.floor(10_000 / safe.length);
    return safe.map((_, i) => (i === 0 ? 10_000 - even * (safe.length - 1) : even));
  }
  const bps = safe.map((score) => Math.round((score / total) * 10_000));
  const drift = 10_000 - bps.reduce((sum, value) => sum + value, 0);
  if (drift !== 0) {
    const biggest = bps.indexOf(Math.max(...bps));
    bps[biggest] += drift;
  }
  return bps;
}

/// The exact bytes that get hashed and stored as `evidenceHash` on-chain, so a
/// third party can recompute it from the published proposal.
export function canonicalPayload(input: {
  thesis: string;
  legs: Pick<Leg, "symbol" | "feed" | "weightBps">[];
  rules: Rules;
  citations: Citation[];
  reasoning: string;
}): string {
  return JSON.stringify({
    thesis: input.thesis.trim(),
    legs: input.legs.map((leg) => ({
      symbol: leg.symbol,
      feed: leg.feed.toLowerCase(),
      weightBps: leg.weightBps,
    })),
    rules: input.rules,
    citations: input.citations.map((citation) => ({
      n: citation.n,
      title: citation.title,
      publisher: citation.publisher,
      url: citation.url,
      takeaway: citation.takeaway,
      symbols: citation.symbols,
    })),
    reasoning: input.reasoning.trim(),
  });
}

export function buildProposal(input: {
  thesis: string;
  legs: { symbol: string; feed: `0x${string}`; score: number }[];
  rules: Partial<Rules> | undefined;
  citations: Citation[];
  reasoning: string;
  mode: "model" | "fixture";
}): Proposal {
  const weights = normaliseWeights(input.legs.map((leg) => leg.score));
  const legs: Leg[] = input.legs.map((leg, i) => ({
    symbol: leg.symbol,
    feed: leg.feed,
    weightBps: weights[i],
  }));
  const rules = clampRules(input.rules);
  const thesis = input.thesis.trim();

  return {
    thesis,
    legs,
    rules,
    citations: input.citations,
    reasoning: input.reasoning.trim(),
    mode: input.mode,
    evidenceHash: keccak256(stringToHex(canonicalPayload({ thesis, legs, rules, citations: input.citations, reasoning: input.reasoning }))),
    thesisId: keccak256(stringToHex(thesis.toLowerCase())),
    generatedAt: new Date().toISOString(),
  };
}

export const bpsToPct = (bps: number, digits = 1) => `${(bps / 100).toFixed(digits)}%`;

export function shortHash(hash: string, size = 6) {
  return `${hash.slice(0, 2 + size)}…${hash.slice(-4)}`;
}
