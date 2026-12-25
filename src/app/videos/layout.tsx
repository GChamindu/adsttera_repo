import type { Metadata } from "next";
import { getSettings } from "@/lib/media-registry";
import { getExternalVideos } from "@/lib/external-feeds";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  let featured: { title?: string; duration?: string; thumbnailUrl?: string } | undefined;
  try {
    const videos = await Promise.race([
      getExternalVideos(false, 1),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1800)),
    ]);
    featured = videos[0];
  } catch {
    featured = undefined;
  }

  const title = featured?.title
    ? `${featured.title} | ${settings.siteName} Videos`
    : `Trending Videos | ${settings.siteName}`;
  const description = featured
    ? `Watch "${featured.title}" (${featured.duration || "HD"}) and 150+ trending videos right on ${settings.siteName}.`
    : `Watch trending HD videos and unlock +10 more by sharing with friends.`;
  const ogImage = featured?.thumbnailUrl;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "video.other",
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

export default function VideosLayout({ children }: { children: React.ReactNode }) {
  return children;
}

