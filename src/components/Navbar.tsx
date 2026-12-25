"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, Images, Info, PhoneCall, Radio, Shield } from "lucide-react";
import { trackSiteInteraction } from "@/lib/analytics";
import { notify } from "@/lib/notify";
import { AdPlacement } from "@/components/advertising/AdPlacement";

export function Navbar({ logoText, directLinkUrl }: { logoText: string; directLinkUrl?: string }) {
  const pathname = usePathname();

  const desktopLinks = [
    { href: "/", label: "Gallery", icon: Images },
    { href: "/videos", label: "Videos", icon: Film },
    { href: "/live", label: "Live", icon: Radio },
    { href: "/video-calls", label: "Video Calls", icon: PhoneCall },
    { href: "/about", label: "About", icon: Info },
  ];

  const mobileLinks = [
    { href: "/", label: "Gallery", icon: Images },
    { href: "/videos", label: "Videos", icon: Film },
    { href: "/live", label: "Live", icon: Radio },
    { href: "/video-calls", label: "Calls", icon: PhoneCall },
  ];

  return (
    <>
      {/* Desktop & Tablet Top Navigation */}
      <header className="sticky top-0 z-40 brand-gradient text-white shadow-lg">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/"
            onClick={() => notify("Navbar: Logo")}
            className="flex items-center gap-2.5 font-extrabold text-xl tracking-tight"
          >
            <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shadow-inner">
              <Images className="w-5 h-5 text-[#FF1493]" />
            </span>
            <span>{logoText}</span>
          </Link>

          <nav className="hidden md:flex items-center gap-2" aria-label="Primary Navigation">
            {desktopLinks.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => {
                    trackSiteInteraction({ action: "nav_click", section: "navbar", label });
                    notify(`Navbar: ${label}`);
                  }}
                  className={`px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 transition-all ${
                    active
                      ? "bg-white text-[#7200D9] shadow-md"
                      : "text-white/90 hover:bg-white/15 hover:text-white"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{label}</span>
                </Link>
              );
            })}
            <AdPlacement
              placementId="gallery_hero"
              enabled={Boolean(directLinkUrl)}
              directLinkUrl={directLinkUrl}
              label="VIP Partner"
              className="ml-1 px-3.5 py-2 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:scale-[1.02] transition-transform"
            />
            <Link
              href="/admin"
              onClick={() => notify("Navbar: Admin")}
              className="ml-2 p-2 rounded-full text-white/80 hover:text-white hover:bg-white/15 transition-colors"
              title="Admin Dashboard"
              aria-label="Admin Dashboard"
            >
              <Shield className="w-4 h-4" />
            </Link>
          </nav>

          {/* Compact Mobile Legal/Admin Shortcut */}
          <div className="flex md:hidden items-center gap-2">
            <Link
              href="/about"
              onClick={() => notify("Navbar: Mobile About")}
              className="p-2 rounded-full text-white/90 hover:bg-white/15"
              aria-label="About"
            >
              <Info className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-purple-100 shadow-[0_-6px_24px_rgba(67,0,138,0.12)]"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
        aria-label="Mobile Navigation"
      >
        <div className="grid grid-cols-4 h-16">
          {mobileLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => {
                  trackSiteInteraction({ action: "nav_click", section: "navbar", label });
                  notify(`Mobile Footer: ${label}`);
                }}
                className={`flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors ${
                  active ? "text-[#E600A9]" : "text-purple-950/65 hover:text-[#7200D9]"
                }`}
              >
                <span
                  className={`px-3.5 py-1 rounded-full transition-all ${
                    active ? "bg-purple-100 text-[#7200D9]" : ""
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

