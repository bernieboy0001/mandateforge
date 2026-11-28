import type { Citation } from "./mandate";

const BASE = process.env.SOSO_BASE_URL || "https://openapi.sosovalue.com/openapi/v1";
const TIMEOUT_MS = Number(process.env.SOSO_TIMEOUT_MS || 8000);

export function hasSosoKey() {
  return Boolean(process.env.SOSO_API_KEY);
}

const ALIASES: Record<string, string[]> = {
  BTC: ["bitcoin"],
  ETH: ["ethereum", "ether", "eth"],
  LINK: ["chainlink"],
  TAO: ["bittensor"],
  SOL: ["solana"],
  ARB: ["arbitrum"],
  AVAX: ["avalanche"],
  UNI: ["uniswap"],
};

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function mentions(text: string, symbol: string) {
  const names = [symbol.toLowerCase(), ...(ALIASES[symbol] ?? [])];
  const pattern = new RegExp(`\\b(?:${[...new Set(names)].map(escapeRe).join("|")})\\b`, "i");
  return pattern.test(text);
}

const strip = (html: string | null | undefined, max = 180) => {
  if (!html) return "";
  const text = html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const absolute = (raw: string | null | undefined) => {
  if (!raw) return null;
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw.replace(/^\/+/, "")}`;
};

async function get<T>(path: string, params: Record<string, string | number> = {}): Promise<T> {
  const url = new URL(`${BASE}${path}`);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { "x-soso-api-key": process.env.SOSO_API_KEY as string, accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || !body || (typeof body.code === "number" && body.code !== 0)) {
      throw new Error(`SoSoValue ${res.status} on ${path}`);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

type NewsItem = {
  id?: string | number;
  title?: string | null;
  content?: string | null;
  summary?: string | null;
  description?: string | null;
  author?: string | null;
  source?: string | null;
  source_link?: string | null;
  original_link?: string | null;
  url?: string | null;
};

/// SoSoValue ANDs every term in news/search, so a full thesis sentence returns
/// nothing. Probe the distinctive terms separately and union by id.
async function searchNews(terms: string[], perTerm: number): Promise<NewsItem[]> {
  const probes = [...new Set(terms)].slice(0, 4);
  const settled = await Promise.allSettled(
    probes.map((keyword) => get<{ data?: { list?: NewsItem[] } }>("/news/search", { keyword, page_size: perTerm }))
  );

  const seen = new Set<string>();
  const items: NewsItem[] = [];
  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    for (const item of result.value?.data?.list ?? []) {
      const id = String(item.id ?? item.title ?? JSON.stringify(item).slice(0, 60));
      if (seen.has(id)) continue;
      seen.add(id);
      items.push(item);
    }
  }
  return items;
}

export type Research = { citations: Citation[]; live: boolean; error?: string };

/// Pulls the evidence behind the proposal. Never throws: if the key is missing
/// or the API fails, the caller gets `live: false` and labels the citations as
/// illustrative rather than silently presenting them as research.
export async function research(thesis: string, symbols: string[]): Promise<Research> {
  if (!hasSosoKey()) return { citations: [], live: false };

  try {
    const thesisTerms = thesis
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word.length >= 5)
      .slice(0, 2);

    const items = await searchNews([...symbols, ...thesisTerms], 3);
    if (items.length === 0) return { citations: [], live: false, error: "no items returned" };

    const citations: Citation[] = items.slice(0, 6).map((item, index) => {
      const title = strip(item.title, 140) || strip(item.content ?? item.summary ?? item.description, 110);
      const body = strip(item.content ?? item.summary ?? item.description, 200);
      return {
        n: index + 1,
        title: title || "Untitled item",
        publisher: (item.author ?? item.source ?? "SoSoValue").trim(),
        url: absolute(item.source_link ?? item.original_link ?? item.url),
        takeaway: body,
        symbols: symbols.filter((symbol) => mentions(`${item.title ?? ""} ${body}`, symbol)),
        source: "sosovalue",
      };
    });

    return { citations, live: true };
  } catch (error) {
    return { citations: [], live: false, error: error instanceof Error ? error.message : String(error) };
  }
}
