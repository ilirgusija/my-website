/**
 * URL helpers for the notes section (formerly /garden).
 *
 * Note HTML synced before the rename still links to /garden/<slug>, so
 * everything that reads hrefs accepts both prefixes and writes /notes.
 */

export const NOTES_BASE = '/notes';

/** CSS selector matching links to a note, under either prefix. */
export const NOTE_LINK_SELECTOR = 'a[href^="/notes/"], a[href^="/garden/"]';

const NOTE_HREF = /^\/(?:notes|garden)(?=\/|$|#|\?)/;

export function noteHref(slug: string, anchor = ''): string {
  return `${NOTES_BASE}/${slug}${anchor}`;
}

/** True for /notes/... and legacy /garden/... hrefs. */
export function isNoteHref(href: string | undefined | null): href is string {
  return !!href && NOTE_HREF.test(href);
}

/** Rewrite a legacy /garden href to /notes; other hrefs are returned as is. */
export function normalizeNoteHref(href: string): string {
  return href.replace(NOTE_HREF, NOTES_BASE);
}

/** "/notes/a/b#c" (or "/garden/...") → "a/b#c"; null if not a note link. */
export function noteSlugFromHref(href: string): string | null {
  const match = href.match(/^\/(?:notes|garden)\/(.+)/);
  return match ? match[1] : null;
}
