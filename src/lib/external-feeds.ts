import fs from "node:fs";
import path from "node:path";
import type { MediaItem } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const CACHE_FILE = path.join(DATA_DIR, "feed-cache.json");
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FETCH_TIMEOUT_MS = 7000;

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const VIDEO_TAG_FEEDS = [
  { slug: "sri-lanka-sinhala", label: "Sri Lanka Sinhala", query: "sri lanka sinhala", pages: [1, 2, 3] },
  { slug: "sri-lanka", label: "Sri Lanka", query: "sri lanka", pages: [1, 2] },
  { slug: "fat-girl", label: "Fat Girl", query: "fat girl", pages: [1, 2] },
  { slug: "sinhala", label: "Sinhala", query: "sinhala", pages: [1, 2] },
] as const;

export const ALBUM_SEARCH_QUERIES = [
  { query: "jilhub+sri+lanka", label: "Jilhub Sri Lanka" },
] as const;

interface DiskCache {
  videos?: { expiresAt: number; items: MediaItem[] };
  photos?: { expiresAt: number; items: MediaItem[] };
}

const memoryCache: DiskCache = {};

function readDiskCache(): DiskCache {
  try {
    if (!fs.existsSync(CACHE_FILE)) return {};
    return JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8")) || {};
  } catch {
    return {};
  }
}

function writeDiskCache(next: DiskCache): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CACHE_FILE, JSON.stringify(next));
  } catch {
    // non-fatal if cache write fails
  }
}

async function fetchWithTimeout(url: string, accept = "text/html,application/json"): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: accept,
      },
      cache: "no-store",
    });
  } finally {
    clearTimeout(timer);
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

interface PhWebmasterVideo {
  video_id?: string;
  title?: string;
  duration?: string;
  views?: number;
  default_thumb?: string;
  thumbs?: Array<{ src?: string }>;
  publish_date?: string;
  tags?: Array<{ tag_name?: string }>;
}

/**
 * Fetches multi-page, multi-tag videos from the Webmaster JSON API (matching dating-project's PornhubFeedService)
 * and caches them in memory + disk for instant loading.
 */
export async function getExternalVideos(forceRefresh = false): Promise<MediaItem[]> {
  const now = Date.now();
  if (!forceRefresh && memoryCache.videos && memoryCache.videos.expiresAt > now) {
    return memoryCache.videos.items;
  }

  const disk = readDiskCache();
  if (!forceRefresh && disk.videos && disk.videos.expiresAt > now && disk.videos.items.length > 0) {
    memoryCache.videos = disk.videos;
    return disk.videos.items;
  }

  const jobs: Array<Promise<{ label: string; videos: PhWebmasterVideo[] }>> = [];
  for (const feed of VIDEO_TAG_FEEDS) {
    for (const page of feed.pages) {
      const apiUrl = `https://www.pornhub.com/webmasters/search?search=${encodeURIComponent(
        feed.query
      )}&thumbsize=large_hd&ordering=mostviewed&page=${page}`;
      jobs.push(
        fetchWithTimeout(apiUrl, "application/json")
          .then(async (res) => {
            if (!res.ok) return { label: feed.label, videos: [] };
            const json = (await res.json()) as { videos?: PhWebmasterVideo[] };
            return { label: feed.label, videos: Array.isArray(json.videos) ? json.videos : [] };
          })
          .catch(() => ({ label: feed.label, videos: [] }))
      );
    }
  }

  const results = await Promise.all(jobs);
  const byId = new Map<string, MediaItem>();

  for (const { label, videos } of results) {
    for (const v of videos) {
      const vid = String(v.video_id ?? "").trim();
      if (!vid) continue;

      const thumb = v.default_thumb || v.thumbs?.[0]?.src || "";
      if (!thumb) continue;

      const embedUrl = `https://www.pornhub.com/embed/${encodeURIComponent(vid)}?autoplay=1`;
      const existing = byId.get(vid);
      if (existing) {
        if (!existing.tags?.includes(label)) {
          existing.tags = [...(existing.tags || []), label];
        }
        continue;
      }

      byId.set(vid, {
        id: `ph:${vid}`,
        type: "video",
        title: (v.title || "Featured Video").trim(),
        category: label,
        url: embedUrl,
        embedUrl,
        thumbnailUrl: thumb,
        duration: v.duration || "HD",
        tags: [label],
        source: "external",
        enabled: true,
        views: Number(v.views) || 0,
        createdAt: v.publish_date || new Date().toISOString(),
      });
    }
  }

  const items = Array.from(byId.values());
  if (items.length > 0) {
    const entry = { expiresAt: now + CACHE_TTL_MS, items };
    memoryCache.videos = entry;
    writeDiskCache({ ...disk, videos: entry });
  } else if (disk.videos?.items?.length) {
    return disk.videos.items;
  }

  return items;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

/**
 * Extracts album links and cover/photo images from Pornhub albums search (e.g. jilhub+sri+lanka).
 */
export async function getExternalAlbumPhotos(forceRefresh = false): Promise<MediaItem[]> {
  const now = Date.now();
  if (!forceRefresh && memoryCache.photos && memoryCache.photos.expiresAt > now) {
    return memoryCache.photos.items;
  }

  const disk = readDiskCache();
  if (!forceRefresh && disk.photos && disk.photos.expiresAt > now && disk.photos.items.length > 0) {
    memoryCache.photos = disk.photos;
    return disk.photos.items;
  }

  const collected: MediaItem[] = [];
  const seenUrls = new Set<string>();

  for (const albumSearch of ALBUM_SEARCH_QUERIES) {
    try {
      const searchUrl = `https://www.pornhub.com/albums?search=${albumSearch.query}`;
      const res = await fetchWithTimeout(searchUrl);
      if (!res.ok) continue;
      const html = await res.text();

      // Match all unique album IDs from the search results page
      const albumMap = new Map<string, { albumId: string; title: string; coverUrl: string }>();
      const blockRegex =
        /<li[^>]*id="albumphoto(\d+)"[^>]*>[\s\S]*?data-bkg="([^"]+)"[\s\S]*?(?:title="([^"]*)")?/gi;
      let match: RegExpExecArray | null;
      while ((match = blockRegex.exec(html)) !== null) {
        const albumId = match[1];
        const coverUrl = decodeHtmlEntities(match[2]);
        const title = decodeHtmlEntities(match[3] || "") || albumSearch.label;
        if (albumId && coverUrl && !albumMap.has(albumId)) {
          albumMap.set(albumId, { albumId, title, coverUrl });
        }
      }

      const linkRegex = /href="\/album\/(\d+)"/gi;
      while ((match = linkRegex.exec(html)) !== null) {
        const albumId = match[1];
        if (albumId && !albumMap.has(albumId)) {
          albumMap.set(albumId, { albumId, title: albumSearch.label, coverUrl: "" });
        }
      }

      // Fetch individual photos inside up to 16 albums in parallel
      const topAlbums = Array.from(albumMap.values()).slice(0, 16);
      const albumPages = await Promise.allSettled(
        topAlbums.map(async (alb) => {
          const albRes = await fetchWithTimeout(`https://www.pornhub.com/album/${alb.albumId}`);
          if (!albRes.ok) return { alb, photos: [] as string[] };
          const albHtml = await albRes.text();
          const titleMatch = albHtml.match(/<h1[^>]*>([^<]+)<\/h1>/i);
          const resolvedTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : alb.title;
          const photos: string[] = [];
          const photoRegex = /data-bkg="(https?:\/\/[^"]*phncdn\.com[^"]*)"/gi;
          let pMatch: RegExpExecArray | null;
          while ((pMatch = photoRegex.exec(albHtml)) !== null) {
            const imgUrl = decodeHtmlEntities(pMatch[1]);
            if (imgUrl && !imgUrl.includes("www-static")) {
              photos.push(imgUrl);
            }
          }
          return { alb: { ...alb, title: resolvedTitle || alb.title }, photos };
        })
      );

      for (const result of albumPages) {
        if (result.status !== "fulfilled") continue;
        const { alb, photos } = result.value;
        const urls = photos.length > 0 ? photos : alb.coverUrl ? [alb.coverUrl] : [];
        urls.forEach((imgUrl, idx) => {
          if (seenUrls.has(imgUrl)) return;
          seenUrls.add(imgUrl);
          collected.push({
            id: `ph-album:${alb.albumId}:${idx}`,
            type: "gallery",
            title: alb.title,
            caption: `${albumSearch.label} • Album #${alb.albumId}`,
            category: albumSearch.label,
            url: imgUrl,
            thumbnailUrl: imgUrl,
            source: "external",
            enabled: true,
            views: 0,
            createdAt: new Date().toISOString(),
          });
        });
      }
    } catch {
      // continue if one query fails
    }
  }

  if (collected.length > 0) {
    const entry = { expiresAt: now + CACHE_TTL_MS, items: collected };
    memoryCache.photos = entry;
    writeDiskCache({ ...disk, photos: entry });
  } else if (disk.photos?.items?.length) {
    return disk.photos.items;
  }

  return collected;
}

