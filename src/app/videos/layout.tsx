import type { Metadata } from "next";
import { getSettings } from "@/lib/media-registry";
import { getExternalVideos } from "@/lib/external-feeds";
import { getSiteBaseUrl } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  const baseUrl = await getSiteBaseUrl();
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

  const title = (
    featured?.title ? `${featured.title} | ${settings.logoText}` : `Trending Videos | ${settings.logoText}`
  ).slice(0, 58);
  const description = (
    featured
      ? `Watch "${featured.title}" (${featured.duration || "HD"}) and 150+ trending videos on ${settings.logoText}.`
      : `Watch trending HD videos and unlock +10 more by sharing with friends.`
  ).slice(0, 155);
  const ogImage = new URL(
    `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}${
      featured?.thumbnailUrl ? `&img=${encodeURIComponent(featured.thumbnailUrl)}` : ""
    }`,
    baseUrl
  ).toString();

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: new URL("/videos", baseUrl).toString(),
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

export default function VideosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
