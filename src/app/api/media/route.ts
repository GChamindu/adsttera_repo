import { NextRequest, NextResponse } from "next/server";
import { getSettings, incrementMediaView, syncAndListMedia } from "@/lib/media-registry";
import { getExternalAlbumPhotos, getExternalVideos, shuffleArray } from "@/lib/external-feeds";
import type { MediaItem, MediaType } from "@/lib/types";

export async function GET(request: NextRequest) {
  const typeParam = request.nextUrl.searchParams.get("type") as MediaType | null;
  const category = request.nextUrl.searchParams.get("category");
  const shuffle = request.nextUrl.searchParams.get("shuffle") !== "0"; // default shuffled for fresh random order
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const limit = Math.min(200, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 60)));

  const localItems = syncAndListMedia(typeParam || undefined, false);
  let externalItems: MediaItem[] = [];

  if (typeParam === "video") {
    externalItems = await getExternalVideos(refresh);
  } else if (typeParam === "gallery") {
    externalItems = await getExternalAlbumPhotos(refresh);
  }

  const allItems = [...localItems, ...externalItems];
  const categories = Array.from(new Set(allItems.map((i) => i.category).filter(Boolean)));

  let filtered = allItems;
  if (category && category !== "All") {
    const target = category.toLowerCase();
    filtered = allItems.filter(
      (item) =>
        item.category.toLowerCase() === target ||
        item.tags?.some((t) => t.toLowerCase() === target)
    );
  }

  const ordered = shuffle ? shuffleArray(filtered) : filtered;
  const total = ordered.length;
  const offset = (page - 1) * limit;
  const paged = ordered.slice(offset, offset + limit);

  return NextResponse.json({
    items: paged,
    total,
    remainingCount: Math.max(0, total - (offset + paged.length)),
    page,
    categories,
    settings: getSettings(),
  });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  if (typeof body.id === "string" && body.id.length > 0) {
    incrementMediaView(body.id);
  }
  return NextResponse.json({ ok: true });
}
