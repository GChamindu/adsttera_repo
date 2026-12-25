import { NextRequest, NextResponse } from "next/server";

const ALLOWED_HOST_SUFFIXES = [".phncdn.com", ".redgifs.com"];
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function isAllowedImageUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const rawUrl = request.nextUrl.searchParams.get("u") || "";
  const parsed = isAllowedImageUrl(rawUrl);
  if (!parsed) {
    return new NextResponse("Invalid image URL", { status: 400 });
  }

  try {
    const isPhn = parsed.hostname.toLowerCase().endsWith(".phncdn.com");
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
        ...(isPhn ? { Referer: "https://www.pornhub.com/" } : {}),
      },
      cache: "force-cache",
    });

    if (!upstream.ok) {
      return new NextResponse("Upstream image error", { status: upstream.status });
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return new NextResponse("Image fetch failed", { status: 502 });
  }
}

