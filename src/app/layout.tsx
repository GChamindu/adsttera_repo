import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { getSettings } from "@/lib/media-registry";
import { AdSlot } from "@/components/AdSlot";
import { GlobalAlertHost } from "@/components/GlobalAlert";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const settings = getSettings();
  return {
    title: `${settings.siteName} — Purple Community Gallery & Video Platform`,
    description:
      "Explore curated community galleries, featured videos, and interactive prerecorded video call demos.",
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
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#FAF7FF] text-[#1f1035]">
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

