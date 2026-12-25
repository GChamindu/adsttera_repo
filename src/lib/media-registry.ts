import fs from "node:fs";
import path from "node:path";
import { readDataJson, writeDataJson } from "./safe-storage";
import type { MediaItem, MediaType, SiteSettings } from "./types";

const ROOT = process.cwd();

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".gif", ".svg"]);
const VIDEO_EXTS = new Set([".mp4", ".webm", ".mov"]);

const DEFAULT_SETTINGS: SiteSettings = {
  siteName: "MeetVibely Gallery",
  logoText: "MeetVibely",
  initialGalleryLimit: 5,
  galleryBatchSize: 10,
  initialVideoLimit: 3,
  videoBatchSize: 5,
  milestones: [5, 15, 35],
  adsterra: {
    enabled: false,
    topBannerHtml: "",
    inlineBannerHtml: "",
    nativeBannerHtml: "",
    socialBarScriptUrl: "",
    directLinkUrl: "",
  },
};

export function getSettings(): SiteSettings {
  const raw = readDataJson<Partial<SiteSettings>>("settings.json", DEFAULT_SETTINGS);
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    adsterra: { ...DEFAULT_SETTINGS.adsterra, ...(raw.adsterra ?? {}) },
  };
}

export function saveSettings(next: Partial<SiteSettings>): SiteSettings {
  const current = getSettings();
  const merged = {
    ...current,
    ...next,
    adsterra: { ...current.adsterra, ...(next.adsterra ?? {}) },
  };
  writeDataJson("settings.json", merged);
  return merged;
}

function readRegistry(): MediaItem[] {
  const data = readDataJson<MediaItem[]>("registry.json", []);
  return Array.isArray(data) ? data : [];
}

function writeRegistry(items: MediaItem[]): void {
  writeDataJson("registry.json", items);
}

function readExternalUrls(): Array<{ title?: string; url: string; category?: string; caption?: string }> {
  const data = readDataJson<Array<{ title?: string; url: string; category?: string; caption?: string }>>(
    "external.json",
    []
  );
  return Array.isArray(data) ? data : [];
}

function scanFolder(dirPath: string, urlPrefix: string, type: MediaType, allowedExts: Set<string>): MediaItem[] {
  if (!fs.existsSync(dirPath)) {
    return [];
  }
  const files = fs.readdirSync(dirPath).filter((f) => {
    const ext = path.extname(f).toLowerCase();
    return allowedExts.has(ext) && !f.startsWith(".");
  });

  return files.map((file) => {
    const baseName = path.basename(file, path.extname(file));
    const thumbFile = findThumbnail(baseName);
    return {
      id: `${type}:${file}`,
      type,
      title: baseName.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      caption: "",
      category: "Featured",
      url: `${urlPrefix}/${file}`,
      thumbnailUrl: thumbFile ? `/media/thumbnails/${thumbFile}` : undefined,
      duration: type === "gallery" ? undefined : "0:30",
      source: "local",
      enabled: true,
      views: 0,
      createdAt: new Date().toISOString(),
    };
  });
}

function findThumbnail(baseName: string): string | null {
  const thumbDir = path.join(ROOT, "public/media/thumbnails");
  if (!fs.existsSync(thumbDir)) return null;
  for (const ext of [".webp", ".jpg", ".jpeg", ".png"]) {
    if (fs.existsSync(path.join(thumbDir, baseName + ext))) {
      return baseName + ext;
    }
  }
  return null;
}

/**
 * Syncs local folders + data/external.json into the database-backed registry (data/registry.json)
 * while preserving admin edits (enabled flags, captions, categories, view counts).
 */
export function syncAndListMedia(type?: MediaType, includeDisabled = false): MediaItem[] {
  const existing = readRegistry();
  const byId = new Map(existing.map((item) => [item.id, item]));
  const byUrl = new Map(existing.map((item) => [item.url, item]));

  const discovered: MediaItem[] = [
    ...scanFolder(path.join(ROOT, "public/media/gallery"), "/media/gallery", "gallery", IMAGE_EXTS),
    ...scanFolder(path.join(ROOT, "public/media/videos"), "/media/videos", "video", VIDEO_EXTS),
    ...scanFolder(path.join(ROOT, "public/media/previews"), "/media/previews", "preview", VIDEO_EXTS),
  ];

  // Optional data/external.json licensed URLs
  for (const ext of readExternalUrls()) {
    if (!ext.url || !/^https?:\/\//i.test(ext.url)) continue;
    discovered.push({
      id: `ext:${Buffer.from(ext.url).toString("base64url").slice(0, 16)}`,
      type: "gallery",
      title: ext.title || "Community Photo",
      caption: ext.caption || "",
      category: ext.category || "Featured",
      url: ext.url,
      source: "external",
      enabled: true,
      views: 0,
      createdAt: new Date().toISOString(),
    });
  }

  let changed = false;
  for (const item of discovered) {
    if (!byId.has(item.id) && !byUrl.has(item.url)) {
      existing.unshift(item);
      byId.set(item.id, item);
      byUrl.set(item.url, item);
      changed = true;
    }
  }

  if (changed) {
    writeRegistry(existing);
  }

  return existing.filter((item) => {
    if (!includeDisabled && !item.enabled) return false;
    if (type && item.type !== type) return false;
    return true;
  });
}

export function addMediaItem(item: MediaItem): MediaItem {
  const items = readRegistry();
  items.unshift(item);
  writeRegistry(items);
  return item;
}

export function updateMediaItem(id: string, patch: Partial<MediaItem>): MediaItem | null {
  const items = readRegistry();
  const idx = items.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  items[idx] = { ...items[idx], ...patch, id: items[idx].id };
  writeRegistry(items);
  return items[idx];
}

export function deleteMediaItem(id: string): boolean {
  const items = readRegistry();
  const target = items.find((i) => i.id === id);
  if (!target) return false;

  if (target.source === "local" && target.url.startsWith("/media/")) {
    const filePath = path.join(ROOT, "public", target.url);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  writeRegistry(items.filter((i) => i.id !== id));
  return true;
}

export function incrementMediaView(id: string): void {
  const items = readRegistry();
  const idx = items.findIndex((i) => i.id === id);
  if (idx !== -1) {
    items[idx].views = (items[idx].views || 0) + 1;
    writeRegistry(items);
  }
}

