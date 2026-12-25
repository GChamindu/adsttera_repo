import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Script from "next/script";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getSettings } from "@/lib/media-registry";
import { getExternalAlbumPhotos } from "@/lib/external-feeds";
import { AdSlot } from "@/components/AdSlot";
import Link from "next/link";

async function getSiteBaseUrl(): Promise<URL> {
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host");
    const proto = h.get("x-forwarded-proto") || (host?.includes("localhost") ? "http" : "https");
    if (host) {
      return new URL(`${proto}://${host}`);
    }
  } catch {
    // fallback during static build
  }
  const fallback =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3001");
  return new URL(fallback);
}

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  const baseUrl = await getSiteBaseUrl();
  let featured: { title?: string; caption?: string; url?: string } | undefined;
  try {
    const photos = await Promise.race([
      getExternalAlbumPhotos(false, 1),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
    ]);
    featured = photos[0];
  } catch {
    featured = undefined;
  }

  const rawTitle = featured?.title
    ? `${featured.title} | ${settings.logoText}`
    : `${settings.logoText} — Exclusive Photos & HD Videos`;
  const title = rawTitle.slice(0, 58);
  const description = (
    featured?.caption ||
    "Unlock exclusive photos, trending HD videos & live 1-on-1 cams. Share to unlock +10!"
  ).slice(0, 155);
  const ogImage = new URL(
    `/api/og?title=${encodeURIComponent(title)}&subtitle=${encodeURIComponent(description)}${
      featured?.url ? `&img=${encodeURIComponent(featured.url)}` : ""
    }`,
    baseUrl
  ).toString();

  return {
    metadataBase: baseUrl,
    referrer: "no-referrer",
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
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

export const viewport: Viewport = {
  themeColor: "#7200D9",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = getSettings();

  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-[#FAF7FF] text-[#1f1035]" suppressHydrationWarning>
        <Navbar
          logoText={settings.logoText}
          directLinkUrl={settings.adsterra.enabled ? settings.adsterra.directLinkUrl : undefined}
        />

        {settings.adsterra.enabled && settings.adsterra.topBannerHtml ? (
          <div className="max-w-6xl mx-auto w-full px-4 pt-4">
            <AdSlot html={settings.adsterra.topBannerHtml} label="Sponsored" />
          </div>
        ) : null}

        <main className="flex-1 w-full pb-mobile-safe md:pb-10">{children}</main>

        <footer className="hidden md:block border-t border-purple-100 bg-white/80 backdrop-blur">
          <div className="max-w-6xl mx-auto px-4 py-6 flex flex-wrap items-center justify-between gap-4 text-sm text-purple-900/70">
            <p>© {new Date().getFullYear()} {settings.siteName}. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/about" className="hover:text-[#7200D9] transition-colors">About</Link>
              <Link href="/privacy" className="hover:text-[#7200D9] transition-colors">Privacy Policy</Link>
              <Link href="/disclaimer" className="hover:text-[#7200D9] transition-colors">Disclaimer</Link>
              <Link href="/admin" className="hover:text-[#7200D9] transition-colors">Admin</Link>
            </div>
          </div>
        </footer>

        {settings.adsterra.enabled && settings.adsterra.socialBarScriptUrl ? (
          <Script src={settings.adsterra.socialBarScriptUrl} strategy="afterInteractive" />
        ) : null}
      </body>
    </html>
  );
}

