const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * Human-readable date for display: "11 December 2026", "December 2026" or "2026",
 * depending on how much of the date is known.
 *
 * Takes "YYYY", "YYYY-MM", "YYYY-MM-DD" or a full ISO timestamp (the date part is
 * used as written, so no time zone shifts it a day). Built by hand rather than with
 * toLocaleDateString so the server and the browser always render the same string.
 * Returns null for empty or unparseable input.
 */
export function formatDate(input?: string | null): string | null {
  if (!input) return null;
  const m = String(input).trim().match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?/);
  if (!m) return null;
  const [, y, mo, d] = m;
  const month = mo ? Number(mo) : NaN;
  if (!mo || month < 1 || month > 12) return y;
  const name = MONTHS[month - 1];
  const day = d ? Number(d) : NaN;
  if (!d || day < 1 || day > 31) return `${name} ${y}`;
  return `${day} ${name} ${y}`;
}
