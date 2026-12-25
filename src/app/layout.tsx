import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getSettings } from "@/lib/media-registry";
import { getExternalAlbumPhotos } from "@/lib/external-feeds";
import { AdSlot } from "@/components/AdSlot";
import { GlobalAlertHost } from "@/components/GlobalAlert";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  let featured: { title?: string; caption?: string; url?: string } | undefined;
  try {
    const photos = await Promise.race([
      getExternalAlbumPhotos(false, 1),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 1800)),
    ]);
    featured = photos[0];
  } catch {
    featured = undefined;
  }

  const title = featured?.title
    ? `${featured.title} | ${settings.siteName}`
    : `${settings.siteName} — Exclusive Sri Lankan & Global Gallery & Videos`;
  const description =
    featured?.caption ||
    "Unlock exclusive photos, trending HD videos, and live 1-on-1 cam streams. Share with friends to unlock +10 more!";
  const ogImage = featured?.url;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      siteName: settings.siteName,
      ...(ogImage
        ? {
            images: [{ url: ogImage, width: 1200, height: 630, alt: title }],
          }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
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
        <Navbar logoText={settings.logoText} />

        {settings.adsterra.enabled && settings.adsterra.topBannerHtml ? (
          <div className="max-w-6xl mx-auto w-full px-4 pt-4">
            <AdSlot html={settings.adsterra.topBannerHtml} label="Sponsored" />
          </div>
        ) : null}

        <main className="flex-1 w-full pb-mobile-safe md:pb-10">{children}</main>

        <GlobalAlertHost
          directLinkUrl={settings.adsterra.enabled ? settings.adsterra.directLinkUrl : undefined}
        />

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
          <script src={settings.adsterra.socialBarScriptUrl} async />
        ) : null}
      </body>
    </html>
  );
}

