import type { Metadata } from "next";
import { getSettings } from "@/lib/media-registry";
import { getLiveCamStreams } from "@/lib/external-feeds";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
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

  const title = featured
    ? `${featured.countryFlag} ${featured.username} is Live Now | ${settings.siteName}`
    : `Live Cam Girls | ${settings.siteName}`;
  const description = featured
    ? `Join ${featured.username} (${featured.viewersCount} watching now) and start a 1-on-1 live video call on ${settings.siteName}.`
    : `Watch live cam streams and start 1-on-1 video calls on ${settings.siteName}.`;
  const ogImage = featured?.thumbUrl;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: settings.siteName,
      ...(ogImage ? { images: [{ url: ogImage, width: 1200, height: 630, alt: title }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default function LiveLayout({ children }: { children: React.ReactNode }) {
  return children;
}

