import { readDataJson, writeDataJson } from "./safe-storage";
import type { MediaItem } from "./types";

const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const FETCH_TIMEOUT_MS = 7000;

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

export const VIDEO_TAG_FEEDS = [
  { slug: "sri-lanka-sinhala", label: "Sri Lanka Sinhala", query: "sri lanka sinhala" },
  { slug: "sri-lanka", label: "Sri Lanka", query: "sri lanka" },
  { slug: "fat-girl", label: "Fat Girl", query: "fat girl" },
  { slug: "sinhala", label: "Sinhala", query: "sinhala" },
  { slug: "amateur", label: "Amateur", query: "amateur homemade" },
] as const;

export const ALBUM_SEARCH_QUERIES = [
  { query: "jilhub+sri+lanka", label: "Jilhub Sri Lanka" },
  { query: "sri+lanka", label: "Sri Lanka" },
  { query: "amateur+asian", label: "Asian Amateur" },
] as const;

export const LIVE_CAM_CATEGORIES = {
  all: { label: "All Live", tag: "Amateur", order: "trending", flag: "🌐", country: "GLOBAL" },
  new: { label: "🔥 New", tag: "Amateur", order: "latest", flag: "✨", country: "GLOBAL" },
  srilankan: { label: "🇱🇰 Sri Lankan", tag: "Desi", order: "trending", flag: "🇱🇰", country: "LK" },
  indian: { label: "🇮🇳 Indian", tag: "Indian", order: "trending", flag: "🇮🇳", country: "IN" },
  ukrainian: { label: "🇺🇦 Ukrainian", tag: "European", order: "trending", flag: "🇺🇦", country: "UA" },
  bigtits: { label: "Big Tits", tag: "Big Tits", order: "trending", flag: "🍒", country: "US" },
  teen: { label: "Teen 18+", tag: "Petite", order: "trending", flag: "💖", country: "US" },
  couples: { label: "Couples", tag: "Homemade", order: "trending", flag: "👩‍❤️‍👨", country: "UK" },
  asian: { label: "Asian", tag: "Asian", order: "trending", flag: "🌸", country: "JP" },
  brunette: { label: "Brunette", tag: "Brunette", order: "trending", flag: "🤎", country: "FR" },
  blonde: { label: "Blonde", tag: "Blonde", order: "trending", flag: "💛", country: "SE" },
} as const;

export type LiveCamCategoryKey = keyof typeof LIVE_CAM_CATEGORIES;

export interface LiveStreamItem {
  id: string;
  username: string;
  status: string;
  videoUrl: string;
  thumbUrl: string;
  viewersCount: number;
  country: string;
  countryFlag: string;
  category: string;
}

const FALLBACK_LIVE_STREAMS: LiveStreamItem[] = [
  {
    id: "fallback-1",
    username: "Amali_LK",
    status: "Live Now • HD",
    videoUrl: "https://media.redgifs.com/SpecificImprobableKagu-mobile.mp4",
    thumbUrl: "https://media.redgifs.com/SpecificImprobableKagu-mobile.jpg",
    viewersCount: 342,
    country: "LK",
    countryFlag: "🇱🇰",
    category: "srilankan",
  },
  {
    id: "fallback-2",
    username: "Sophia_Curves",
    status: "Live Now • HD",
    videoUrl: "https://media.redgifs.com/LightgreyLimePachyderm.mp4",
    thumbUrl: "https://media.redgifs.com/LightgreyLimePachyderm-mobile.jpg",
    viewersCount: 518,
    country: "US",
    countryFlag: "🍒",
    category: "bigtits",
  },
];

interface CacheEntry<T> {
  expiresAt: number;
  items: T[];
}

interface DiskCache {
  videos?: Record<string, CacheEntry<MediaItem>>;
  photos?: Record<string, CacheEntry<MediaItem>>;
  live?: Record<string, CacheEntry<LiveStreamItem>>;
  redgifsToken?: { token: string; expiresAt: number };
}

const memoryCache: DiskCache = {
  videos: {},
  photos: {},
  live: {},
};

function readDiskCache(): DiskCache {
  return readDataJson<DiskCache>("feed-cache.json", {});
}

function writeDiskCache(next: DiskCache): void {
  writeDataJson("feed-cache.json", next);
}

/**
 * Searches all cached batches (memory + disk) for a specific photo or video by ID.
 * Ensures share links (/s/[slug]) resolve the exact item even from page 2+.
 */
export function findCachedMediaById(id: string, type?: "photo" | "video"): MediaItem | undefined {
  if (!id) return undefined;

  const searchMap = (map?: Record<string, CacheEntry<MediaItem>>): MediaItem | undefined => {
    if (!map) return undefined;
    for (const entry of Object.values(map)) {
      if (!entry || !Array.isArray(entry.items)) continue;
      const found = entry.items.find((item) => item.id === id);
      if (found) return found;
    }
    return undefined;
  };

  if (type !== "video") {
    const memPhoto = searchMap(memoryCache.photos);
    if (memPhoto) return memPhoto;
  }
  if (type !== "photo") {
    const memVideo = searchMap(memoryCache.videos);
    if (memVideo) return memVideo;
  }

  const disk = readDiskCache();
  if (type !== "video") {
    const diskPhoto = searchMap(disk.photos);
    if (diskPhoto) return diskPhoto;
  }
  if (type !== "photo") {
    const diskVideo = searchMap(disk.videos);
    if (diskVideo) return diskVideo;
  }

  return undefined;
}

async function fetchWithTimeout(url: string, headers: Record<string, string> = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/json",
        ...headers,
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

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

interface PhWebmasterVideo {
  video_id?: string;
  title?: string;
  duration?: string;
  views?: number;
  default_thumb?: string;
  thumbs?: Array<{ src?: string }>;
  publish_date?: string;
}

/**
 * Fetches paginated multi-tag videos from the Webmaster JSON API (never-ending pagination).
 */
export async function getExternalVideos(forceRefresh = false, batchPage = 1): Promise<MediaItem[]> {
  const safeBatch = Math.max(1, batchPage);
  const cacheKey = `b${safeBatch}`;
  const now = Date.now();

  if (!forceRefresh && memoryCache.videos?.[cacheKey] && memoryCache.videos[cacheKey].expiresAt > now) {
    return memoryCache.videos[cacheKey].items;
  }

  const disk = readDiskCache();
  if (
    !forceRefresh &&
    disk.videos?.[cacheKey] &&
    disk.videos[cacheKey].expiresAt > now &&
    disk.videos[cacheKey].items.length > 0
  ) {
    memoryCache.videos = { ...(memoryCache.videos || {}), [cacheKey]: disk.videos[cacheKey] };
    return disk.videos[cacheKey].items;
  }

  // Each batch fetches 2 API pages per tag so infinite scroll always delivers fresh videos
  const apiPages = [safeBatch * 2 - 1, safeBatch * 2];
  const jobs: Array<Promise<{ label: string; videos: PhWebmasterVideo[] }>> = [];

  for (const feed of VIDEO_TAG_FEEDS) {
    for (const p of apiPages) {
      const apiUrl = `https://www.pornhub.com/webmasters/search?search=${encodeURIComponent(
        feed.query
      )}&thumbsize=large_hd&ordering=mostviewed&page=${p}`;
      jobs.push(
        fetchWithTimeout(apiUrl, { Accept: "application/json" })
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
    memoryCache.videos = { ...(memoryCache.videos || {}), [cacheKey]: entry };
    writeDiskCache({ ...disk, videos: { ...(disk.videos || {}), [cacheKey]: entry } });
  } else if (disk.videos?.[cacheKey]?.items?.length) {
    return disk.videos[cacheKey].items;
  }

  return items;
}

/**
 * Fetches paginated album photos from Pornhub Albums (jilhub+sri+lanka + broader tags on later pages).
 */
export async function getExternalAlbumPhotos(forceRefresh = false, batchPage = 1): Promise<MediaItem[]> {
  const safeBatch = Math.max(1, batchPage);
  const cacheKey = `b${safeBatch}`;
  const now = Date.now();

  if (!forceRefresh && memoryCache.photos?.[cacheKey] && memoryCache.photos[cacheKey].expiresAt > now) {
    return memoryCache.photos[cacheKey].items;
  }

  const disk = readDiskCache();
  if (
    !forceRefresh &&
    disk.photos?.[cacheKey] &&
    disk.photos[cacheKey].expiresAt > now &&
    disk.photos[cacheKey].items.length > 0
  ) {
    memoryCache.photos = { ...(memoryCache.photos || {}), [cacheKey]: disk.photos[cacheKey] };
    return disk.photos[cacheKey].items;
  }

  const collected: MediaItem[] = [];
  const seenUrls = new Set<string>();
  const queryConfig =
    safeBatch === 1
      ? [ALBUM_SEARCH_QUERIES[0]]
      : ALBUM_SEARCH_QUERIES;

  for (const albumSearch of queryConfig) {
    try {
      const searchUrl = `https://www.pornhub.com/albums?search=${albumSearch.query}&page=${safeBatch}`;
      const res = await fetchWithTimeout(searchUrl);
      if (!res.ok) continue;
      const html = await res.text();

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

      const topAlbums = Array.from(albumMap.values()).slice(0, 14);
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
      // continue on failure
    }
  }

  if (collected.length > 0) {
    const entry = { expiresAt: now + CACHE_TTL_MS, items: collected };
    memoryCache.photos = { ...(memoryCache.photos || {}), [cacheKey]: entry };
    writeDiskCache({ ...disk, photos: { ...(disk.photos || {}), [cacheKey]: entry } });
  } else if (disk.photos?.[cacheKey]?.items?.length) {
    return disk.photos[cacheKey].items;
  }

  return collected;
}

async function getRedgifsAuthToken(forceRefresh = false): Promise<string | null> {
  const now = Date.now();
  if (!forceRefresh && memoryCache.redgifsToken && memoryCache.redgifsToken.expiresAt > now) {
    return memoryCache.redgifsToken.token;
  }
  try {
    const res = await fetchWithTimeout("https://api.redgifs.com/v2/auth/temporary", {
      Accept: "application/json",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { token?: string };
    if (!json.token) return null;
    memoryCache.redgifsToken = { token: json.token, expiresAt: now + 10 * 60 * 60 * 1000 };
    return json.token;
  } catch {
    return null;
  }
}

const MODEL_NAMES = [
  "Amali", "Kavindi", "Nethmi", "Rashmi", "Sanduni",
  "Aanya", "Priya", "Elena", "Mila", "Sophia",
  "Chloe", "Yuki", "Sora", "Camila", "Zara",
];

/**
 * Fetches direct MP4 live cam streams from RedGIFs v2 (matching dating-project's LiveCamFeedService).
 */
export async function getLiveCamStreams(
  category: string = "all",
  limit = 24,
  page = 1,
  isRetry = false
): Promise<LiveStreamItem[]> {
  const key = (category.toLowerCase() in LIVE_CAM_CATEGORIES ? category.toLowerCase() : "all") as LiveCamCategoryKey;
  const catConfig = LIVE_CAM_CATEGORIES[key];
  const cacheKey = `${key}:p${page}:${limit}`;
  const now = Date.now();

  if (!isRetry && memoryCache.live?.[cacheKey] && memoryCache.live[cacheKey].expiresAt > now) {
    return shuffleArray(memoryCache.live[cacheKey].items);
  }

  try {
    const token = await getRedgifsAuthToken(isRetry);
    if (!token) return shuffleArray(FALLBACK_LIVE_STREAMS);

    const searchUrl = `https://api.redgifs.com/v2/gifs/search?tags=${encodeURIComponent(
      catConfig.tag
    )}&order=${encodeURIComponent(catConfig.order)}&type=g&count=${Math.max(limit, 20)}&page=${Math.max(1, page)}`;

    const res = await fetchWithTimeout(searchUrl, {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    });

    if (res.status === 401 && !isRetry) {
      return getLiveCamStreams(category, limit, page, true);
    }

    if (!res.ok) {
      return shuffleArray(FALLBACK_LIVE_STREAMS);
    }

    const json = (await res.json()) as {
      gifs?: Array<{
        id?: string;
        userName?: string;
        views?: number;
        urls?: { sd?: string; hd?: string; thumbnail?: string; poster?: string };
      }>;
    };

    const gifs = Array.isArray(json.gifs) ? json.gifs : [];
    const seen = new Set<string>();
    const streams: LiveStreamItem[] = [];

    gifs.forEach((g, idx) => {
      const mp4 = g.urls?.sd || g.urls?.hd;
      if (!mp4 || seen.has(mp4)) return;
      seen.add(mp4);

      const rawName = (g.userName || "").trim();
      const username =
        rawName && rawName.length <= 16 && !/^\d+$/.test(rawName)
          ? rawName.charAt(0).toUpperCase() + rawName.slice(1)
          : `${MODEL_NAMES[idx % MODEL_NAMES.length]}_${10 + ((idx * 7) % 89)}`;

      streams.push({
        id: String(g.id || `live-${idx}`),
        username,
        status: "Live Now • HD",
        videoUrl: mp4,
        thumbUrl: g.urls?.poster || g.urls?.thumbnail || "",
        viewersCount: Math.max(45, Math.min(1800, Number(g.views || 120) % 1800 || 180 + idx * 19)),
        country: catConfig.country,
        countryFlag: catConfig.flag,
        category: key,
      });
    });

    if (streams.length > 0) {
      memoryCache.live = {
        ...(memoryCache.live || {}),
        [cacheKey]: { expiresAt: now + 5 * 60 * 1000, items: streams },
      };
      return shuffleArray(streams);
    }
  } catch {
    // fallback below
  }

  return shuffleArray(FALLBACK_LIVE_STREAMS);
}
