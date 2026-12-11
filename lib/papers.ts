import { ArxivPaper, fetchArxivPapers } from "./arxiv";

// The research page is driven by this list. To add a paper, add its arXiv id;
// title, authors, abstract, dates and versions come from arXiv. `fallback` is only
// shown if arXiv can't be reached when the page is built.

export type PaperStatus = "preprint" | "under-review" | "published";

export interface PaperEntry {
  arxivId: string;
  /** URL slug for /research/[slug]. */
  slug: string;
  status: PaperStatus;
  /** e.g. "IEEE Transactions on Robotics". Shown next to the status. */
  venue?: string;
  fallback: Pick<ArxivPaper, "title" | "authors" | "abstract">;
}

export const PAPERS: PaperEntry[] = [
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
  venue?: string;
  arxivId: string;
  version: number;
  title: string;
  authors: string[];
  abstract: string;
  published?: string;
  updated?: string;
  primaryCategory?: string;
  comment?: string;
  journalRef?: string;
  doi?: string;
  /** "arxiv" when the metadata came from the live API, "fallback" otherwise. */
  source: "arxiv" | "fallback";
}

function merge(entry: PaperEntry, live?: ArxivPaper): Paper {
  // getStaticProps can't serialize `undefined`, so only set optional keys when present.
  const opt = <K extends string, V>(k: K, v: V | undefined) =>
    v ? ({ [k]: v } as Record<K, V>) : {};
  const base = {
    slug: entry.slug,
    status: entry.status,
    ...opt("venue", entry.venue),
    arxivId: entry.arxivId,
  };
  if (!live) {
    return { ...base, version: 1, ...entry.fallback, source: "fallback" };
  }
  return {
    ...base,
    version: live.version,
    title: live.title,
    authors: live.authors,
    abstract: live.abstract,
    ...opt("published", live.published),
    ...opt("updated", live.updated),
    ...opt("primaryCategory", live.primaryCategory),
    ...opt("comment", live.comment),
    ...opt("journalRef", live.journalRef),
    ...opt("doi", live.doi),
    source: "arxiv",
  };
}

export async function getPapers(): Promise<Paper[]> {
  let live = new Map<string, ArxivPaper>();
  try {
    live = await fetchArxivPapers(PAPERS.map((p) => p.arxivId));
  } catch (err: any) {
    // During `next build` there is no older page to keep, so build with the
    // fallback text. On ISR revalidation, throw instead: Next then keeps serving
    // the last good page rather than replacing live arXiv data with the fallback.
    const building = process.env.NEXT_PHASE === "phase-production-build";
    if (!building && process.env.NODE_ENV === "production") throw err;
    console.warn("arXiv fetch failed, using fallback metadata:", err?.message);
  }
  return PAPERS.map((p) => merge(p, live.get(p.arxivId)));
}

export async function getPaper(slug: string): Promise<Paper | null> {
  if (!PAPERS.some((p) => p.slug === slug)) return null;
  const papers = await getPapers();
  return papers.find((p) => p.slug === slug) ?? null;
}
