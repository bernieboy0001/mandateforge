import { keccak256, stringToHex } from "viem";

import { parseLegs } from "./chain";
import {
  buildProposal,
  DEFAULT_RULES,
  normaliseWeights,
  type Citation,
  type Proposal,
  type Rules,
} from "./mandate";
import { research } from "./soso";

export class AgentAsleepError extends Error {
  constructor() {
    super("The mandate agent is offline. No proposal can be generated.");
    this.name = "AgentAsleepError";
  }
}

type AgentState = { asleep: boolean; sleptAt: string | null; calls: number };

const globalForAgent = globalThis as unknown as { __mandateAgent?: AgentState };

export function agentStatus() {
  const state = globalForAgent.__mandateAgent ?? { asleep: false, sleptAt: null, calls: 0 };
  return {
    asleep: state.asleep,
    sleptAt: state.sleptAt,
    calls: state.calls,
    model: modelName(),
    research: Boolean(process.env.SOSO_API_KEY),
  };
}

export function sleepAgent() {
  const state = (globalForAgent.__mandateAgent ??= { asleep: false, sleptAt: null, calls: 0 });
  state.asleep = true;
  state.sleptAt = new Date().toISOString();
  return agentStatus();
}

export function wakeAgent() {
  const state = (globalForAgent.__mandateAgent ??= { asleep: false, sleptAt: null, calls: 0 });
  state.asleep = false;
  state.sleptAt = null;
  return agentStatus();
}

function modelName(): string | null {
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
    return process.env.GEMINI_MODEL || "gemini-2.5-flash";
  }
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_MODEL || "gpt-4o-mini";
  return null;
}

function noise(a: string, b: string) {
  const hex = keccak256(stringToHex(`${a}|${b}`));
  return parseInt(hex.slice(2, 10), 16) / 0xffffffff;
}

/// Illustrative evidence for a run with no research key. It is labelled as such
/// in the UI and never presented as a live source.
function fixtureCitations(symbols: string[]): Citation[] {
  const library: Record<string, { title: string; takeaway: string }> = {
    ETH: {
      title: "Spot ETH products extend their run of net inflows",
      takeaway: "Four consecutive weeks of positive net creation, concentrated in the largest two issuers.",
    },
    LINK: {
      title: "Oracles repriced as settlement infrastructure for tokenised funds",
      takeaway: "Integrations with fund administrators are showing up in fee revenue rather than announcements.",
    },
    TAO: {
      title: "Decentralised compute marketplaces hold utilisation above 80%",
      takeaway: "Third month above threshold; per-hour pricing has stopped falling even as supply grows.",
    },
    BTC: {
      title: "Spot BTC flows turn positive after a month of redemptions",
      takeaway: "Rotation back into the largest asset, but at a slower pace than the February run.",
    },
    SOL: {
      title: "Solana fee revenue holds while activity broadens past memecoins",
      takeaway: "Payment and consumer app transactions now account for a visible share of fees.",
    },
  };

  const bySymbol = symbols
    .filter((symbol) => library[symbol])
    .map((symbol) => ({
      title: library[symbol].title,
      takeaway: library[symbol].takeaway,
      symbols: [symbol],
    }));

  const items = [
    ...bySymbol,
    {
      title: "Macro calendar: the next inflation print lands inside the mandate window",
      takeaway: "Position sizing should assume one macro shock before the next review date.",
      symbols: [] as string[],
    },
  ];

  return items.map((item, index) => ({
    n: index + 1,
    title: item.title,
    publisher: "Illustrative research",
    url: null,
    takeaway: item.takeaway,
    symbols: item.symbols,
    source: "fixture" as const,
  }));
}

function formatEvidence(citations: Citation[]) {
  return citations
    .map((citation) => `[${citation.n}] ${citation.title} — ${citation.publisher}. ${citation.takeaway}`)
    .join("\n");
}

async function askGemini(prompt: string, key: string, model: string) {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 900 },
      }),
    }
  );
  if (!res.ok) throw new Error(`model ${res.status}`);
  const body = await res.json();
  const text = body?.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? "").join("");
  if (!text) throw new Error("empty model response");
  return text as string;
}

async function askOpenAI(prompt: string, key: string, model: string) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You author index mandates. You return JSON only, and you never invent sources.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });
  if (!res.ok) throw new Error(`model ${res.status}`);
  const body = await res.json();
  const text = body?.choices?.[0]?.message?.content;
  if (!text) throw new Error("empty model response");
  return text as string;
}

type ModelOutput = { weights?: Record<string, number>; rules?: Partial<Rules>; reasoning?: string };

/// The model only ranks legs and proposes limits. It is handed the retrieved
/// citations and told not to add any: every claim in the proposal has to be
/// traceable to a source the agent actually fetched.
async function askModel(
  thesis: string,
  symbols: string[],
  citations: Citation[]
): Promise<ModelOutput> {
  const prompt = [
    "You are MandateForge's mandate author. A human gave you one thesis. Propose an index basket",
    "and the exact rules that should force an exit, using only the evidence below.",
    "",
    `THESIS: "${thesis}"`,
    "",
    `LEGS (you may only allocate to these symbols): ${symbols.join(", ")}`,
    "",
    "EVIDENCE:",
    formatEvidence(citations),
    "",
    "Rules of the exercise:",
    "- Weights are relative numbers; they are normalised to 100% upstream. No leg may be abandoned silently.",
    "- maxDriftBps: 100-3000. maxDrawdownBps: 300-4000. maxPositionBps: 1000-10000.",
    "- Tighter limits for thinner evidence. A basket that cannot be monitored should not be proposed.",
    "- Do not invent a citation, a URL, or a fact that is not in the evidence above.",
    "",
    'Return JSON: {"weights":{"SYMBOL":number},"rules":{"maxDriftBps":number,"maxDrawdownBps":number,"maxPositionBps":number},"reasoning":"<=70 words, why these limits survive the thesis being wrong"}',
  ].join("\n");

  const raw = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY
    ? await askGemini(prompt, (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) as string, modelName() as string)
    : await askOpenAI(prompt, process.env.OPENAI_API_KEY as string, modelName() as string);

  const parsed = JSON.parse(raw) as ModelOutput;
  const weights: Record<string, number> = {};
  for (const symbol of symbols) {
    const value = Number(parsed?.weights?.[symbol]);
    weights[symbol] = Number.isFinite(value) && value > 0 ? value : 1;
  }
  return { weights, rules: parsed?.rules, reasoning: typeof parsed?.reasoning === "string" ? parsed.reasoning : undefined };
}

export async function proposeMandate(thesis: string): Promise<Proposal> {
  const state = (globalForAgent.__mandateAgent ??= { asleep: false, sleptAt: null, calls: 0 });
  if (state.asleep) throw new AgentAsleepError();
  state.calls += 1;

  const configured = parseLegs();
  if (configured.length === 0) {
    throw new Error("No price feeds configured. Run the deploy script to write NEXT_PUBLIC_LEGS.");
  }

  const symbols = configured.map((leg) => leg.symbol);
  const found = await research(thesis, symbols);
  const citations = found.live && found.citations.length > 0 ? found.citations : fixtureCitations(symbols);

  // Deterministic starting allocation: evidence mentions, plus a small stable
  // tilt so two runs of the same thesis produce the same basket.
  const scores = configured.map((leg) => {
    const mentions = citations.filter((citation) => citation.symbols.includes(leg.symbol)).length;
    return 1 + mentions * 2 + noise(thesis, leg.symbol) * 0.8;
  });

  let rules: Partial<Rules> = DEFAULT_RULES;
  let reasoning =
    "Weights follow the evidence: a leg earns size when a retrieved source names it. Limits are set so the " +
    "portfolio pauses before a single position can dominate the outcome, which is the failure this thesis is most exposed to.";
  let mode: "model" | "fixture" = "fixture";

  if (modelName()) {
    try {
      const proposal = await askModel(thesis, symbols, citations);
      if (proposal.weights) {
        configured.forEach((leg, i) => {
          scores[i] = proposal.weights?.[leg.symbol] ?? scores[i];
        });
      }
      if (proposal.rules) rules = proposal.rules;
      if (proposal.reasoning) reasoning = proposal.reasoning;
      mode = "model";
    } catch (error) {
      console.warn(`[mandate] model unavailable, using deterministic author: ${String(error)}`);
    }
  }

  return buildProposal({
    thesis,
    legs: configured.map((leg, i) => ({ ...leg, score: scores[i] })),
    rules,
    citations,
    reasoning,
    mode,
  });
}

/// Used by the demo screen to show what a breach would mean before it happens.
export function previewAfterCrash(weights: number[], crashBps: number) {
  const shocked = normaliseWeights(weights.map((weight, i) => (i === 0 ? weight * (1 - crashBps / 10_000) : weight)));
  return shocked;
}
