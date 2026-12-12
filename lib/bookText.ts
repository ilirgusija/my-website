import { formatDate } from "./formatDate";

// Display helpers for book titles and authors.

// The reading app exports most names as "Last, First" (and several authors
// separated by ";"), but some come through as "First Last". Show them all as
// "First Last".
function flipName(name: string): string {
    // "Wiener, Norbert." -> drop a stray full stop, but keep initials like "P."
    const parts = name
        .split(",")
        .map((p) => p.trim().replace(/([A-Za-z]{2,})\.$/, "$1"))
        .filter(Boolean);
    const full = parts.length === 2 ? `${parts[1]} ${parts[0]}` : parts.join(", ");
    return full.replace(/\s+/g, " ");
}

export function normalizeAuthor(raw: string): string {
    if (!raw) return "";
    const names = raw.split(";").map(flipName).filter(Boolean);
    if (names.length <= 1) return names[0] || "";
    if (names.length === 2) return `${names[0]} and ${names[1]}`;
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

const PARTICLES = new Set(["le", "la", "de", "da", "di", "du", "van", "von", "der", "den", "del"]);

/** Surname of the first author, for narrow spines ("Ursula K. Le Guin" -> "Le Guin"). */
export function authorSurname(author: string): string {
    const first = author.split(/ and |, /)[0].trim();
    const words = first.split(" ");
    if (words.length < 2) return first;
    const last = words[words.length - 1];
    const before = words[words.length - 2];
    return PARTICLES.has(before.toLowerCase()) ? `${before} ${last}` : last;
}

/** Title without its subtitle, for spines. The full title still shows when a book is open. */
export function spineTitle(title: string): string {
    let t = title.trim();
    const colon = t.indexOf(": ");
    if (colon > 0) {
        t = t.slice(0, colon);
    } else {
        // Some exports lose the colon: "Choosing Civility The Twenty-five Rules ..."
        const m = /^(\S+(?:\s\S+)+?)\s(?:The|A|An)\s[A-Z]/.exec(t);
        if (m && !/^(The|A|An)$/.test(m[1])) t = m[1];
    }
    return t.replace(/^["“](.*)["”]$/, "$1").trim();
}

/** "Read 11 December 2026", or "Reading now, 42% in" for a book not yet finished. */
export function readStatus(book: { date: string; progress?: number | null }): string {
    if (!book.date) {
        return book.progress != null ? `Reading now, ${Math.round(book.progress)}% in` : "Reading now";
    }
    return `Read ${formatDate(book.date) ?? book.date}`;
}
