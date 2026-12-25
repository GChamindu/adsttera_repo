"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Eye, Lock, PhoneCall, Radio, Shuffle, Volume2, VolumeX, X } from "lucide-react";
import type { ReferralStats, SiteSettings } from "@/lib/types";
import type { LiveStreamItem } from "@/lib/external-feeds";
import { AdSlot } from "@/components/AdSlot";
import { AdPlacement } from "@/components/advertising/AdPlacement";
import { LOCAL_SHARE_BATCHES_KEY, WhatsAppUnlockModal } from "@/components/WhatsAppUnlockModal";
import { trackSiteInteraction } from "@/lib/analytics";

const LOCAL_LIVE_SPONSOR_BATCHES_KEY = "pg_local_live_sponsor_batches";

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
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [activeStream, setActiveStream] = useState<LiveStreamItem | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [localBatches, setLocalBatches] = useState(0);
  const [sponsorBatches, setSponsorBatches] = useState(0);
  const [muted, setMuted] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const savedShare = Number(localStorage.getItem(LOCAL_SHARE_BATCHES_KEY) || "0");
      if (Number.isFinite(savedShare) && savedShare > 0) setLocalBatches(savedShare);
      const savedSponsor = Number(localStorage.getItem(LOCAL_LIVE_SPONSOR_BATCHES_KEY) || "0");
      if (Number.isFinite(savedSponsor) && savedSponsor > 0) setSponsorBatches(savedSponsor);
    } catch {
      // ignore
    }
    fetch("/api/referrals")
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {});
  }, []);

  function handleSponsorUnlock() {
    setSponsorBatches((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(LOCAL_LIVE_SPONSOR_BATCHES_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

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
          const seenIds = new Set(prev.map((s) => s.id));
          const seenUrls = new Set(prev.map((s) => s.videoUrl));
          return [...prev, ...incoming.filter((s) => !seenIds.has(s.id) && !seenUrls.has(s.videoUrl))];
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

  const baseLimit = 10;
  const batchSize = 10;
  const unlockedLimit = Math.max(
    (stats?.unlockedVideoCount ?? baseLimit) + sponsorBatches * batchSize,
    baseLimit + (localBatches + sponsorBatches) * batchSize
  );
  const nextUnlockIsSponsor = sponsorBatches <= localBatches;
  const unlockedStreams = streams.slice(0, unlockedLimit);
  const lockedCount = Math.max(0, streams.length - unlockedStreams.length);

  useEffect(() => {
    if (hasMore && !loading && !loadingMore && streams.length > 0 && unlockedLimit >= streams.length - 8) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchStreams(activeCategory, nextPage, true);
    }
  }, [activeCategory, fetchStreams, hasMore, loading, loadingMore, page, streams.length, unlockedLimit]);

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
                trackSiteInteraction({ action: "live_shuffle", section: "live", label: activeCategory });
                fetchStreams(activeCategory, 1, false);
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
            <AdPlacement
              placementId="live_hero"
              enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label="VIP Partner"
            />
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
          {unlockedStreams.map((stream, idx) => (
            <div
              key={`${stream.id}:${idx}`}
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
                  trackSiteInteraction({ action: "live_open", section: "live", itemId: stream.id, label: stream.username });
                  setActiveStream(stream);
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
                  onClick={() => {
                  trackSiteInteraction({ action: "live_open", section: "live", itemId: stream.id, label: stream.username });
                  setActiveStream(stream);
                }}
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

      {/* Locked Next-Batch Gate (hidden until unlocked) */}
      {!loading && (lockedCount > 0 || hasMore) ? (
        <div className="mt-6 rounded-3xl bg-white border border-purple-200 p-6 text-center shadow-sm flex flex-col items-center gap-3">
          <span className="text-[11px] uppercase tracking-wider font-bold text-purple-900/50">
            {nextUnlockIsSponsor ? "Sponsored Unlock" : "Community Share Unlock"} &bull; +
            {lockedCount} more hidden
          </span>
          <p className="text-base font-extrabold text-[#43008A]">
            {nextUnlockIsSponsor
              ? `Explore our Sponsored Partner to unlock the next ${batchSize} live cams!`
              : `Share our site with friends or groups to unlock the next ${batchSize} live cams!`}
          </p>
          {nextUnlockIsSponsor ? (
            <AdPlacement
              placementId="live_hero"
              enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label={`Explore Sponsored Partner (+${batchSize} Live)`}
              onAfterClick={handleSponsorUnlock}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "unlock_modal_open", section: "live", label: "boundary_share_btn" });
                setUnlockOpen(true);
              }}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            >
              <Lock className="w-4 h-4" />
              <span>Share to Unlock +{batchSize} Live</span>
            </button>
          )}
        </div>
      ) : null}

      <div ref={sentinelRef} className="h-1" />

      <WhatsAppUnlockModal
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        stats={stats}
        directLinkUrl={settings?.adsterra.enabled ? settings.adsterra.directLinkUrl : undefined}
        shareContext={{
          title: activeStream?.username || streams[0]?.username,
          imageUrl: activeStream?.thumbUrl || streams[0]?.thumbUrl,
        }}
        onUnlocked={(next, batches) => {
          setStats(next);
          setLocalBatches(batches);
        }}
      />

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
              <AdPlacement
                placementId="live_modal"
                enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
                directLinkUrl={settings?.adsterra.directLinkUrl}
                label="VIP Access"
                className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center gap-1.5"
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

