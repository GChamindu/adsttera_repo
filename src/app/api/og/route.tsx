import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const title = (searchParams.get("title") || "MeetVibely Gallery").slice(0, 72);
  const subtitle = (
    searchParams.get("subtitle") || "Exclusive Photos, HD Videos & Live 1-on-1 Cams"
  ).slice(0, 96);
  const imgParam = searchParams.get("img");
  const safeImg =
    imgParam && /^https?:\/\//i.test(imgParam) ? imgParam : null;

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
              opacity: 0.45,
            }}
          />
        ) : null}

        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(90deg, rgba(23,5,44,0.92) 0%, rgba(67,0,138,0.72) 55%, rgba(255,20,147,0.35) 100%)",
          }}
        />

        <div
          style={{
            position: "relative",
            zIndex: 10,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 64px",
            width: "100%",
            height: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              background: "rgba(255,255,255,0.16)",
              padding: "10px 22px",
              borderRadius: "999px",
              fontSize: "24px",
              fontWeight: 700,
              alignSelf: "flex-start",
            }}
          >
            <span>MeetVibely VIP</span>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "900px" }}>
            <div style={{ fontSize: "54px", fontWeight: 800, lineHeight: 1.15 }}>
              {title}
            </div>
            <div style={{ fontSize: "28px", color: "rgba(255,255,255,0.88)", lineHeight: 1.3 }}>
              {subtitle}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "24px",
              fontWeight: 700,
              color: "#FF85C8",
            }}
          >
            <span>Tap to View &amp; Unlock +10 Bonus</span>
            <span>HD • Instant Access</span>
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

