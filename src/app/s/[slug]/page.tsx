import type { Metadata } from "next";
import { GalleryView } from "@/components/GalleryView";
import { VideosView } from "@/components/VideosView";
import { getSettings, syncAndListMedia } from "@/lib/media-registry";
import { findCachedMediaById, getExternalAlbumPhotos, getExternalVideos } from "@/lib/external-feeds";
import { getSiteBaseUrl } from "@/lib/site-url";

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
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string; img?: string; type?: string; title?: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const query = await searchParams;
  const settings = getSettings();
  const baseUrl = await getSiteBaseUrl();
  const parsed = parseShareSlug(slug);
  const resolvedType = parsed.type !== "unknown" ? parsed.type : query.type === "video" ? "video" : "photo";

  let contentImg: string | undefined =
    query.img && (/^https?:\/\//i.test(query.img) || query.img.startsWith("/media/"))
      ? query.img
      : undefined;
  let contentTitle = query.title || parsed.prettyTitle || settings.logoText;
  let contentDesc = `Exclusive ${parsed.prettyTitle || "Sri Lankan & Global"} content on ${settings.logoText}. Tap to view & unlock +10 more!`;

  if (resolvedType === "video") {
    const cached =
      (parsed.id ? findCachedMediaById(parsed.id, "video") : undefined) ||
      (parsed.id ? syncAndListMedia("video").find((v) => v.id === parsed.id) : undefined);

    if (cached) {
      contentImg = contentImg || cached.thumbnailUrl;
      contentTitle = cached.title;
      contentDesc = `${cached.category} • ${cached.duration || "HD Video"} — Watch now on ${settings.logoText}!`;
    } else if (!contentImg) {
      try {
        const videos = await Promise.race([
          getExternalVideos(false, 1),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
        ]);
        const match = (parsed.id ? videos.find((v) => v.id === parsed.id) : undefined) || videos[0];
        if (match) {
          contentImg = match.thumbnailUrl;
          contentTitle = match.title;
          contentDesc = `${match.category} • ${match.duration || "HD Video"} — Watch now on ${settings.logoText}!`;
        }
      } catch {
        // fallback below
      }
    }
  } else {
    const cached =
      (parsed.id ? findCachedMediaById(parsed.id, "photo") : undefined) ||
      (parsed.id ? syncAndListMedia("gallery").find((p) => p.id === parsed.id) : undefined);

    if (cached) {
      contentImg = contentImg || cached.url || cached.thumbnailUrl;
      contentTitle = cached.title;
      contentDesc = cached.caption
        ? `${cached.caption} — View full HD photo & unlock +10 more!`
        : `View "${cached.title}" in HD on ${settings.logoText}!`;
    } else if (!contentImg) {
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
  }

  const title = `${contentTitle}`.slice(0, 58);
  const description = contentDesc.slice(0, 155);
  const canonicalUrl = new URL(`/s/${encodeURIComponent(slug)}`, baseUrl).toString();
  const ogParams = new URLSearchParams({ title, subtitle: description });
  if (contentImg) {
    ogParams.set("img", contentImg);
  } else if (parsed.id) {
    ogParams.set("id", parsed.id);
    ogParams.set("type", resolvedType);
  }
  const ogImage = new URL(`/api/og?${ogParams.toString()}`, baseUrl).toString();

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: canonicalUrl,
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

export default async function ShareLandingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ ref?: string; type?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const parsed = parseShareSlug(slug);
  const isVideo = parsed.type === "video" || query.type === "video";

  if (isVideo) {
    return <VideosView initialRef={query.ref} />;
  }
  return <GalleryView initialRef={query.ref} />;
}
