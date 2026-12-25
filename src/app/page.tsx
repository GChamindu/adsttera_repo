import type { Metadata } from "next";
import { GalleryView } from "@/components/GalleryView";
import { getSettings, syncAndListMedia } from "@/lib/media-registry";
import { findCachedMediaById, getExternalAlbumPhotos, getExternalVideos } from "@/lib/external-feeds";
import { getSiteBaseUrl } from "@/lib/site-url";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{
    ref?: string;
    p?: string;
    v?: string;
    img?: string;
    title?: string;
    desc?: string;
  }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const settings = getSettings();
  const baseUrl = await getSiteBaseUrl();

  let featuredImg =
    params.img && (/^https?:\/\//i.test(params.img) || params.img.startsWith("/media/"))
      ? params.img
      : undefined;
  let featuredTitle = params.title;
  let featuredDesc = params.desc;

  if (!featuredImg && params.v) {
    const vidId = `ph:${params.v}`;
    const cached = findCachedMediaById(vidId, "video") || syncAndListMedia("video").find((v) => v.id === vidId);
    if (cached) {
      featuredImg = cached.thumbnailUrl;
      featuredTitle = featuredTitle || cached.title;
      featuredDesc = featuredDesc || `${cached.category} • ${cached.duration || "HD Video"}`;
    } else {
      try {
        const videos = await Promise.race([
          getExternalVideos(false, 1),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
        ]);
        const match = videos.find((v) => v.id === vidId) || videos[0];
        if (match) {
          featuredImg = match.thumbnailUrl;
          featuredTitle = featuredTitle || match.title;
          featuredDesc = featuredDesc || `${match.category} • ${match.duration || "HD Video"}`;
        }
      } catch {
        // fallback below
      }
    }
  }

  if (!featuredImg) {
    const targetId = params.p ? `ph-album:${params.p.replace("-", ":")}` : null;
    const cached = targetId
      ? findCachedMediaById(targetId, "photo") || syncAndListMedia("gallery").find((p) => p.id === targetId)
      : undefined;
    if (cached) {
      featuredImg = cached.url;
      featuredTitle = featuredTitle || cached.title;
      featuredDesc = featuredDesc || cached.caption;
    } else {
      try {
        const photos = await Promise.race([
          getExternalAlbumPhotos(false, 1),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
        ]);
        const match = (targetId ? photos.find((p) => p.id === targetId) : undefined) || photos[0];
        if (match) {
          featuredImg = match.url;
          featuredTitle = featuredTitle || match.title;
          featuredDesc = featuredDesc || match.caption;
        }
      } catch {
        // use defaults
      }
    }
  }

  const title = (
    featuredTitle ? `${featuredTitle} | ${settings.logoText}` : `${settings.logoText} — Exclusive Photos & Videos`
  ).slice(0, 58);
  const description = (
    featuredDesc || "Unlock exclusive photos, trending HD videos & live 1-on-1 cams. Share to unlock +10!"
  ).slice(0, 155);
  const ogImage = new URL(
    `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}${
      featuredImg ? `&img=${encodeURIComponent(featuredImg)}` : ""
    }`,
    baseUrl
  ).toString();

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: baseUrl.toString(),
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

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const params = await searchParams;
  return <GalleryView initialRef={params.ref} />;
}
