import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { head, list } from "@vercel/blob";
import dotenv from "dotenv";
dotenv.config({ path: ".env.development.local" });

const newsDirectory = path.join(process.cwd(), "content/news");

export interface NewsItem {
  date: string; // ISO date string
  type: "publication" | "talk" | "award" | "position" | "other";
  title: string;
  description?: string;
  link?: string;
  venue?: string; // For talks
  slug: string;
}

export function getNewsSlugs(): string[] {
  if (!fs.existsSync(newsDirectory)) {
    return [];
  }
  return fs
    .readdirSync(newsDirectory)
    .filter((file) => file.endsWith(".md"))
    .map((file) => file.replace(/\.md$/, ""));
}

function readLocalNewsItems(): NewsItem[] {
  return getNewsSlugs().map((slug) => {
    const filePath = path.join(newsDirectory, `${slug}.md`);
    const fileContents = fs.readFileSync(filePath, "utf8");
    const { data } = matter(fileContents);
    return {
      ...(data as Omit<NewsItem, "slug">),
      slug,
    } as NewsItem;
  });
}

async function readBlobNewsItems(): Promise<NewsItem[]> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return [];
  try {
    const { blobs } = await list({
      prefix: "news/",
      token: process.env.BLOB_READ_WRITE_TOKEN,
    });
    return await Promise.all(
      blobs
        .filter((blob) => blob.pathname.endsWith(".md"))
        .map(async (blob) => {
          const response = await fetch(blob.downloadUrl);
          const fileContents = await response.text();
          const { data } = matter(fileContents);
          const slug = blob.pathname.replace("news/", "").replace(/\.md$/, "");
          return {
            ...(data as Omit<NewsItem, "slug">),
            slug,
          } as NewsItem;
        })
    );
  } catch (error: any) {
    console.warn("Failed to fetch news from blob:", error.message);
    return [];
  }
}

// News comes from two places: items uploaded to Vercel Blob, and items kept
// in the repo under content/news. Both are shown; a Blob item wins when the
// same slug exists in both.
export async function getAllNewsItems(): Promise<NewsItem[]> {
  const bySlug = new Map<string, NewsItem>();
  for (const item of readLocalNewsItems()) bySlug.set(item.slug, item);
  for (const item of await readBlobNewsItems()) bySlug.set(item.slug, item);

  return Array.from(bySlug.values())
    .map((item) => {
      const raw = item.date as unknown;
      const date =
        raw instanceof Date ? raw.toISOString().slice(0, 10) : String(raw).slice(0, 10);
      return { ...item, date };
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

export async function getNewsItem(slug: string): Promise<NewsItem | null> {
  // Try to fetch from Vercel Blob first (production)
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const blobPath = `news/${slug}.md`;
      const metadata = await head(blobPath, {
        token: process.env.BLOB_READ_WRITE_TOKEN,
      });

      const response = await fetch(metadata.downloadUrl);
      const fileContents = await response.text();
      const { data } = matter(fileContents);

      return {
        ...(data as Omit<NewsItem, "slug">),
        slug,
      } as NewsItem;
    } catch (error: any) {
      if (!error?.message?.includes("does not exist")) {
        console.warn(`Failed to fetch news item ${slug} from blob:`, error.message);
      }
      // Fall through to local file system fallback
    }
  }

  // Fallback to local file system (development)
  const filePath = path.join(newsDirectory, `${slug}.md`);
  if (!fs.existsSync(filePath)) {
    return null;
  }

  const fileContents = fs.readFileSync(filePath, "utf8");
  const { data } = matter(fileContents);

  return {
    ...(data as Omit<NewsItem, "slug">),
    slug,
  } as NewsItem;
}


