import type { NextApiRequest, NextApiResponse } from "next";
import sharp from "sharp";
import { getSupabaseClient } from "../../../../lib/supabase-garden";

const DEFAULT_COVER_PATH = "/books/null.jpg";
// Covers are never shown wider than ~200px, so 400px covers 2x screens.
const COVER_WIDTH = 400;

function getBooksBucket(): string {
  return process.env.SUPABASE_BOOKS_BUCKET || "book covers";
}

function getBooksPrefix(): string {
  const rawPrefix = process.env.SUPABASE_BOOKS_STORAGE_PREFIX || "";
  return rawPrefix ? rawPrefix.replace(/^\/+/, "").replace(/\/+$/, "") + "/" : "";
}

function isSafeIsbn(isbn: string): boolean {
  return /^[0-9Xx-]+$/.test(isbn);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    res.status(405).json({ message: "Method not allowed" });
    return;
  }

  const isbnParam = req.query.isbn;
  const isbn = Array.isArray(isbnParam) ? isbnParam[0] : isbnParam;
  if (!isbn || !isSafeIsbn(isbn)) {
    res.redirect(307, DEFAULT_COVER_PATH);
    return;
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    res.redirect(307, DEFAULT_COVER_PATH);
    return;
  }

  try {
    const objectPath = `${getBooksPrefix()}${isbn}.jpg`;
    // Serve a small copy from this URL so the CDN and browsers can cache it.
    // Redirecting to a fresh signed link each time meant every cover was
    // re-downloaded at full size on every visit.
    const { data, error } = await supabase
      .storage
      .from(getBooksBucket())
      .download(objectPath);

    if (error || !data) {
      res.redirect(307, DEFAULT_COVER_PATH);
      return;
    }

    const original = Buffer.from(await data.arrayBuffer());
    const resized = await sharp(original)
      .rotate()
      .resize({ width: COVER_WIDTH, withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true })
      .toBuffer();

    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400");
    res.status(200).send(resized);
  } catch {
    res.redirect(307, DEFAULT_COVER_PATH);
  }
}
