import { type ArxivPaper, arxivAbsUrl, arxivPdfProxyPath, arxivPdfUrl, fetchArxivPapers } from "./arxiv";
import { type CrossrefWork, bareDoi, doiUrl, fetchCrossrefWork } from "./crossref";

// The research page is driven by this list. It is the source of truth.
//
// Each paper needs a slug, a status, and at least one of: an arXiv id, a DOI,
// or a self-hosted PDF. Anything you set here wins. Anything you leave out is
// filled in from arXiv (if there's an arXiv id), then from Crossref (if there's
// a DOI), when the page is built and then hourly.
//
// Adding a published paper with no arXiv version (e.g. an IEEE conference paper):
//   1. Put the accepted manuscript (your final version, NOT the IEEE Xplore PDF)
//      in public/papers/, e.g. public/papers/gusija-cdc-2026.pdf.
//   2. Add an entry like this one to PAPERS:
//
//      {
//        slug: "my-cdc-paper",
//        status: "published",
//        doi: "10.1109/CDC.2026.1234567",
//        pdf: "/papers/gusija-cdc-2026.pdf",
//        copyright: "ieee",
//        venue: "IEEE Conference on Decision and Control (CDC)",
//        date: "2026-12",
//        bibType: "inproceedings",
//        title: "...",
//        authors: ["Ilir Gusija", "..."],
//        abstract: "...",
//      },
//
//   Setting title, authors and abstract yourself means the page never depends on
//   Crossref, which may not know a DOI for a few days after it goes live.
//   `copyright: "ieee"` shows IEEE's required notice next to the PDF and links the
//   published version by DOI. Never put the Xplore PDF in the repo.

export type PaperStatus = "preprint" | "under-review" | "published";
export type BibType = "article" | "inproceedings" | "misc";

export interface PaperEntry {
  /** URL slug for /research/[slug]. */
  slug: string;
  status: PaperStatus;

  // Where the paper lives. Give at least one.
  arxivId?: string;
  doi?: string;
  /** Path under public/, e.g. "/papers/gusija-cdc-2026.pdf". Your accepted manuscript. */
  pdf?: string;
  /** Publisher holding copyright on the published version. "ieee" adds IEEE's notice. */
  copyright?: "ieee";

  // Details. Set here to override arXiv and Crossref.
  title?: string;
  authors?: string[];
  abstract?: string;
  /** e.g. "IEEE Transactions on Robotics". Shown next to the status. */
  venue?: string;
  /** Publication date, "YYYY", "YYYY-MM" or "YYYY-MM-DD". */
  date?: string;
  bibType?: BibType;
  pages?: string;
  volume?: string;
  issue?: string;

  /** Only used if arXiv and Crossref can't be reached when the site is built. */
  fallback?: { title: string; authors: string[]; abstract: string };
}

export const PAPERS: PaperEntry[] = [
  // THROWAWAY TEST ENTRY (test branch only): DOI + self-hosted PDF, no arXiv id,
  // no title, so Crossref has to fill it in.
  {
    slug: "doi-test",
    status: "published",
    doi: "10.1109/CDC.2009.5399753",
    pdf: "/papers/test-accepted.pdf",
    copyright: "ieee",
  },
  {
    arxivId: "2604.21693",
    slug: "slam-stochastic-control",
    status: "preprint",
    fallback: {
      title:
        "SLAM as a Stochastic Control Problem with Partial Information: Optimal Solutions and Rigorous Approximations",
      authors: ["Ilir Gusija", "Fady Alajaji", "Serdar Yüksel"],
      abstract:
        "Simultaneous localization and mapping (SLAM) is a problem in robotics in which a robot accurately constructs a map of its environment while also localizing itself within this construction. We study the active SLAM problem through the lens of optimal stochastic control, thereby recasting it as a decision-making problem under partial information. We present a general stochastic control formulation of active SLAM together with a rigorous treatment of motion, sensing, and mapping. We introduce a new exploration stage cost that encodes the geometry of the state when evaluating information-gathering actions. This formulation, constructed as a nonstandard partially observable Markov decision process, is then analyzed to derive rigorously justified approximate solutions that are near-optimal. To enable this analysis, the associated regularity conditions are studied under general assumptions that apply to a wide range of robotics applications. For a particular case, we conduct an extensive numerical study in which value iteration is used to learn near-optimal policies.",
    },
  },
];

export interface Paper {
  slug: string;
  status: PaperStatus;
  title: string;
  authors: string[];
  /** May be empty if no source has one. */
  abstract: string;
  venue?: string;
  /** Publication date if known, else the arXiv submission date. */
  date?: string;
  bibType: BibType;
  pages?: string;
  volume?: string;
  issue?: string;
  publisher?: string;
  doi?: string;
  /** Self-hosted PDF path. */
  pdf?: string;
  copyright?: "ieee";
  arxiv?: {
    id: string;
    version: number;
    published?: string;
    updated?: string;
    primaryCategory?: string;
    comment?: string;
    journalRef?: string;
  };
  /** Which sources answered, for debugging. */
  sources: string[];
}

const BIB_TYPES: Record<string, BibType> = {
  "journal-article": "article",
  "proceedings-article": "inproceedings",
  "posted-content": "misc",
};

// getStaticProps can't serialize `undefined`; a JSON round trip drops those keys.
const plain = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export function mergePaper(entry: PaperEntry, ax?: ArxivPaper, cr?: CrossrefWork | null): Paper {
  const sources = [ax && "arxiv", cr && "crossref"].filter(Boolean) as string[];
  const doi = entry.doi ? bareDoi(entry.doi) : ax?.doi ? bareDoi(ax.doi) : undefined;
  const title = entry.title ?? ax?.title ?? cr?.title ?? entry.fallback?.title;
  if (!title) console.warn(`papers: no title for "${entry.slug}"; set one in lib/papers.ts`);
  const arxivId = ax?.id ?? entry.arxivId?.replace(/v\d+$/, "");
  return plain<Paper>({
    slug: entry.slug,
    status: entry.status,
    title: title ?? entry.slug,
    authors: entry.authors ?? ax?.authors ?? cr?.authors ?? entry.fallback?.authors ?? [],
    abstract: entry.abstract ?? ax?.abstract ?? cr?.abstract ?? entry.fallback?.abstract ?? "",
    venue: entry.venue ?? cr?.containerTitle,
    date: entry.date ?? cr?.published ?? ax?.published,
    bibType:
      entry.bibType ??
      (cr?.type ? BIB_TYPES[cr.type] : undefined) ??
      (doi && !arxivId ? "article" : "misc"),
    pages: entry.pages ?? cr?.pages,
    volume: entry.volume ?? cr?.volume,
    issue: entry.issue ?? cr?.issue,
    publisher: cr?.publisher,
    doi,
    pdf: entry.pdf,
    copyright: entry.copyright,
    arxiv: arxivId
      ? {
          id: arxivId,
          version: ax?.version ?? 1,
          published: ax?.published,
          updated: ax?.updated,
          primaryCategory: ax?.primaryCategory,
          comment: ax?.comment,
          journalRef: ax?.journalRef,
        }
      : undefined,
    sources: sources.length ? sources : ["file"],
  });
}

async function soft<T>(what: string, p: Promise<T>, empty: T): Promise<T> {
  try {
    return await p;
  } catch (err: any) {
    // During `next build` there is no older page to keep, so build with what the
    // file has. On ISR revalidation, throw instead: Next then keeps serving the
    // last good page rather than replacing live data with less.
    const building = process.env.NEXT_PHASE === "phase-production-build";
    if (!building && process.env.NODE_ENV === "production") throw err;
    console.warn(`${what} fetch failed, using lib/papers.ts only:`, err?.message);
    return empty;
  }
}

export async function getPapers(entries: PaperEntry[] = PAPERS): Promise<Paper[]> {
  const arxivIds = entries.flatMap((p) => (p.arxivId ? [p.arxivId] : []));
  // Only ask Crossref about DOIs set here; arXiv's own DOI field is used as a link only.
  const dois = entries.flatMap((p) => (p.doi ? [bareDoi(p.doi)] : []));
  const [ax, cr] = await Promise.all([
    arxivIds.length
      ? soft("arXiv", fetchArxivPapers(arxivIds), new Map<string, ArxivPaper>())
      : new Map<string, ArxivPaper>(),
    dois.length
      ? soft(
          "Crossref",
          Promise.all(dois.map(async (d) => [d, await fetchCrossrefWork(d)] as const)).then(
            (pairs) => new Map(pairs)
          ),
          new Map<string, CrossrefWork | null>()
        )
      : new Map<string, CrossrefWork | null>(),
  ]);
  return entries.map((p) =>
    mergePaper(
      p,
      p.arxivId ? ax.get(p.arxivId.replace(/v\d+$/, "")) : undefined,
      p.doi ? cr.get(bareDoi(p.doi)) : undefined
    )
  );
}

export async function getPaper(slug: string): Promise<Paper | null> {
  const entry = PAPERS.find((p) => p.slug === slug);
  if (!entry) return null;
  const [paper] = await getPapers([entry]);
  return paper ?? null;
}

// Links and previews.

/** Same-origin PDF to render the first-page preview from: your own copy first, else arXiv. */
export function previewPdf(p: Paper): string | null {
  if (p.pdf) return p.pdf;
  if (p.arxiv) return arxivPdfProxyPath(p.arxiv.id, p.arxiv.version);
  return null;
}

/** Where clicking the preview goes. */
export function previewHref(p: Paper, full: boolean): string {
  if (p.pdf) return p.pdf;
  if (p.arxiv) return full ? arxivPdfUrl(p.arxiv.id) : arxivAbsUrl(p.arxiv.id);
  return p.doi ? doiUrl(p.doi) : "#";
}

export const publishedYear = (p: Paper) => p.date?.slice(0, 4);
