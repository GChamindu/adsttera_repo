import type { Metadata } from "next";
import { getSettings } from "@/lib/media-registry";
import { getLiveCamStreams } from "@/lib/external-feeds";
import { getSiteBaseUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  const baseUrl = await getSiteBaseUrl();
  let featured: { countryFlag?: string; username?: string; viewersCount?: number; thumbUrl?: string } | undefined;
  try {
    const streams = await Promise.race([
      getLiveCamStreams("all", 6, 1),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1800)),
    ]);
    featured = streams[0];
  } catch {
    featured = undefined;
  }

  const title = (
    featured
      ? `${featured.countryFlag} ${featured.username} Live | ${settings.logoText}`
      : `Live Cam Girls | ${settings.logoText}`
  ).slice(0, 58);
  const description = (
    featured
      ? `Join ${featured.username} (${featured.viewersCount} watching) & start a 1-on-1 live video call.`
      : `Watch live cam streams and start 1-on-1 video calls on ${settings.logoText}.`
  ).slice(0, 155);
  const ogImage = new URL(
    `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}${
      featured?.thumbUrl ? `&img=${encodeURIComponent(featured.thumbUrl)}` : ""
    }`,
    baseUrl
  ).toString();

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: new URL("/live", baseUrl).toString(),
      type: "website",
      siteName: settings.siteName,
      images: [
        {
          url: ogImage,
          secureUrl: ogImage.startsWith("https://") ? ogImage : undefined,
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return children;
}
