import type { Metadata } from "next";
import { GalleryView } from "@/components/GalleryView";
import { getSettings } from "@/lib/media-registry";
import { getExternalAlbumPhotos } from "@/lib/external-feeds";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string; img?: string; title?: string; desc?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const settings = getSettings();

  let featuredImg = params.img && /^https?:\/\//i.test(params.img) ? params.img : undefined;
  let featuredTitle = params.title;
  let featuredDesc = params.desc;

  if (!featuredImg) {
    try {
      const photos = await Promise.race([
        getExternalAlbumPhotos(false, 1),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
      ]);
      if (photos[0]) {
        featuredImg = photos[0].url;
        featuredTitle = featuredTitle || photos[0].title;
        featuredDesc = featuredDesc || photos[0].caption;
      }
    } catch {
      // use defaults
    }
  }

  const title = (
    featuredTitle ? `${featuredTitle} | ${settings.logoText}` : `${settings.logoText} — Exclusive Photos & Videos`
  ).slice(0, 58);
  const description = (
    featuredDesc || "Unlock exclusive photos, trending HD videos & live 1-on-1 cams. Share to unlock +10!"
  ).slice(0, 155);
  const ogImage = `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(
    description
  )}${featuredImg ? `&img=${encodeURIComponent(featuredImg)}` : ""}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: settings.siteName,
      images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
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
