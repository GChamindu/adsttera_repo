import { NextRequest, NextResponse } from "next/server";
import { getSettings } from "@/lib/media-registry";
import { getLiveCamStreams, LIVE_CAM_CATEGORIES } from "@/lib/external-feeds";

export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get("category") || "all";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || 1));
  const limit = Math.min(40, Math.max(6, Number(request.nextUrl.searchParams.get("limit") || 24)));

  const streams = await getLiveCamStreams(category, limit, page);

  return NextResponse.json({
    streams,
    categories: Object.entries(LIVE_CAM_CATEGORIES).map(([key, val]) => ({
      key,
      label: val.label,
      flag: val.flag,
    })),
    page,
    hasMore: streams.length > 0,
    settings: getSettings(),
  });
}

