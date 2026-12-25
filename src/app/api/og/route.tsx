import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { findCachedMediaById } from "@/lib/external-feeds";
import { syncAndListMedia } from "@/lib/media-registry";

export const runtime = "nodejs";

const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  // Handle local public media files (e.g. /media/gallery/...)
  if (url.startsWith("/media/")) {
    try {
      const safeRel = path.normalize(url).replace(/^(\.\.[/\\])+/, "");
      const absPath = path.join(process.cwd(), "public", safeRel);
      if (fs.existsSync(absPath)) {
        return fs.readFileSync(absPath);
      }
    } catch {
      return null;
    }
    return null;
  }

  if (!/^https?:\/\//i.test(url)) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const parsed = new URL(url);
    const isPhn = /\.phncdn\.com$/i.test(parsed.hostname);
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "image/jpeg,image/png,image/webp,image/avif,image/*,*/*;q=0.8",
        ...(isPhn ? { Referer: "https://www.pornhub.com/" } : {}),
      },
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength === 0 || arr.byteLength > 8_000_000) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function buildFallbackOgJpeg(title: string, subtitle: string): Promise<Buffer> {
  const safeTitle = escapeXml(title.slice(0, 54));
  const safeSubtitle = escapeXml(subtitle.slice(0, 88));

  const svg = `<svg width="${OG_WIDTH}" height="${OG_HEIGHT}" viewBox="0 0 ${OG_WIDTH} ${OG_HEIGHT}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#2d0059"/>
        <stop offset="55%" stop-color="#7200D9"/>
        <stop offset="100%" stop-color="#FF1493"/>
      </linearGradient>
    </defs>
    <rect width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="url(#bg)"/>
    <rect x="52" y="42" width="250" height="52" rx="26" fill="rgba(114,0,217,0.92)"/>
    <text x="177" y="76" text-anchor="middle" font-family="sans-serif" font-size="24" font-weight="700" fill="#ffffff">MeetVibely VIP</text>
    <rect x="910" y="42" width="238" height="52" rx="26" fill="rgba(255,20,147,0.92)"/>
    <text x="1029" y="76" text-anchor="middle" font-family="sans-serif" font-size="22" font-weight="700" fill="#ffffff">HD • Unlock +10</text>
    <text x="52" y="490" font-family="sans-serif" font-size="48" font-weight="800" fill="#ffffff">${safeTitle}</text>
    <text x="52" y="548" font-family="sans-serif" font-size="26" fill="rgba(255,255,255,0.92)">${safeSubtitle}</text>
  </svg>`;

  return sharp(Buffer.from(svg))
    .jpeg({ quality: 84, progressive: true, mozjpeg: true })
    .toBuffer();
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = (searchParams.get("title") || "MeetVibely Gallery").slice(0, 68);
  const subtitle = (
    searchParams.get("subtitle") || "Exclusive HD Photos, Trending Videos & Live Cams"
  ).slice(0, 96);

  let imgUrl = searchParams.get("img") || "";
  const itemId = searchParams.get("id") || "";
  const itemType = searchParams.get("type") === "video" ? "video" : "photo";

  if (!imgUrl && itemId) {
    const cached =
      findCachedMediaById(itemId, itemType) ||
      syncAndListMedia().find((m) => m.id === itemId);
    if (cached) {
      imgUrl = itemType === "video" ? cached.thumbnailUrl || "" : cached.url || cached.thumbnailUrl || "";
    }
  }

  let jpegBuffer: Buffer | null = null;

  if (imgUrl) {
    const rawBuf = await fetchImageBuffer(imgUrl);
    if (rawBuf) {
      try {
        // Resize & smart-crop to exact 1200x630 (1.91:1) progressive JPEG (<200KB)
        // Recommended by WhatsApp (<300KB), Facebook, Telegram, X (summary_large_image), LinkedIn
        jpegBuffer = await sharp(rawBuf)
          .rotate()
          .resize(OG_WIDTH, OG_HEIGHT, {
            fit: "cover",
            position: "attention",
          })
          .jpeg({
            quality: 82,
            progressive: true,
            mozjpeg: true,
          })
          .toBuffer();
      } catch {
        jpegBuffer = null;
      }
    }
  }

  if (!jpegBuffer) {
    jpegBuffer = await buildFallbackOgJpeg(title, subtitle);
  }

  return new NextResponse(new Uint8Array(jpegBuffer), {
    status: 200,
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": String(jpegBuffer.byteLength),
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
