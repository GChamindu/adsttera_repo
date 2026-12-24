import { NextRequest, NextResponse } from "next/server";
import { getSettings, incrementMediaView, syncAndListMedia } from "@/lib/media-registry";
import type { MediaType } from "@/lib/types";

export async function GET(request: NextRequest) {
  const typeParam = request.nextUrl.searchParams.get("type") as MediaType | null;
  const category = request.nextUrl.searchParams.get("category");
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const limit = Math.min(60, Math.max(1, Number(request.nextUrl.searchParams.get("limit") || 40)));

  let items = syncAndListMedia(typeParam || undefined, false);
  if (category && category !== "All") {
    items = items.filter((item) => item.category.toLowerCase() === category.toLowerCase());
  }

  const total = items.length;
  const offset = (page - 1) * limit;
  const paged = items.slice(offset, offset + limit);
  const categories = Array.from(new Set(syncAndListMedia(typeParam || undefined, false).map((i) => i.category)));

  return NextResponse.json({
    items: paged,
    total,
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

