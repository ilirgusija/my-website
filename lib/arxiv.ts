// Fetches paper metadata from the arXiv API (export.arxiv.org, Atom feed).
// Used by getStaticProps on the research pages, so it runs at build time and on
// ISR revalidation, never in the browser.

export interface ArxivPaper {
  /** Bare id without version, e.g. "2604.21693". */
  id: string;
  /** Latest version, e.g. 2. */
  version: number;
  title: string;
  authors: string[];
  /** Abstract as plain text (may contain $...$ math). */
  abstract: string;
  /** ISO date of v1. */
  published: string;
  /** ISO date of the latest version. */
  updated: string;
  primaryCategory?: string;
  categories: string[];
  comment?: string;
  journalRef?: string;
  doi?: string;
}

const API = "https://export.arxiv.org/api/query";
const TIMEOUT_MS = 8000;
const CACHE_MS = 10 * 60 * 1000;

let cache: { key: string; at: number; papers: Map<string, ArxivPaper> } | null =
  null;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code =
        e[1] === "x" || e[1] === "X"
          ? parseInt(e.slice(2), 16)
          : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Collapse arXiv's hard-wrapped lines into single spaces. */
function clean(s: string): string {
  return decode(s).replace(/\s+/g, " ").trim();
}

function tag(xml: string, name: string): string | undefined {
  const m = xml.match(
    new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i")
  );
  return m ? m[1] : undefined;
}

function attrs(xml: string, name: string, attr: string): string[] {
  const out: string[] = [];
  const re = new RegExp(`<${name}\\s[^>]*?${attr}="([^"]*)"[^>]*/?>`, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push(decode(m[1]));
  return out;
}

/** "2604.21693v2" -> { id: "2604.21693", version: 2 }. Handles old-style ids too. */
export function splitArxivId(raw: string): { id: string; version: number } {
  const bare = raw
    .trim()
    .replace(/^https?:\/\/(?:export\.)?arxiv\.org\/(?:abs|pdf)\//i, "")
    .replace(/\.pdf$/i, "");
  const m = bare.match(/^(.*?)(?:v(\d+))?$/);
  return { id: m?.[1] || bare, version: m?.[2] ? parseInt(m[2], 10) : 1 };
}

export function parseArxivFeed(xml: string): ArxivPaper[] {
  const entries = xml.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
  const papers: ArxivPaper[] = [];
  for (const entry of entries) {
    const rawId = tag(entry, "id");
    const title = tag(entry, "title");
    // A bad id comes back as an entry titled "Error" with an /api/errors id.
    if (!rawId || !title || /\/api\/errors/.test(rawId)) continue;
    const { id, version } = splitArxivId(clean(rawId));

    const authors = (entry.match(/<author>[\s\S]*?<\/author>/gi) ?? [])
      .map((a) => tag(a, "name"))
      .filter((n): n is string => !!n)
      .map(clean);

    const comment = tag(entry, "arxiv:comment");
    const journalRef = tag(entry, "arxiv:journal_ref");
    const doi = tag(entry, "arxiv:doi");

    papers.push({
      id,
      version,
      title: clean(title),
      authors,
      abstract: clean(tag(entry, "summary") ?? ""),
      published: clean(tag(entry, "published") ?? ""),
      updated: clean(tag(entry, "updated") ?? ""),
      primaryCategory: attrs(entry, "arxiv:primary_category", "term")[0],
      categories: attrs(entry, "category", "term"),
      ...(comment ? { comment: clean(comment) } : {}),
      ...(journalRef ? { journalRef: clean(journalRef) } : {}),
      ...(doi ? { doi: clean(doi) } : {}),
    });
  }
  return papers;
}

/**
 * Fetch metadata for the given ids in one request. Returns a map keyed by bare id.
 * Throws on network or HTTP errors so callers can fall back.
 */
export async function fetchArxivPapers(
  ids: string[]
): Promise<Map<string, ArxivPaper>> {
  const bare = ids.map((i) => splitArxivId(i).id);
  const key = bare.join(",");
  if (cache && cache.key === key && Date.now() - cache.at < CACHE_MS) {
    return cache.papers;
  }

  const url = `${API}?id_list=${encodeURIComponent(key)}&max_results=${bare.length}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": "ilirgusija.com research page" },
    });
    if (!res.ok) throw new Error(`arXiv API ${res.status}`);
    const papers = new Map(
      parseArxivFeed(await res.text()).map((p) => [p.id, p] as const)
    );
    cache = { key, at: Date.now(), papers };
    return papers;
  } finally {
    clearTimeout(timer);
  }
}

export const arxivAbsUrl = (id: string) => `https://arxiv.org/abs/${id}`;
export const arxivPdfUrl = (id: string, version?: number) =>
  `https://arxiv.org/pdf/${id}${version ? `v${version}` : ""}`;
export const arxivHtmlUrl = (id: string, version?: number) =>
  `https://arxiv.org/html/${id}${version ? `v${version}` : ""}`;
/** Same-origin path that next.config.js rewrites to arxiv.org/pdf, so PDF.js can read it. */
export const arxivPdfProxyPath = (id: string, version?: number) =>
  `/arxiv/pdf/${id}${version ? `v${version}` : ""}`;
