import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = (searchParams.get("title") || "MeetVibely Gallery").slice(0, 68);
  const subtitle = (
    searchParams.get("subtitle") || "Exclusive HD Photos, Trending Videos & Live Cams"
  ).slice(0, 96);
  const imgParam = searchParams.get("img");
  let safeImg: string | null = imgParam && /^https?:\/\//i.test(imgParam) ? imgParam : null;

  if (safeImg && /^https:\/\/pix-[^/]+\.phncdn\.com\//i.test(safeImg)) {
    try {
      const res = await fetch(safeImg, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Referer: "https://www.pornhub.com/",
        },
      });
      if (res.ok) {
        const mime = res.headers.get("content-type") || "image/jpeg";
        const bytes = new Uint8Array(await res.arrayBuffer());
        let binary = "";
        for (let i = 0; i < bytes.length; i += 1) {
          binary += String.fromCharCode(bytes[i]);
        }
        safeImg = `data:${mime};base64,${btoa(binary)}`;
      } else {
        safeImg = null;
      }
    } catch {
      safeImg = null;
    }
  }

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
            style={{
              position: "absolute",
              inset: 0,
              width: "1200px",
              height: "630px",
              objectFit: "cover",
            }}
          />
        ) : null}

        {/* Subtle bottom gradient so the shared image stays large, bright, and clear */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: safeImg
              ? "linear-gradient(180deg, rgba(23,5,44,0.12) 0%, rgba(23,5,44,0.18) 52%, rgba(23,5,44,0.92) 100%)"
              : "linear-gradient(135deg, rgba(45,0,89,0.92) 0%, rgba(114,0,217,0.85) 55%, rgba(255,20,147,0.75) 100%)",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 10,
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
                background: "rgba(114,0,217,0.88)",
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
                background: "rgba(255,20,147,0.9)",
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
                textShadow: "0 4px 18px rgba(0,0,0,0.65)",
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: "26px",
                color: "rgba(255,255,255,0.92)",
                lineHeight: 1.3,
                textShadow: "0 2px 12px rgba(0,0,0,0.65)",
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
