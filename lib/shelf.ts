// Geometry and grouping shared by the desktop shelf and the phone stack.

import type { Book } from "./books";

// Page counts between these map linearly onto the thinnest and thickest spine;
// anything outside is clamped, so a 1,400-page brick doesn't take over the shelf.
const THIN_PAGES = 100;
const THICK_PAGES = 800;
// Books without a page count get a typical paperback's thickness.
const DEFAULT_PAGES = 300;

/**
 * How thick a book's spine is, from 0 (thinnest allowed) to 1 (thickest).
 * Linear in pages, like a real book.
 */
export function spineThickness(pageCount: number | null | undefined): number {
    const pages = pageCount && pageCount > 0 ? pageCount : DEFAULT_PAGES;
    const t = (pages - THIN_PAGES) / (THICK_PAGES - THIN_PAGES);
    return Math.min(1, Math.max(0, t));
}

// One flag per this many highlights, and never more than MAX_FLAGS.
const HIGHLIGHTS_PER_FLAG = 5;
const MAX_FLAGS = 5;
const FLAG_COLOURS = ["#E8C547", "#E58B7B", "#7FB2D9", "#8CC08A", "#C79BD6"];

export interface Flag {
    // Across the spine's thickness, 0 = front cover, 1 = back cover.
    at: number;
    colour: string;
}

function hash(s: string): number {
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h;
}

/** Sticky-note flags for a book's Readwise highlights, spread like real ones. Stable per book. */
export function highlightFlags(book: Pick<Book, "ISBN" | "highlightCount">): Flag[] {
    const count = book.highlightCount ?? 0;
    if (count <= 0) return [];
    const n = Math.min(MAX_FLAGS, Math.ceil(count / HIGHLIGHTS_PER_FLAG));
    let h = hash(book.ISBN);
    const flags: Flag[] = [];
    for (let i = 0; i < n; i++) {
        h = (h * 1103515245 + 12345) >>> 0;
        // Even slots with a little wobble, kept off the very edges of the spine.
        const at = 0.18 + (0.64 * (i + 0.5)) / n + (((h >>> 8) % 100) / 100 - 0.5) * (0.4 / n);
        flags.push({ at: Math.min(0.85, Math.max(0.15, at)), colour: FLAG_COLOURS[(hash(book.ISBN) + i) % FLAG_COLOURS.length] });
    }
    return flags;
}

/**
 * Where a book being read keeps its ribbon: 0 = front cover, 1 = back cover,
 * which is how far through it you are. Null when it's finished. Without a
 * progress figure the ribbon sits mid-book.
 */
export function ribbonAt(book: Pick<Book, "date" | "progress">): number | null {
    if (book.date) return null;
    const p = book.progress ?? 50;
    return 0.1 + 0.8 * Math.min(100, Math.max(0, p)) / 100;
}

/** The year a finished book was read in, or null for a book still being read. */
export function readYear(book: Pick<Book, "date">): string | null {
    const m = /^(\d{4})/.exec(book.date || "");
    return m ? m[1] : null;
}

/**
 * The year to mark with bookends before this book: its year when it's the first
 * finished book of that year (books arrive newest first), else null.
 */
export function bookendYearBefore(books: Pick<Book, "date">[], index: number): string | null {
    const year = readYear(books[index]);
    if (!year) return null;
    return index === 0 || readYear(books[index - 1]) !== year ? year : null;
}
