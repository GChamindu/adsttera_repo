"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Lock, Play, X } from "lucide-react";
import type { MediaItem, ReferralStats, SiteSettings } from "@/lib/types";
import { WhatsAppUnlockModal } from "@/components/WhatsAppUnlockModal";
import { AdSlot } from "@/components/AdSlot";

export default function VideosPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);

  useEffect(() => {
    Promise.all([fetch("/api/media?type=video"), fetch("/api/referrals")])
      .then(async ([mRes, rRes]) => {
        const mJson = await mRes.json();
        const rJson = await rRes.json();
        setItems(mJson.items || []);
        setSettings(mJson.settings || null);
        setStats(rJson);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const unlockedLimit = stats?.unlockedVideoCount ?? settings?.initialVideoLimit ?? 3;
  const unlockedItems = items.slice(0, unlockedLimit);
  const activeVideo = playerIndex !== null ? unlockedItems[playerIndex] : null;
  const related = activeVideo
    ? unlockedItems.filter((v) => v.id !== activeVideo.id).slice(0, 3)
    : [];

  function openVideo(idx: number) {
    if (idx >= unlockedLimit) {
      setUnlockOpen(true);
      return;
    }
    setPlayerIndex(idx);
    const item = items[idx];
    if (item) {
      fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }
  }

  function stepVideo(delta: number) {
    if (playerIndex === null || unlockedItems.length === 0) return;
    setPlayerIndex((playerIndex + delta + unlockedItems.length) % unlockedItems.length);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6">
      <section className="rounded-3xl brand-gradient text-white p-6 md:p-8 mb-6 shadow-xl">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
          <Film className="w-3.5 h-3.5 text-[#FF1493]" />
          <span>Video Library</span>
        </span>
        <h1 className="text-2xl md:text-3xl font-extrabold">Community Videos</h1>
        <p className="text-sm text-white/85 mt-1">
          {unlockedItems.length} of {items.length} videos unlocked. Invite friends to unlock more
          batches.
        </p>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-video rounded-2xl bg-purple-100 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-purple-100 p-12 text-center">
          <p className="font-bold text-[#43008A]">No videos uploaded yet.</p>
          <p className="text-sm text-purple-900/60 mt-1">
            Add <code>.mp4</code> files to <code>public/media/videos/</code> or upload in Admin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((video, idx) => {
            const locked = idx >= unlockedLimit;
            return (
              <button
                key={video.id}
                type="button"
                onClick={() => openVideo(idx)}
                className="group rounded-2xl overflow-hidden bg-white border border-purple-100 glow-card text-left transition-transform hover:-translate-y-1"
              >
                <div className="relative aspect-video bg-[#17052c] overflow-hidden">
                  {video.thumbnailUrl ? (
                    <img
                      src={video.thumbnailUrl}
                      alt={video.title}
                      loading="lazy"
                      className={`w-full h-full object-cover ${locked ? "blur-md brightness-75" : ""}`}
                    />
                  ) : (
                    <div className="w-full h-full brand-gradient opacity-85" />
                  )}
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-12 h-12 rounded-full cta-gradient text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                      {locked ? <Lock className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                    </span>
                  </div>
                  {video.duration ? (
                    <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[11px] font-bold">
                      {video.duration}
                    </span>
                  ) : null}
                </div>
                <div className="p-4">
                  <p className="font-bold text-sm text-[#1f1035] truncate">{video.title}</p>
                  <p className="text-xs text-purple-900/60 mt-0.5">{video.category}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full-Screen Video Modal Player */}
      {activeVideo && playerIndex !== null ? (
        <div
          className="fixed inset-0 z-50 bg-[#0d0219]/95 backdrop-blur-md flex flex-col justify-between p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-4xl mx-auto w-full flex items-center justify-between text-white mb-3">
            <h2 className="font-bold text-base truncate">{activeVideo.title}</h2>
            <button
              type="button"
              onClick={() => setPlayerIndex(null)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-[#FF1493] flex items-center justify-center"
              aria-label="Close video player"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="max-w-4xl mx-auto w-full">
            <video
              key={activeVideo.url}
              src={activeVideo.url}
              poster={activeVideo.thumbnailUrl}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[65dvh] rounded-2xl bg-black shadow-2xl"
            />

            <div className="flex items-center justify-between mt-3 text-white">
              <button
                type="button"
                onClick={() => stepVideo(-1)}
                className="px-4 py-2 rounded-full bg-white/15 hover:bg-[#8500F5] text-xs font-bold flex items-center gap-1.5"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <span className="text-xs text-white/70">
                {playerIndex + 1} / {unlockedItems.length}
              </span>
              <button
                type="button"
                onClick={() => stepVideo(1)}
                className="px-4 py-2 rounded-full bg-white/15 hover:bg-[#8500F5] text-xs font-bold flex items-center gap-1.5"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {settings?.adsterra.enabled && settings.adsterra.nativeBannerHtml ? (
              <AdSlot html={settings.adsterra.nativeBannerHtml} label="Sponsored" />
            ) : null}

            {related.length > 0 ? (
              <div className="mt-5">
                <p className="text-xs font-bold uppercase tracking-wider text-white/60 mb-2">
                  Up Next
                </p>
                <div className="grid grid-cols-3 gap-3">
                  {related.map((rel) => {
                    const idx = unlockedItems.findIndex((v) => v.id === rel.id);
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={() => setPlayerIndex(idx)}
                        className="rounded-xl bg-white/10 hover:bg-white/20 p-2 text-left text-white transition-colors"
                      >
                        <p className="text-xs font-bold truncate">{rel.title}</p>
                        <p className="text-[11px] text-white/60">{rel.duration || "Video"}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <WhatsAppUnlockModal
        open={unlockOpen}
        onClose={() => setUnlockOpen(false)}
        stats={stats}
        directLinkUrl={settings?.adsterra.enabled ? settings.adsterra.directLinkUrl : undefined}
      />
    </div>
  );
}

