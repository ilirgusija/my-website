// Page counts for books the reading app's export didn't give one for, looked up
// by ISBN: Open Library first (one request for the whole shelf), then Google
// Books for what it doesn't know. Only used to size spines, so any failure just
// leaves a book at the default width.

import type { Book } from "./books";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; pages: number | null }>();

async function fetchJson(url: string): Promise<any> {
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json();
}

async function fromOpenLibrary(isbns: string[]): Promise<Map<string, number>> {
    const out = new Map<string, number>();
    for (let i = 0; i < isbns.length; i += 50) {
        const keys = isbns.slice(i, i + 50).map((isbn) => `ISBN:${isbn}`).join(",");
        try {
            const data = await fetchJson(
                `https://openlibrary.org/api/books?bibkeys=${keys}&format=json&jscmd=data`
            );
            for (const [key, value] of Object.entries<any>(data || {})) {
                const pages = Number(value?.number_of_pages);
                if (pages > 0) out.set(key.replace(/^ISBN:/, ""), pages);
            }
        } catch (error) {
            console.warn(`Open Library page counts failed: ${(error as Error).message}`);
        }
    }
    return out;
}

async function fromGoogleBooks(isbn: string): Promise<number | null> {
    const key = process.env.GOOGLE_BOOKS_API_KEY;
    try {
        const data = await fetchJson(
            `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${key ? `&key=${key}` : ""}`
        );
        const pages = Number(data?.items?.[0]?.volumeInfo?.pageCount);
        return pages > 0 ? pages : null;
    } catch {
        return null;
    }
}

/** Fills in pageCount for books that have none. Never throws. */
export async function withPageCounts(books: Book[]): Promise<Book[]> {
    const now = Date.now();
    const missing = books
        .filter((b) => !b.pageCount)
        .map((b) => b.ISBN)
        .filter((isbn) => {
            const hit = cache.get(isbn);
            return !hit || now - hit.at > CACHE_TTL_MS;
        });

    if (missing.length > 0) {
        const found = await fromOpenLibrary(missing);
        const rest = missing.filter((isbn) => !found.has(isbn));
        const google = await Promise.all(rest.map(fromGoogleBooks));
        rest.forEach((isbn, i) => {
            if (google[i]) found.set(isbn, google[i]!);
        });
        for (const isbn of missing) cache.set(isbn, { at: now, pages: found.get(isbn) ?? null });
    }

    return books.map((b) =>
        b.pageCount ? b : { ...b, pageCount: cache.get(b.ISBN)?.pages ?? null }
    );
}
