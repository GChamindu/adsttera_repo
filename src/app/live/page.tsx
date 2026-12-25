"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, ExternalLink, PhoneCall, Radio, RefreshCw, Shuffle, Volume2, VolumeX, X } from "lucide-react";
import type { SiteSettings } from "@/lib/types";
import type { LiveStreamItem } from "@/lib/external-feeds";
import { AdSlot } from "@/components/AdSlot";
import { showSiteAlert } from "@/components/GlobalAlert";

interface LiveCategoryOption {
  key: string;
  label: string;
  flag: string;
}

export default function LiveVideosPage() {
  const [streams, setStreams] = useState<LiveStreamItem[]>([]);
  const [categories, setCategories] = useState<LiveCategoryOption[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [activeStream, setActiveStream] = useState<LiveStreamItem | null>(null);
  const [muted, setMuted] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const fetchStreams = useCallback(
    async (category: string, targetPage: number, append: boolean) => {
      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const res = await fetch(
          `/api/live?category=${encodeURIComponent(category)}&page=${targetPage}&limit=24`
        );
        const json = await res.json();
        const incoming: LiveStreamItem[] = json.streams || [];
        setCategories(json.categories || []);
        setSettings(json.settings || null);
        setHasMore(Boolean(json.hasMore));
        setStreams((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((s) => s.videoUrl));
          return [...prev, ...incoming.filter((s) => !seen.has(s.videoUrl))];
        });
      } catch {
        // keep current streams on transient error
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  useEffect(() => {
    setPage(1);
    fetchStreams(activeCategory, 1, false);
  }, [activeCategory, fetchStreams]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || loading || loadingMore) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          const nextPage = page + 1;
          setPage(nextPage);
          fetchStreams(activeCategory, nextPage, true);
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activeCategory, fetchStreams, hasMore, loading, loadingMore, page]);

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6 pb-16">
      <section className="rounded-3xl brand-gradient text-white p-6 md:p-8 mb-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <Radio className="w-3.5 h-3.5 text-[#FF1493]" />
              <span>Live Cam Girls • Unlimited Stream</span>
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold">Live Videos</h1>
            <p className="text-sm text-white/85 mt-1">
              {streams.length} live streams loaded &bull; Auto-shuffled &amp; never-ending. Tap any
              stream to watch or jump into a 1-on-1 live video call.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                fetchStreams(activeCategory, 1, false);
                showSiteAlert({
                  title: "Live Cams Shuffled!",
                  message: "Showing a new random lineup of live cam streams.",
                  showSponsorButton: true,
                });
              }}
              className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <Shuffle className="w-4 h-4" />
              <span>Shuffle Live</span>
            </button>
            <Link
              href="/video-calls"
              className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 hover:scale-[1.02] transition-transform"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Start 1-on-1 Call</span>
            </Link>
            {settings?.adsterra.enabled && settings.adsterra.directLinkUrl ? (
              <a
                href={settings.adsterra.directLinkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>VIP Partner</span>
              </a>
            ) : null}
          </div>
        </div>
      </section>

      {/* Category Pills */}
      {categories.length > 0 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5">
          {categories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                activeCategory === cat.key
                  ? "cta-gradient text-white shadow-md"
                  : "bg-white text-[#43008A] border border-purple-100 hover:border-[#7200D9]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] rounded-2xl bg-purple-100 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {streams.map((stream) => (
            <div
              key={stream.id + stream.videoUrl}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#17052c] border border-purple-100 glow-card"
            >
              <video
                src={stream.videoUrl}
                poster={stream.thumbUrl}
                autoPlay
                loop
                muted
                playsInline
                onClick={() => {
                  setActiveStream(stream);
                  showSiteAlert({
                    title: `${stream.countryFlag} ${stream.username}`,
                    message: "Live stream opened! Tap VIP Partner for more live cams.",
                    showSponsorButton: true,
                  });
                }}
                className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#130226]/90 via-transparent to-[#130226]/40 pointer-events-none" />

              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 pointer-events-none">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  LIVE
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-white text-[10px] font-semibold backdrop-blur">
                  <Eye className="w-3 h-3" />
                  {stream.viewersCount}
                </span>
              </div>

              <div className="absolute bottom-2.5 inset-x-2.5 flex items-end justify-between gap-2 text-white">
                <button
                  type="button"
                  onClick={() => setActiveStream(stream)}
                  className="text-left min-w-0 flex-1"
                >
                  <p className="font-bold text-xs truncate">
                    {stream.countryFlag} {stream.username}
                  </p>
                  <p className="text-[10px] text-white/75 truncate">{stream.status}</p>
                </button>
                <Link
                  href={`/video-calls?model=${encodeURIComponent(stream.username)}`}
                  className="px-2.5 py-1.5 rounded-full cta-gradient text-[10px] font-bold shrink-0 shadow"
                >
                  Call
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {settings?.adsterra.enabled && settings.adsterra.inlineBannerHtml ? (
        <div className="mt-6">
          <AdSlot html={settings.adsterra.inlineBannerHtml} label="Sponsored" />
        </div>
      ) : null}

      {/* Infinite Scroll Sentinel */}
      <div ref={sentinelRef} className="mt-8 flex justify-center">
        {hasMore ? (
          <button
            type="button"
            onClick={() => {
              const nextPage = page + 1;
              setPage(nextPage);
              fetchStreams(activeCategory, nextPage, true);
            }}
            disabled={loadingMore}
            className="px-6 py-2.5 rounded-full bg-white border border-purple-200 text-[#43008A] text-xs font-bold flex items-center gap-2 shadow-sm hover:border-[#7200D9]"
          >
            <RefreshCw className={`w-4 h-4 ${loadingMore ? "animate-spin" : ""}`} />
            <span>{loadingMore ? "Loading more live cams..." : "Load More Live Streams"}</span>
          </button>
        ) : null}
      </div>

      {/* Live Stream Modal */}
      {activeStream ? (
        <div
          className="fixed inset-0 z-50 bg-[#0d0219]/95 backdrop-blur-md flex flex-col items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-3xl overflow-hidden bg-[#17052c] border border-white/15 shadow-2xl relative">
            <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between text-white">
              <span className="px-3 py-1 rounded-full bg-black/55 text-xs font-bold backdrop-blur">
                {activeStream.countryFlag} {activeStream.username} &bull; {activeStream.viewersCount} watching
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="w-9 h-9 rounded-full bg-black/55 hover:bg-white/20 flex items-center justify-center"
                  aria-label="Toggle sound"
                >
                  {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStream(null)}
                  className="w-9 h-9 rounded-full bg-black/55 hover:bg-[#FF1493] flex items-center justify-center"
                  aria-label="Close stream"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <video
              key={activeStream.videoUrl}
              src={activeStream.videoUrl}
              autoPlay
              loop
              muted={muted}
              playsInline
              className="w-full aspect-[3/4] object-cover bg-black"
            />

            <div className="p-4 flex items-center justify-between gap-3 bg-[#17052c] text-white">
              <Link
                href={`/video-calls?model=${encodeURIComponent(activeStream.username)}`}
                className="flex-1 py-2.5 rounded-full cta-gradient text-xs font-bold text-center flex items-center justify-center gap-1.5"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Private 1-on-1 Video Call</span>
              </Link>
              {settings?.adsterra.enabled && settings.adsterra.directLinkUrl ? (
                <a
                  href={settings.adsterra.directLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold"
                >
                  VIP Access
                </a>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

