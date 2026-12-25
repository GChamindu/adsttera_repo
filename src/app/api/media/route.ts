import { NextRequest, NextResponse } from "next/server";
import { getSettings, incrementMediaView, syncAndListMedia } from "@/lib/media-registry";
import { getExternalAlbumPhotos, getExternalVideos, shuffleArray } from "@/lib/external-feeds";
import type { MediaItem, MediaType } from "@/lib/types";

export async function GET(request: NextRequest) {
  const typeParam = request.nextUrl.searchParams.get("type") as MediaType | null;
  const category = request.nextUrl.searchParams.get("category");
  const shuffle = request.nextUrl.searchParams.get("shuffle") !== "0";
  const refresh = request.nextUrl.searchParams.get("refresh") === "1";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));

  const localItems =
    page === 1
      ? syncAndListMedia(typeParam || undefined, false).filter(
          (item) => !(item.source === "local" && item.url.includes("/sample-") && item.url.endsWith(".svg"))
        )
      : [];
  let externalItems: MediaItem[] = [];

  if (typeParam === "video") {
    externalItems = await getExternalVideos(refresh, page);
  } else if (typeParam === "gallery") {
    externalItems = await getExternalAlbumPhotos(refresh, page);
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

  return NextResponse.json({
    items: ordered,
    total: ordered.length,
    hasMore: externalItems.length > 0,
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
