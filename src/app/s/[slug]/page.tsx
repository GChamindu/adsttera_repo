import type { Metadata } from "next";
import { GalleryView } from "@/components/GalleryView";
import { getSettings } from "@/lib/media-registry";
import { getExternalAlbumPhotos, getExternalVideos } from "@/lib/external-feeds";

function parseShareSlug(slug: string): { type: "photo" | "video" | "unknown"; id: string; prettyTitle: string } {
  const photoMatch = slug.match(/^(.*?)-p(\d+)-(\d+)$/);
  if (photoMatch) {
    return {
      type: "photo",
      id: `ph-album:${photoMatch[2]}:${photoMatch[3]}`,
      prettyTitle: photoMatch[1].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }

  const videoMatch = slug.match(/^(.*?)-v([a-zA-Z0-9]+)$/);
  if (videoMatch) {
    return {
      type: "video",
      id: `ph:${videoMatch[2]}`,
      prettyTitle: videoMatch[1].replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    };
  }

  return {
    type: "unknown",
    id: "",
    prettyTitle: slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const settings = getSettings();
  const parsed = parseShareSlug(slug);

  let contentImg: string | undefined;
  let contentTitle = parsed.prettyTitle || settings.logoText;
  let contentDesc = `Exclusive ${parsed.prettyTitle || "Sri Lankan & Global"} content on ${settings.logoText}. Tap to view & unlock +10 more!`;

  if (parsed.type === "video") {
    try {
      const videos = await Promise.race([
        getExternalVideos(false, 1),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
      ]);
      const match = videos.find((v) => v.id === parsed.id) || videos[0];
      if (match) {
        contentImg = match.thumbnailUrl;
        contentTitle = match.title;
        contentDesc = `${match.category} • ${match.duration || "HD Video"} — Watch now on ${settings.logoText}!`;
      }
    } catch {
      // fallback below
    }
  } else {
    try {
      const photos = await Promise.race([
        getExternalAlbumPhotos(false, 1),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
      ]);
      const match = (parsed.id ? photos.find((p) => p.id === parsed.id) : undefined) || photos[0];
      if (match) {
        contentImg = match.url;
        contentTitle = match.title;
        contentDesc = match.caption
          ? `${match.caption} — View full HD photo & unlock +10 more!`
          : `View "${match.title}" in HD on ${settings.logoText}!`;
      }
    } catch {
      // fallback below
    }
  }

  const title = `${contentTitle}`.slice(0, 58);
  const description = contentDesc.slice(0, 155);
  const ogImage = `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(
    description
  )}${contentImg ? `&img=${encodeURIComponent(contentImg)}` : ""}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: parsed.type === "video" ? "video.other" : "website",
      siteName: settings.siteName,
      images: [{ url: ogImage, width: 1200, height: 630, type: "image/png", alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

export default async function ShareLandingPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const query = await searchParams;
  return <GalleryView initialRef={query.ref} />;
}

