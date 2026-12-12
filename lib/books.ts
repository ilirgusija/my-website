import { devBooks } from "./dev-data";
import dotenv from "dotenv";
import { getSupabaseClient, hasSupabaseConfig } from "./supabase-garden";
import { normalizeAuthor } from "./bookText";
dotenv.config({ path: ".env.development.local" });
dotenv.config({ path: ".env.local" });

export interface Book {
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
    // From the reading app's export. Null when it doesn't give one.
    pageCount: number | null;
    // Percent read, 0-100, for books still being read (empty `date`). Null otherwise.
    progress: number | null;
    // Readwise highlights shown on the site. Filled in by the books page.
    highlightCount?: number;
}

/** A book that's been started but not finished. Its `date` is empty. */
export function isReading(book: Pick<Book, "date">): boolean {
    return !book.date;
}

/** Books still being read first, then the rest newest first. */
export function compareBooks(a: Pick<Book, "date">, b: Pick<Book, "date">): number {
    if (isReading(a) !== isReading(b)) return isReading(a) ? -1 : 1;
    return new Date(b.date).getTime() - new Date(a.date).getTime();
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
    page_count?: number | null;
    progress?: number | null;
}

function rowToBook(row: LibraryBookRow): Book {
    const encodedIsbn = encodeURIComponent(row.isbn);
    return {
        ISBN: row.isbn,
        title: row.title,
        author: normalizeAuthor(row.author),
        date: row.finished_date,
        rating: row.rating,
        coverImage: `/api/books/cover/${encodedIsbn}`,
        spineColor: row.spine_color,
        textColor: row.text_color,
        slug: row.slug,
        summary: row.summary || "",
        // getStaticProps can't serialize undefined, and older rows may lack the columns.
        pageCount: row.page_count ?? null,
        progress: row.progress ?? null,
    };
}

export async function getAllBooks(): Promise<Book[]> {
    try {
        if (!hasSupabaseConfig()) {
            if (process.env.NODE_ENV === "development") {
                return devBooks;
            }
            return [];
        }

        const supabase = getSupabaseClient();
        if (!supabase) return process.env.NODE_ENV === "development" ? devBooks : [];

        const { data, error } = await supabase
            .from("library_books")
            .select("*");
        if (error) throw new Error(error.message);

        const books = ((data || []) as LibraryBookRow[]).map(rowToBook);
        books.sort(compareBooks);
        return books;
    } catch(error) {
        if (process.env.NODE_ENV === 'development') {
            return devBooks;
        }
        console.warn("Books data not found - returning empty array. Build will continue without books.");
        return [];
    }
}

export async function getAllSlugs(): Promise<string[]> {
    const data = await getAllBooks();
    return data.map((item) => item.slug);
}

// Optimized function to fetch only slugs (for getStaticPaths)
export async function getBookSlugsOnly(): Promise<string[]> {
    try {
        if (!hasSupabaseConfig()) {
            if (process.env.NODE_ENV === "development") {
                return devBooks.map((book: Book) => book.slug);
            }
            return [];
        }

        const supabase = getSupabaseClient();
        if (!supabase) return process.env.NODE_ENV === "development" ? devBooks.map((book: Book) => book.slug) : [];

        const { data, error } = await supabase
            .from("library_books")
            .select("slug");
        if (error) throw new Error(error.message);

        const slugs = (data || []).map((r: any) => r.slug).filter(Boolean);
        return slugs;
    } catch(error) {
        if (process.env.NODE_ENV === 'development') {
            return devBooks.map((book: Book) => book.slug);
        }
        console.warn("Book slugs not found - returning empty array. Build will continue without books.");
        return [];
    }
}

export interface Content<TMetadata = { [key: string]: any }> {
  metadata: TMetadata;
  source: string;
}

export type MaybeContent<TMetadata> = Content<TMetadata> | undefined;

export async function getBook(slug: string, books: Book[]): Promise<MaybeContent<Book>> {
    // Ensure the slug has the /books/ prefix for matching
    const fullSlug = slug.startsWith('/books/') ? slug : `/books/${slug}`;
    const book = books.find(b => b.slug === fullSlug);
    if (!book) {
        return undefined;
    }

    return {
        metadata: book,
        source: book.summary, // Assuming 'source' here refers to the content of the review or additional notes.
    };
}

