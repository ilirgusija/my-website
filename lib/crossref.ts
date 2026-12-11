// Fetches paper metadata for a DOI from the Crossref REST API (api.crossref.org).
// Used only to fill gaps: anything set in lib/papers.ts wins over what Crossref says.

export interface CrossrefWork {
  doi: string;
  title?: string;
  authors?: string[];
  abstract?: string;
  /** Journal or proceedings name, e.g. "2026 IEEE 65th Conference on Decision and Control (CDC)". */
  containerTitle?: string;
  publisher?: string;
  /** Crossref work type, e.g. "journal-article" or "proceedings-article". */
  type?: string;
  /** ISO date (YYYY, YYYY-MM or YYYY-MM-DD) of publication. */
  published?: string;
  pages?: string;
  volume?: string;
  issue?: string;
}

const API = "https://api.crossref.org/works";
const TIMEOUT_MS = 8000;
const CACHE_MS = 10 * 60 * 1000;

const cache = new Map<string, { at: number; work: CrossrefWork | null }>();

/** "https://doi.org/10.1109/X" or "doi:10.1109/X" -> "10.1109/X" */
export function bareDoi(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")
    .replace(/^doi:\s*/i, "");
}

export const doiUrl = (doi: string) => `https://doi.org/${bareDoi(doi)}`;

function stripMarkup(s: string): string {
  // Crossref abstracts are JATS XML: <jats:p>, <jats:italic>, <jats:inline-formula>...
  return s
    .replace(/<jats:title>[^<]*<\/jats:title>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function dateFrom(msg: any): string | undefined {
  for (const k of ["published-print", "published-online", "published", "issued"]) {
    const parts: number[] | undefined = msg?.[k]?.["date-parts"]?.[0];
    if (parts && parts[0]) {
      return parts
        .slice(0, 3)
        .map((n, i) => (i === 0 ? String(n) : String(n).padStart(2, "0")))
        .join("-");
    }
  }
  return undefined;
}

export function parseCrossrefWork(msg: any): CrossrefWork {
  const first = (v: any) => (Array.isArray(v) ? v[0] : v) as string | undefined;
  const title = first(msg?.title);
  const authors: string[] = (msg?.author ?? [])
    .map((a: any) => [a.given, a.family].filter(Boolean).join(" ") || a.name)
    .filter(Boolean);
  const out: CrossrefWork = { doi: msg?.DOI ?? "" };
  if (title) out.title = stripMarkup(title);
  if (authors.length) out.authors = authors;
  if (msg?.abstract) out.abstract = stripMarkup(msg.abstract);
  const container = first(msg?.["container-title"]);
  if (container) out.containerTitle = stripMarkup(container);
  if (msg?.publisher) out.publisher = msg.publisher;
  if (msg?.type) out.type = msg.type;
  const published = dateFrom(msg);
  if (published) out.published = published;
  if (msg?.page) out.pages = String(msg.page);
  if (msg?.volume) out.volume = String(msg.volume);
  if (msg?.issue) out.issue = String(msg.issue);
  return out;
}

/**
 * Metadata for one DOI. Returns null when Crossref doesn't know the DOI yet (404),
 * which is normal for a paper that has only just gone live. Throws on network or
 * other HTTP errors so callers can decide whether to fall back.
 */
export async function fetchCrossrefWork(doi: string): Promise<CrossrefWork | null> {
  const id = bareDoi(doi);
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.work;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}/${encodeURIComponent(id)}`, {
      signal: controller.signal,
      headers: { "User-Agent": "ilirgusija.com research page" },
    });
    if (res.status === 404) {
      cache.set(id, { at: Date.now(), work: null });
      return null;
    }
    if (!res.ok) throw new Error(`Crossref API ${res.status}`);
    const body = await res.json();
    const work = parseCrossrefWork(body?.message);
    cache.set(id, { at: Date.now(), work });
    return work;
  } finally {
    clearTimeout(timer);
  }
}
