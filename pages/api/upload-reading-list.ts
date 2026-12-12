import { NextApiRequest, NextApiResponse } from 'next';
import { syncBooksFromCsv, findBooksMissingCovers } from "../../scripts/generate-content";
import dotenv from "dotenv";
dotenv.config({ path: ".env.development.local" });
dotenv.config({ path: ".env.local" });

// Configure maxDuration for Next.js 13.5+ (required for long-running operations)
export const maxDuration = 60; // 60 seconds (max for Pro plan, Hobby plan maxes at 10s)

export const config = {
  api: {
    bodyParser: {
      sizeLimit: '4mb', // limit for large CSV files
    },
    responseLimit: false, // Disable response limit for large responses
  },
};

// define expected request body type
type CsvUploadRequest = NextApiRequest & {
  body: string; // body contains raw CSV data as a string
};

// define success and error response types
type SuccessResponse = {
  message: string;
  recordsProcessed: number;
  // Books with no cover in storage. The Shortcut uploads each one's export image
  // (images/{readingListId}.jpeg) to /api/upload-book-cover?isbn={isbn}.
  missingCovers: { isbn: string; readingListId: string }[];
};

type ErrorResponse = {
  message: string;
  error?: string;
};

export default async function handler(
  req: CsvUploadRequest,
  res: NextApiResponse<SuccessResponse | ErrorResponse>
) {
  if (req.method !== 'POST') {
    res.status(405).json({ message: 'Method not allowed' });
    return;
  }

  try {
    // verify API key/auth
    const apiKey = req.headers['x-api-key'];
    if (apiKey !== process.env.UPLOAD_API_KEY) {
      res.status(401).json({ message: 'Unauthorized' });
      return;
    }

    // parse the CSV from the request body
    const csvData = req.body;
    if (!csvData) {
      res.status(400).json({ message: 'Bad Request: CSV data is missing' });
      return;
    }
    
    try{
      console.log('Syncing uploaded CSV to Supabase...');
      // ?covers=export: covers come from the export zip, so skip the online lookup.
      const coversFromExport = req.query.covers === 'export';
      const started = Date.now();
      const newBooks = await syncBooksFromCsv(csvData, { fetchMissingCovers: !coversFromExport });
      console.log(`Synced ${newBooks.length} books in ${Date.now() - started}ms`);
      
      // Every book page carries the whole shelf, so refresh them all, or clicking a book
      // shows a shelf from before this sync. A few at a time, and stop well inside the
      // function's time limit; any left over refresh on their own within the hour (ISR).
      await res.revalidate("/books");
      const deadline = started + 45_000;
      const queue = newBooks.map((b) => b.slug);
      const total = queue.length;
      let refreshed = 0;
      const worker = async () => {
        while (queue.length && Date.now() < deadline) {
          const path = queue.shift()!;
          try {
            await res.revalidate(path);
            refreshed++;
          } catch (revalidateError) {
            console.error(`Failed to revalidate ${path}:`, revalidateError);
          }
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      console.log(`Revalidated /books and ${refreshed}/${total} book pages by ${Date.now() - started}ms`);

      const missing = await findBooksMissingCovers(newBooks);
      res.status(200).json({
        message: 'Successfully updated reading list',
        recordsProcessed: newBooks.length,
        missingCovers: missing.map((b) => ({ isbn: b.ISBN, readingListId: b.readingListId || '' })),
      });
    } catch(error) {
      console.error('Error in CSV processing pipeline:', error);
      res.status(500).json({
        message: 'Error processing CSV and updating books',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  } catch (error) {
    console.error('Error processing upload:', error);
    res.status(500).json({
      message: 'Error processing upload',
      error: error instanceof Error ? error.message : String(error),
    });
  }
}