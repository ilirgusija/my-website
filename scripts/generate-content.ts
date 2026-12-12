import fs from 'fs';
import path from 'path';
import { parse } from 'csv-parse/sync';
import dotenv from 'dotenv';
import tinycolor from 'tinycolor2';
import sharp from 'sharp';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient, hasSupabaseConfig } from '../lib/supabase-garden';

dotenv.config({ path: '.env.development.local' });
dotenv.config({ path: '.env.local' });

export interface ProcessedBook {
    ISBN: string;
    title: string;
    author: string;
    date: string;
    rating: number;
    coverImage: string;
    spineColor: string;
    textColor: string;
    slug: string;
    summary: string;
    pageCount: number | null;
    // Percent read (0-100), only for books still being read.
    progress: number | null;
    // The reading app's own id. Export images are named `${readingListId}.jpeg`, so the
    // cover route uses it to find which book an image belongs to.
    readingListId?: string;
}

interface LibraryBookRow {
    isbn: string;
    title: string;
    author: string;
    finished_date: string;
    rating: number;
    cover_image: string;
    spine_color: string;
    text_color: string;
    slug: string;
    summary: string;
    page_count: number | null;
    progress: number | null;
    reading_list_id: string | null;
}

// Added by the 20261212 migrations. Until one is applied, sync without it.
const NEWER_COLUMNS = ['page_count', 'progress', 'reading_list_id'] as const;

function rgbToHex(r: number, g: number, b: number): string {
    const toHex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

async function fetchCoverAndTextColours(
    imageURL: string,
    supabase: SupabaseClient | null,
    bucket: string,
    objectPath: string,
    retries = 2
): Promise<{ spineColor: string; textColor: string }> {
    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            let imageBuffer: Buffer;
            if (supabase) {
                const { data, error } = await supabase.storage.from(bucket).download(objectPath);
                if (error) throw new Error(error.message);
                const arrayBuffer = await data.arrayBuffer();
                imageBuffer = Buffer.from(arrayBuffer);
            } else {
                const response = await fetch(imageURL);
                if (!response.ok) {
                    throw new Error(`Failed to fetch image: ${response.status} ${response.statusText}`);
                }
                const arrayBuffer = await response.arrayBuffer();
                imageBuffer = Buffer.from(arrayBuffer);
            }
            return await colorsFromImage(imageBuffer);
        } catch (error) {
            if (attempt === retries) throw error;
            await new Promise((resolve) => setTimeout(resolve, 200 * attempt));
        }
    }
    throw new Error('Unexpected color extraction failure');
}

async function colorsFromImage(imageBuffer: Buffer): Promise<{ spineColor: string; textColor: string }> {
    if (!imageBuffer.length) {
        throw new Error('Image buffer is empty');
    }

    const { data: pixels, info } = await sharp(imageBuffer)
        // Downsample to make mode extraction fast and stable.
        .resize(120, 180, { fit: 'inside' })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

    const colorFrequency = new Map<string, number>();
    const channels = info.channels;
    const binSize = 24;

    for (let i = 0; i < pixels.length; i += channels) {
        const r = pixels[i];
        const g = pixels[i + 1];
        const b = pixels[i + 2];
        const a = channels > 3 ? pixels[i + 3] : 255;
        if (a < 32) continue;

        const qr = Math.min(255, Math.round(r / binSize) * binSize);
        const qg = Math.min(255, Math.round(g / binSize) * binSize);
        const qb = Math.min(255, Math.round(b / binSize) * binSize);
        const key = `${qr},${qg},${qb}`;
        colorFrequency.set(key, (colorFrequency.get(key) || 0) + 1);
    }

    if (colorFrequency.size === 0) {
        throw new Error('No opaque pixels found in image');
    }

    let dominantKey = '';
    let dominantCount = -1;
    for (const [key, count] of colorFrequency.entries()) {
        if (count > dominantCount) {
            dominantKey = key;
            dominantCount = count;
        }
    }

    const [r, g, b] = dominantKey.split(',').map(Number);
    const spineColor = rgbToHex(r, g, b);
    const textColor = tinycolor(spineColor).isDark() ? '#FFFFFF' : '#000000';
    return { spineColor, textColor };
}

function rowToBook(row: LibraryBookRow): ProcessedBook {
    return {
        ISBN: row.isbn,
        title: row.title,
        author: row.author,
        date: row.finished_date,
        rating: row.rating,
        coverImage: row.cover_image,
        spineColor: row.spine_color,
        textColor: row.text_color,
        slug: row.slug,
        summary: row.summary || '',
        pageCount: row.page_count ?? null,
        progress: row.progress ?? null,
        readingListId: row.reading_list_id || undefined,
    };
}

function bookToRow(book: ProcessedBook): LibraryBookRow {
    return {
        isbn: book.ISBN,
        title: book.title,
        author: book.author,
        finished_date: book.date,
        rating: book.rating,
        cover_image: book.coverImage,
        spine_color: book.spineColor,
        text_color: book.textColor,
        slug: book.slug,
        summary: book.summary || '',
        page_count: book.pageCount,
        progress: book.progress,
        reading_list_id: book.readingListId || null,
    };
}

// First non-empty value among a column's possible spellings.
// Header names vary in case and spacing between exports, so match them loosely.
const headerKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

function field(record: Record<string, string>, ...names: string[]): string {
    const wanted = new Set(names.map(headerKey));
    for (const [key, raw] of Object.entries(record)) {
        if (!wanted.has(headerKey(key))) continue;
        const value = (raw || '').trim();
        if (value) return value;
    }
    return '';
}

function positiveNumber(raw: string): number | null {
    const n = Number(raw.replace(/[%,\s]/g, ''));
    return Number.isFinite(n) && n > 0 ? n : null;
}

function getSupabaseBooksBucket(): string {
    return process.env.SUPABASE_BOOKS_BUCKET || 'book covers';
}

function getSupabaseBooksPrefix(): string {
    const rawPrefix = process.env.SUPABASE_BOOKS_STORAGE_PREFIX || '';
    return rawPrefix
        ? rawPrefix.replace(/^\/+/, '').replace(/\/+$/, '') + '/'
        : '';
}

function getSupabaseBooksObjectPath(isbn: string): string {
    return `${getSupabaseBooksPrefix()}${isbn}.jpg`;
}

function encodeStoragePath(pathValue: string): string {
    return pathValue
        .split('/')
        .filter(Boolean)
        .map((segment) => encodeURIComponent(segment))
        .join('/');
}

function getSupabaseBooksCoverUrl(isbn: string): string {
    const supabaseUrl =
        process.env.SUPABASE_URL ||
        process.env.DB_SUPA_SUPABASE_URL ||
        process.env.NEXT_PUBLIC_SUPABASE_URL ||
        process.env.NEXT_PUBLIC_DB_SUPA_SUPABASE_URL;

    if (!supabaseUrl) return '/books/null.jpg';

    const bucket = getSupabaseBooksBucket();
    const objectPath = getSupabaseBooksObjectPath(isbn);

    // Supabase public object URL format:
    // {SUPABASE_URL}/storage/v1/object/public/{bucket}/{prefix}{filename}
    return `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/${encodeStoragePath(bucket)}/${encodeStoragePath(objectPath)}`;
}

export function csvToJSON(
    csvData: string | Buffer,
    existingByIsbn: Map<string, ProcessedBook> = new Map()
): ProcessedBook[] {
    const records = parse(csvData, {
        columns: true,
        skip_empty_lines: true,
    }) as Record<string, string>[];

    const books: ProcessedBook[] = [];

    // Logged so the real export's column names can be checked in the deployment logs.
    if (records[0]) console.log(`Reading list CSV columns: ${Object.keys(records[0]).join(' | ')}`);
    const hasPageCount = records[0] && field(
        Object.fromEntries(Object.keys(records[0]).map((k) => [k, 'x'])),
        'Page Count', 'Pages', 'Number of Pages', 'Page Count (Print)'
    );
    if (records[0] && !hasPageCount) console.warn('Reading list CSV has no page count column; spines will use the default width.');

    for (const record of records) {
        const isbn = (record['ISBN-13'] || '').trim();
        const title = (record['Title'] || '').trim();
        const finishedReading = (
            record['Finished Reading'] ||
            record['Finished Reading '] ||
            record['finished reading'] ||
            record['FinishedReading'] ||
            ''
        ).trim();
        const didNotFinish = (
            record['Did Not Finish'] ||
            record['Did Not Finish '] ||
            record['did not finish'] ||
            record['DidNotFinish'] ||
            ''
        )
            .trim()
            .toUpperCase();

        const startedReading = field(record, 'Started Reading');

        if (!isbn || !title) continue;
        if (didNotFinish === 'Y' || didNotFinish === 'YES') continue;
        // Finished books, plus books being read now (started, not finished, not paused; shown with a ribbon).
        // Paused books (the Paused column holds a date) stay off the shelf until resumed.
        const paused = !!field(record, 'Paused');
        const reading = !finishedReading && !!startedReading && !paused;
        if (!finishedReading && !reading) continue;

        const pages = positiveNumber(field(record, 'Page Count', 'Pages', 'Number of Pages', 'Page Count (Print)'));
        const pageCount = pages ? Math.round(pages) : null;
        let progress: number | null = null;
        if (reading) {
            const percent = positiveNumber(field(record, 'Current Percentage', 'Progress', 'Percent Complete'));
            const currentPage = positiveNumber(field(record, 'Current Page'));
            if (percent !== null) progress = percent;
            else if (currentPage !== null && pageCount) progress = (100 * currentPage) / pageCount;
            if (progress !== null) progress = Math.min(100, Math.max(0, Math.round(progress)));
        }

        const existing = existingByIsbn.get(isbn);
        const rawRating = Number(record['Rating'] || 0);
        const rating = Number.isFinite(rawRating) ? rawRating * 2 : 0;

        books.push({
            ISBN: isbn,
            title,
            author: (record['Authors'] || '').replace(/[\\,\s]+$/, '').trim() || 'Unknown',
            date: reading ? '' : finishedReading,
            rating,
            coverImage: getSupabaseBooksCoverUrl(isbn),
            spineColor: existing?.spineColor || '#FFFFFF',
            textColor: existing?.textColor || '#000000',
            slug: `/books/${isbn}`,
            summary: record['Notes'] || existing?.summary || '',
            pageCount,
            progress,
            readingListId: (record['Reading List ID'] || '').trim() || undefined,
        });
    }

    // Books still being read first, then newest first.
    books.sort((a, b) =>
        !a.date !== !b.date
            ? !a.date ? -1 : 1
            : new Date(b.date).getTime() - new Date(a.date).getTime()
    );
    return books;
}

// Covers live in Supabase Storage as `${prefix}${isbn}.jpg`. Nothing else uploads them,
// so when a new book arrives without one, fetch it once and store it.
async function backfillCover(
    supabase: SupabaseClient,
    bucket: string,
    isbn: string
): Promise<boolean> {
    const sources = [`https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`];
    const googleKey = process.env.GOOGLE_BOOKS_API_KEY;
    try {
        const res = await fetch(
            `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${googleKey ? `&key=${googleKey}` : ''}`
        );
        if (res.ok) {
            const data: any = await res.json();
            const thumb = data?.items?.[0]?.volumeInfo?.imageLinks?.thumbnail as string | undefined;
            if (thumb) sources.push(thumb.replace(/^http:/, 'https:'));
        }
    } catch {
        // Google Books is optional; fall through to whatever sources we have.
    }

    for (const url of sources) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;
            const buf = Buffer.from(await res.arrayBuffer());
            if (buf.length < 1000) continue; // placeholder / 1x1 images
            const { error } = await supabase.storage
                .from(bucket)
                .upload(getSupabaseBooksObjectPath(isbn), buf, { contentType: 'image/jpeg', upsert: false });
            if (error && !/exists/i.test(error.message)) throw new Error(error.message);
            return true;
        } catch (error: any) {
            console.warn(`Cover backfill from ${url} failed for ${isbn}: ${error?.message || String(error)}`);
        }
    }
    return false;
}

async function applyBookColors(
    books: ProcessedBook[],
    existingByIsbn: Map<string, ProcessedBook>,
    supabase: SupabaseClient | null,
    fetchMissingCovers = true
): Promise<ProcessedBook[]> {
    const bucket = getSupabaseBooksBucket();
    return Promise.all(
        books.map(async (book) => {
            const existing = existingByIsbn.get(book.ISBN);
            // Colours only change with the cover, so reuse stored ones; extract for new books only.
            const hasStoredColors =
                !!existing &&
                !(existing.spineColor === '#FFFFFF' && existing.textColor === '#000000');
            if (hasStoredColors) {
                return { ...book, spineColor: existing!.spineColor, textColor: existing!.textColor };
            }

            const extract = () =>
                fetchCoverAndTextColours(
                    book.coverImage,
                    supabase,
                    bucket,
                    getSupabaseBooksObjectPath(book.ISBN)
                );
            try {
                let colors;
                try {
                    colors = await extract();
                } catch (firstError) {
                    // Most likely the cover isn't in storage yet (new book). Fetch it, then retry once.
                    if (!supabase || !fetchMissingCovers || !(await backfillCover(supabase, bucket, book.ISBN))) {
                        throw firstError;
                    }
                    colors = await extract();
                }
                return {
                    ...book,
                    spineColor: colors.spineColor,
                    textColor: colors.textColor,
                };
            } catch (error: any) {
                console.warn(
                    `Failed to extract cover colors for ${book.ISBN}: ${error?.message || String(error)}`
                );
                return {
                    ...book,
                    spineColor: existing?.spineColor || '#FFFFFF',
                    textColor: existing?.textColor || '#000000',
                };
            }
        })
    );
}

export interface SyncOptions {
    // false: don't look covers up online; the caller uploads missing ones itself (export images).
    fetchMissingCovers?: boolean;
}

export async function syncBooksFromCsv(
    csvData: string | Buffer,
    { fetchMissingCovers = true }: SyncOptions = {}
): Promise<ProcessedBook[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
        throw new Error(
            'Supabase not configured. Set SUPABASE_URL (or DB_SUPA_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY.'
        );
    }

    const { data: existingRows, error: readError } = await supabase
        .from('library_books')
        .select('*');
    if (readError) throw new Error(`Failed to read existing books: ${readError.message}`);

    const existingByIsbn = new Map<string, ProcessedBook>();
    for (const row of (existingRows || []) as LibraryBookRow[]) {
        existingByIsbn.set(row.isbn, rowToBook(row));
    }

    const parsedBooks = csvToJSON(csvData, existingByIsbn);
    const books = await applyBookColors(parsedBooks, existingByIsbn, supabase, fetchMissingCovers);
    if (books.length === 0) return [];

    let rows: Partial<LibraryBookRow>[] = books.map(bookToRow);
    const BATCH_SIZE = 100;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
        const batch = rows.slice(i, i + BATCH_SIZE);
        let { error } = await supabase.from('library_books').upsert(batch, {
            onConflict: 'isbn',
        });
        const missingColumns = error ? NEWER_COLUMNS.filter((c) => error!.message.includes(`'${c}'`)) : [];
        if (missingColumns.length > 0) {
            // A newer migration hasn't been applied yet. Sync the rest.
            console.warn(`library_books is missing newer columns; syncing without them: ${error!.message}`);
            rows = rows.map((row) => {
                const copy = { ...row };
                for (const c of missingColumns) delete copy[c];
                return copy;
            });
            ({ error } = await supabase.from('library_books').upsert(rows.slice(i, i + BATCH_SIZE), {
                onConflict: 'isbn',
            }));
        }
        if (error) throw new Error(`Failed to upsert books: ${error.message}`);
    }

    const currentIsbns = new Set(books.map((b) => b.ISBN));
    const staleIsbns = (existingRows || [])
        .map((row: any) => row.isbn as string)
        .filter((isbn) => !currentIsbns.has(isbn));
    if (staleIsbns.length > 0) {
        const { error } = await supabase
            .from('library_books')
            .delete()
            .in('isbn', staleIsbns);
        if (error) throw new Error(`Failed to delete stale books: ${error.message}`);
    }

    return books;
}

// Books whose cover isn't in storage yet.
export async function findBooksMissingCovers(books: ProcessedBook[]): Promise<ProcessedBook[]> {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase not configured.');
    const prefix = getSupabaseBooksPrefix().replace(/\/$/, '');
    const present = new Set<string>();
    const PAGE = 1000;
    for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await supabase.storage
            .from(getSupabaseBooksBucket())
            .list(prefix, { limit: PAGE, offset });
        if (error) throw new Error(`Failed to list covers: ${error.message}`);
        for (const obj of data || []) present.add(obj.name);
        if (!data || data.length < PAGE) break;
    }
    return books.filter((b) => !present.has(`${b.ISBN}.jpg`));
}

// The ISBN of the book with this reading-list id, if it's in the library.
export async function isbnForReadingListId(readingListId: string): Promise<string | null> {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase not configured.');
    const { data, error } = await supabase
        .from('library_books')
        .select('isbn')
        .ilike('reading_list_id', readingListId)
        .limit(1);
    if (error) throw new Error(`Failed to look up reading-list id: ${error.message}`);
    return data && data.length > 0 ? (data[0] as { isbn: string }).isbn : null;
}

// Whether a cover is already in storage for this ISBN.
export async function hasStoredCover(isbn: string): Promise<boolean> {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase not configured.');
    const name = `${isbn}.jpg`;
    const { data, error } = await supabase.storage
        .from(getSupabaseBooksBucket())
        .list(getSupabaseBooksPrefix().replace(/\/$/, ''), { search: name, limit: 10 });
    if (error) throw new Error(`Failed to check cover: ${error.message}`);
    return (data || []).some((obj) => obj.name === name);
}

// Store an uploaded cover for a book already in library_books and set its spine colours.
// Never replaces an existing cover.
export async function saveCoverForBook(
    isbn: string,
    image: Buffer
): Promise<'saved' | 'not-in-library' | 'already-has-cover'> {
    const supabase = getSupabaseClient();
    if (!supabase) throw new Error('Supabase not configured.');

    const { data: row, error: readError } = await supabase
        .from('library_books')
        .select('isbn')
        .eq('isbn', isbn)
        .maybeSingle();
    if (readError) throw new Error(`Failed to read book: ${readError.message}`);
    if (!row) return 'not-in-library';

    // Covers are stored and served as `${isbn}.jpg`, so convert anything that isn't JPEG.
    const { format } = await sharp(image).metadata();
    const jpeg = format === 'jpeg' ? image : await sharp(image).jpeg({ quality: 85 }).toBuffer();
    const { error: uploadError } = await supabase.storage
        .from(getSupabaseBooksBucket())
        .upload(getSupabaseBooksObjectPath(isbn), jpeg, { contentType: 'image/jpeg', upsert: false });
    if (uploadError) {
        if (/exists/i.test(uploadError.message)) return 'already-has-cover';
        throw new Error(`Failed to upload cover: ${uploadError.message}`);
    }

    const { spineColor, textColor } = await colorsFromImage(jpeg);
    const { error: updateError } = await supabase
        .from('library_books')
        .update({ spine_color: spineColor, text_color: textColor })
        .eq('isbn', isbn);
    if (updateError) throw new Error(`Failed to update colours: ${updateError.message}`);
    return 'saved';
}

export async function syncBooksFromLocalCsv(csvPath = path.join(process.cwd(), 'reading-list.csv')): Promise<ProcessedBook[]> {
    if (!fs.existsSync(csvPath)) {
        throw new Error(`CSV file not found: ${csvPath}`);
    }
    const csvData = fs.readFileSync(csvPath, 'utf8');
    return syncBooksFromCsv(csvData);
}

// Backwards-compatible export name used by API route.
export async function books(): Promise<ProcessedBook[]> {
    return syncBooksFromLocalCsv();
}

async function main() {
    try {
        if (!hasSupabaseConfig()) {
            console.warn('Skipping books sync: Supabase env vars are missing.');
            return;
        }
        if (!fs.existsSync(path.join(process.cwd(), 'reading-list.csv'))) {
            console.warn('Skipping books sync: reading-list.csv not found.');
            return;
        }
        const synced = await syncBooksFromLocalCsv();
        console.log(`Synced ${synced.length} books to Supabase.`);
    } catch (error: any) {
        // Keep build resilient.
        console.error(`Books sync failed: ${error.message || String(error)}`);
        console.warn('Build will continue without syncing books.');
    }
}

main();
