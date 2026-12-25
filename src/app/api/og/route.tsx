import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

async function fetchSafeDataUri(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const isPhn = /\.phncdn\.com$/i.test(new URL(url).hostname);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "image/jpeg,image/png,*/*;q=0.5",
        ...(isPhn ? { Referer: "https://www.pornhub.com/" } : {}),
      },
    });
    if (!res.ok) return null;
    const rawMime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    // Satori/ImageResponse reliably supports JPEG and PNG only (skip webp/avif/html)
    if (rawMime !== "image/jpeg" && rawMime !== "image/jpg" && rawMime !== "image/png") {
      return null;
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength === 0 || bytes.byteLength > 2_500_000) return null;
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return `data:${rawMime === "image/jpg" ? "image/jpeg" : rawMime};base64,${btoa(binary)}`;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = (searchParams.get("title") || "MeetVibely Gallery").slice(0, 68);
  const subtitle = (
    searchParams.get("subtitle") || "Exclusive HD Photos, Trending Videos & Live Cams"
  ).slice(0, 96);
  const imgParam = searchParams.get("img");
  const safeImg =
    imgParam && /^https?:\/\//i.test(imgParam) ? await fetchSafeDataUri(imgParam) : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          position: "relative",
          background: "linear-gradient(135deg, #2d0059 0%, #7200D9 55%, #FF1493 100%)",
          color: "#ffffff",
          fontFamily: "sans-serif",
          overflow: "hidden",
        }}
      >
        {safeImg ? (
          <img
            src={safeImg}
            alt={title}
            width={1200}
            height={630}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "1200px",
              height: "630px",
              objectFit: "cover",
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            width: "1200px",
            height: "630px",
            background: safeImg
              ? "linear-gradient(180deg, rgba(23,5,44,0.12) 0%, rgba(23,5,44,0.2) 52%, rgba(23,5,44,0.92) 100%)"
              : "linear-gradient(135deg, rgba(45,0,89,0.92) 0%, rgba(114,0,217,0.85) 55%, rgba(255,20,147,0.75) 100%)",
          }}
        />

        <div
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "36px 52px",
            width: "100%",
            height: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: "rgba(114,0,217,0.9)",
                padding: "10px 24px",
                borderRadius: "999px",
                fontSize: "24px",
                fontWeight: 800,
              }}
            >
              <span>MeetVibely VIP</span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                background: "rgba(255,20,147,0.92)",
                padding: "10px 22px",
                borderRadius: "999px",
                fontSize: "22px",
                fontWeight: 800,
              }}
            >
              <span>HD • Unlock +10</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: "1080px" }}>
            <div
              style={{
                fontSize: "48px",
                fontWeight: 800,
                lineHeight: 1.15,
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: "26px",
                color: "rgba(255,255,255,0.92)",
                lineHeight: 1.3,
              }}
            >
              {subtitle}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
