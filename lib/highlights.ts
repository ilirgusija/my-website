// Readwise highlights for book pages.
//
// Readwise's export API doesn't expose ISBNs, so library_books rows are matched to
// Readwise books by normalized title + author surname. Books whose Readwise title
// differs too much (translations, typos) are linked by hand in HIGHLIGHT_OVERRIDES.
//
// Without READWISE_TOKEN set, every book simply has no highlights.

import type { Book } from "./books";

export interface Highlight {
    id: number;
    text: string;
    // Only set for highlights Readwise locates by page (books entered by hand).
    // Kindle locations and Bookwise offsets aren't page numbers, so they're left out.
    page?: number;
}

interface ExportHighlight {
    id: number;
    text: string;
    location: number | null;
    location_type?: string | null;
    tags: { name: string }[];
    is_deleted?: boolean;
    is_discard?: boolean;
}

interface ExportBook {
    user_book_id: number;
    title: string;
    author: string | null;
    category: string;
    is_deleted?: boolean;
    highlights: ExportHighlight[];
}

// Site ISBN -> Readwise user_book_id(s), for titles the matcher can't pair up.
const HIGHLIGHT_OVERRIDES: Record<string, number[]> = {
    "9789951059367": [64723244], // Racak <- "Reçak: Historia E Një Krimi Lufte"
    "9780771051579": [53523325], // Values <- "Value"
};

// Highlights carrying any of these tags stay off the site.
const HIDDEN_TAGS = new Set(["private", "discard", "h1", "h2", "h3", "h4", "h5", "h6"]);
// Stray selections like "Those who operate" aren't worth publishing.
const MIN_WORDS = 5;

const CACHE_TTL_MS = 10 * 60 * 1000;
let cache: { at: number; books: Promise<ExportBook[]> } | null = null;

async function fetchExport(token: string): Promise<ExportBook[]> {
    const books: ExportBook[] = [];
    let cursor: string | null = null;
    do {
        const url = new URL("https://readwise.io/api/v2/export/");
        if (cursor) url.searchParams.set("pageCursor", cursor);
        let res = await fetch(url, { headers: { Authorization: `Token ${token}` } });
        if (res.status === 429) {
            const wait = Number(res.headers.get("Retry-After") || "5");
            await new Promise((r) => setTimeout(r, Math.min(wait, 30) * 1000));
            res = await fetch(url, { headers: { Authorization: `Token ${token}` } });
        }
        if (!res.ok) throw new Error(`Readwise export failed: ${res.status}`);
        const data: { nextPageCursor: string | null; results: ExportBook[] } = await res.json();
        books.push(...data.results.filter((b) => b.category === "books" && !b.is_deleted));
        cursor = data.nextPageCursor;
    } while (cursor);
    return books;
}

function getExport(token: string): Promise<ExportBook[]> {
    if (!cache || Date.now() - cache.at > CACHE_TTL_MS) {
        const books = fetchExport(token);
        cache = { at: Date.now(), books };
        // Don't keep a failed fetch around for the whole TTL.
        books.catch(() => {
            if (cache?.books === books) cache = null;
        });
    }
    return cache.books;
}

function normalize(s: string): string {
    return s
        .normalize("NFKD")
        .replace(/[̀-ͯ]/g, "")
        .toLowerCase()
        .replace(/&/g, " and ")
        .replace(/[^a-z0-9 ]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function titleKey(title: string): string {
    // Drop subtitles: "Reçak: historia ..." -> "recak"
    return normalize(title.split(/[:(]/)[0]);
}

// Surnames from either "Last, First; Last2, First2" or "First Last and First2 Last2".
function surnames(author: string | null): Set<string> {
    const out = new Set<string>();
    if (!author) return out;
    if (author.includes(",")) {
        for (const part of author.split(";")) {
            const last = normalize(part.split(",")[0]);
            if (last) out.add(last.split(" ").pop()!);
        }
    } else {
        for (const part of author.split(/,| and |;/)) {
            const words = normalize(part).split(" ").filter(Boolean);
            if (words.length) out.add(words[words.length - 1]);
        }
    }
    return out;
}

function titlesMatch(a: string, b: string): boolean {
    const x = titleKey(a);
    const y = titleKey(b);
    if (!x || !y) return false;
    // "Choosing Civility The Twenty-five Rules..." vs "Choosing Civility"
    return x === y || x.startsWith(y + " ") || y.startsWith(x + " ");
}

function matches(book: Book, rw: ExportBook): boolean {
    if (!titlesMatch(book.title, rw.title)) return false;
    const a = surnames(book.author);
    const b = surnames(rw.author);
    // Some Readwise books have no author; accept those on title alone.
    if (a.size === 0 || b.size === 0) return true;
    for (const s of a) if (b.has(s)) return true;
    return false;
}

// Readwise's export, or null when Readwise isn't configured or (during
// `next build`) can't be reached. Throws otherwise, so a failed revalidation
// keeps the page it already has.
async function loadExport(): Promise<ExportBook[] | null> {
    const token = process.env.READWISE_TOKEN;
    if (!token) return null;
    try {
        return await getExport(token);
    } catch (error) {
        if (process.env.NEXT_PHASE === "phase-production-build") {
            console.warn(`Skipping Readwise highlights: ${(error as Error).message}`);
            return null;
        }
        throw error;
    }
}

function highlightsFor(book: Book, exported: ExportBook[]): Highlight[] {
    const overrideIds = HIGHLIGHT_OVERRIDES[book.ISBN];
    const sources = overrideIds
        ? exported.filter((rw) => overrideIds.includes(rw.user_book_id))
        : exported.filter((rw) => matches(book, rw));

    const seen = new Set<string>();
    const highlights: Highlight[] = [];
    for (const rw of sources) {
        const sorted = [...rw.highlights].sort((x, y) => (x.location ?? 0) - (y.location ?? 0));
        for (const h of sorted) {
            if (h.is_deleted || h.is_discard) continue;
            if (h.tags?.some((t) => HIDDEN_TAGS.has(t.name.toLowerCase()))) continue;
            const text = (h.text || "").trim();
            if (text.split(/\s+/).length < MIN_WORDS) continue;
            const key = normalize(text);
            if (seen.has(key)) continue;
            seen.add(key);
            highlights.push({
                id: h.id,
                text,
                // Spread so a missing page is omitted: getStaticProps can't serialize undefined.
                ...(h.location_type === "page" && h.location ? { page: h.location } : {}),
            });
        }
    }
    return highlights;
}

/**
 * Highlights for one book, in reading order. Returns [] when Readwise isn't
 * configured or the book has none. Throws if Readwise can't be reached, except
 * during `next build`, so a failed revalidation keeps the page it already has.
 */
export async function getBookHighlights(book: Book): Promise<Highlight[]> {
    const exported = await loadExport();
    return exported ? highlightsFor(book, exported) : [];
}

/**
 * Each book with its number of shown highlights, for the flags on the shelf.
 * Never throws: if Readwise can't be reached, the books keep any count they had.
 */
// The shelf shouldn't wait long on Readwise; without counts it just shows no flags.
const COUNTS_TIMEOUT_MS = 8000;

export async function withHighlightCounts(books: Book[]): Promise<Book[]> {
    let exported: ExportBook[] | null;
    try {
        exported = await Promise.race([
            loadExport(),
            new Promise<never>((_, reject) =>
                setTimeout(() => reject(new Error('Readwise took too long')), COUNTS_TIMEOUT_MS)
            ),
        ]);
    } catch (error) {
        console.warn(`Highlight counts skipped: ${(error as Error).message}`);
        return books;
    }
    if (!exported) return books;
    return books.map((book) => ({ ...book, highlightCount: highlightsFor(book, exported!).length }));
}
