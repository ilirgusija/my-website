import { NextApiRequest, NextApiResponse } from 'next';
import { saveCoverForBook, isbnForReadingListId, hasStoredCover } from '../../scripts/generate-content';

// POST /api/upload-book-cover?id={readingListId}   (or ?isbn=978...)
// Header x-api-key: UPLOAD_API_KEY. Body: the raw image file (JPEG or PNG).
// Stores the cover for a book that's already in the library and sets its spine colour.
// Never replaces an existing cover.
//
// The Shortcut posts every file in the export's images folder with ?id= set to the
// file's name (the reading app names each image by its own id). Anything that isn't a
// book on the shelf, or already has a cover, is skipped with a 200 before the body is
// read, so the Shortcut does no filtering of its own.

export const config = {
  api: { bodyParser: false },
};

const MAX_BYTES = 4 * 1024 * 1024;

async function readBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length;
    if (size > MAX_BYTES) throw new Error('too-large');
    chunks.push(buf);
  }
  // Copy by hand: Buffer.concat's typings reject Buffer[] under this repo's TS/@types/node versions.
  const out = Buffer.alloc(size);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function isJpegOrPng(buf: Buffer): boolean {
  const jpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const png = buf.length > 8 && pngMagic.every((byte, i) => buf[i] === byte);
  return jpeg || png;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    console.warn(`upload-book-cover: rejected ${req.method} request`);
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }
  if (req.headers['x-api-key'] !== process.env.UPLOAD_API_KEY) {
    console.warn('upload-book-cover: missing or wrong x-api-key');
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  // ?id= may come with the file's extension; drop it.
  const id = typeof req.query.id === 'string' ? req.query.id.trim().replace(/\.[A-Za-z0-9]+$/, '') : '';
  let isbn = typeof req.query.isbn === 'string' ? req.query.isbn.trim() : '';
  if (id) {
    if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) {
      console.log(`upload-book-cover: skipped ${JSON.stringify(req.query.id)} (not a reading-list id)`);
      res.status(200).json({ message: 'Skipped: not a reading-list id', skipped: true });
      return;
    }
    try {
      isbn = (await isbnForReadingListId(id)) || '';
    } catch (error) {
      console.error(`Error looking up ${id}:`, error);
      res.status(500).json({ message: 'Error looking up book' });
      return;
    }
    if (!isbn) {
      console.log(`upload-book-cover: skipped ${id} (not on the shelf)`);
      res.status(200).json({ message: 'Skipped: not on the shelf', skipped: true });
      return;
    }
  } else if (!/^[0-9Xx-]{10,17}$/.test(isbn)) {
    console.warn(`upload-book-cover: bad isbn ${JSON.stringify(req.query.isbn)}`);
    res.status(400).json({ message: 'Bad Request: id or isbn query parameter is missing or invalid' });
    return;
  }

  try {
    if (await hasStoredCover(isbn)) {
      console.log(`upload-book-cover: skipped ${isbn} (already has a cover)`);
      res.status(200).json({ message: `Skipped: ${isbn} already has a cover`, skipped: true });
      return;
    }
  } catch (error) {
    console.error(`Error checking cover for ${isbn}:`, error);
    res.status(500).json({ message: 'Error checking cover' });
    return;
  }

  let image: Buffer;
  try {
    image = await readBody(req);
  } catch {
    console.warn(`upload-book-cover: image for ${isbn} is over 4 MB`);
    res.status(413).json({ message: 'Image is larger than 4 MB' });
    return;
  }
  if (!isJpegOrPng(image)) {
    console.warn(
      `upload-book-cover: body for ${isbn} is not JPEG/PNG (${image.length} bytes, content-type ${req.headers['content-type']})`
    );
    res.status(400).json({ message: 'Bad Request: body must be a JPEG or PNG image' });
    return;
  }

  try {
    const result = await saveCoverForBook(isbn, image);
    if (result === 'not-in-library') {
      console.warn(`upload-book-cover: ${isbn} is not in the library`);
      res.status(404).json({ message: `No book with ISBN ${isbn} in the library` });
      return;
    }
    if (result === 'already-has-cover') {
      console.warn(`upload-book-cover: ${isbn} already has a cover`);
      res.status(409).json({ message: `Book ${isbn} already has a cover` });
      return;
    }
    // Refresh the shelf and this book's page (other book pages pick up the new spine
    // colour within the hour). A failed refresh shouldn't fail the upload.
    for (const path of ['/books', `/books/${isbn}`]) {
      try {
        await res.revalidate(path);
      } catch (error) {
        console.error(`Failed to revalidate ${path}:`, error);
      }
    }
    console.log(`Saved cover for ${isbn}`);
    res.status(200).json({ message: `Saved cover for ${isbn}` });
  } catch (error) {
    console.error(`Error saving cover for ${isbn}:`, error);
    res.status(500).json({
      message: 'Error saving cover',
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
