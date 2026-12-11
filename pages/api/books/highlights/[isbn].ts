import type { NextApiRequest, NextApiResponse } from "next";
import { getAllBooks } from "../../../../lib/books";
import { getBookHighlights } from "../../../../lib/highlights";

// Highlights for one book, for the phone shelf, which opens books in place
// without loading the book's own page.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const isbn = String(req.query.isbn || "");
    try {
        const books = await getAllBooks();
        const book = books.find((b) => b.ISBN === isbn);
        if (!book) return res.status(404).json({ highlights: [] });
        const highlights = await getBookHighlights(book);
        res.setHeader(
            "Cache-Control",
            "public, max-age=600, s-maxage=3600, stale-while-revalidate=86400"
        );
        return res.status(200).json({ highlights });
    } catch (error) {
        console.warn(`Highlights for ${isbn} failed:`, (error as Error).message);
        return res.status(200).json({ highlights: [] });
    }
}
