"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Film, Lock, Maximize2, Play, Shuffle, X } from "lucide-react";
import type { MediaItem, ReferralStats, SiteSettings } from "@/lib/types";
import { AdSlot } from "@/components/AdSlot";
import { AdPlacement } from "@/components/advertising/AdPlacement";
import { WhatsAppUnlockModal } from "@/components/WhatsAppUnlockModal";
import { trackSiteInteraction } from "@/lib/analytics";
import { notify } from "@/lib/notify";

function isIframeSource(item: MediaItem): boolean {
  const target = item.embedUrl || item.url;
  return item.source === "external" || target.includes("/embed/") || target.startsWith("http");
}

function resolveThumbSrc(url?: string): string | undefined {
  if (!url) return undefined;
  if (/^https:\/\/pix-[^/]+\.phncdn\.com\//i.test(url)) {
    return `/api/img?u=${encodeURIComponent(url)}`;
  }
  return url;
}

export function VideosView({ initialRef }: { initialRef?: string }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [categories, setCategories] = useState<string[]>(["All"]);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [shuffling, setShuffling] = useState(false);

  const [inlinePlayingId, setInlinePlayingId] = useState<string | null>(null);
  const [playerIndex, setPlayerIndex] = useState<number | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [lockedShareItem, setLockedShareItem] = useState<MediaItem | null>(null);
  const [showNextLockedPreview, setShowNextLockedPreview] = useState(false);
  const [localBatches, setLocalBatches] = useState(0);
  const [sponsorBatches, setSponsorBatches] = useState(0);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refQuery = initialRef ? `?ref=${encodeURIComponent(initialRef)}` : "";
    fetch(`/api/referrals${refQuery}`)
      .then((r) => r.json())
      .then((d) => setStats(d))
      .catch(() => {});
  }, [initialRef]);

  function handleSponsorUnlock() {
    setSponsorBatches((prev) => prev + 1);
  }

  const loadVideos = useCallback(
    async (category: string, targetPage: number, append: boolean, isShuffle = false) => {
      if (isShuffle) setShuffling(true);
      else if (append) setLoadingMore(true);
      else setLoading(true);

      if (!append) setInlinePlayingId(null);

      try {
        const res = await fetch(
          `/api/media?type=video&category=${encodeURIComponent(category)}&shuffle=1&page=${targetPage}`
        );
        const mJson = await res.json();
        const incoming: MediaItem[] = mJson.items || [];
        setSettings(mJson.settings || null);
        setHasMore(Boolean(mJson.hasMore));
        setCategories((prev) =>
          Array.from(new Set(["All", ...prev.filter((c) => c !== "All"), ...(mJson.categories || [])]))
        );
        setItems((prev) => {
          if (!append) return incoming;
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...incoming.filter((i) => !seen.has(i.id))];
        });
      } catch {
        // keep current state on transient error
      } finally {
        setLoading(false);
        setLoadingMore(false);
        setShuffling(false);
      }
    },
    []
  );

  useEffect(() => {
    setPage(1);
    loadVideos(activeCategory, 1, false, false);
  }, [activeCategory, loadVideos]);

  const baseLimit = settings?.initialVideoLimit ?? 10;
  const batchSize = settings?.videoBatchSize ?? 10;
  const unlockedLimit = baseLimit + (localBatches + sponsorBatches) * batchSize;
  const hasSponsorLink = Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl);
  // First unlock (10 -> 20) is always Share to Unlock, then alternates with Sponsor unlock
  const nextUnlockIsSponsor = hasSponsorLink && sponsorBatches < localBatches;
  const unlockedItems = items.slice(0, unlockedLimit);
  const lockedCount = Math.max(0, items.length - unlockedItems.length);

  useEffect(() => {
    if (hasMore && !loading && !loadingMore && items.length > 0 && unlockedLimit >= items.length - 10) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadVideos(activeCategory, nextPage, true, false);
    }
  }, [activeCategory, hasMore, items.length, loadVideos, loading, loadingMore, page, unlockedLimit]);

  const activeVideo = playerIndex !== null ? unlockedItems[playerIndex] : null;
  const related = activeVideo ? unlockedItems.filter((v) => v.id !== activeVideo.id).slice(0, 3) : [];

  function trackView(item: MediaItem) {
    fetch("/api/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    }).catch(() => {});
  }

  function handleCardPlay(idx: number) {
    if (idx >= unlockedLimit) {
      const clicked = items[idx] || null;
      setLockedShareItem(clicked);
      trackSiteInteraction({ action: "unlock_modal_open", section: "videos", itemId: clicked?.id });
      notify(`Locked Video Click: ${clicked?.title || "Videos"}`);
      setUnlockOpen(true);
      return;
    }
    const item = items[idx];
    if (!item) return;
    trackSiteInteraction({ action: "video_play", section: "videos", itemId: item.id, label: item.title });
    notify(`Video Click: ${item.title}`);
    trackView(item);
    // On mobile viewports, open the full-width Theater player so the embed fills the screen cleanly
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setInlinePlayingId(null);
      setPlayerIndex(idx);
    } else {
      setInlinePlayingId(item.id);
    }
  }

  function openTheater(idx: number) {
    if (idx >= unlockedLimit) {
      const clicked = items[idx] || null;
      setLockedShareItem(clicked);
      notify(`Locked Video Theater: ${clicked?.title || "Videos"}`);
      setUnlockOpen(true);
      return;
    }
    setInlinePlayingId(null);
    setPlayerIndex(idx);
    const item = items[idx];
    if (item) {
      trackSiteInteraction({ action: "video_theater", section: "videos", itemId: item.id, label: item.title });
      notify(`Video Theater: ${item.title}`);
      trackView(item);
    }
  }

  function stepVideo(delta: number) {
    if (playerIndex === null || unlockedItems.length === 0) return;
    notify(delta > 0 ? "Videos: Next" : "Videos: Prev");
    setPlayerIndex((playerIndex + delta + unlockedItems.length) % unlockedItems.length);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6 pb-16">
      <section className="rounded-3xl brand-gradient text-white p-6 md:p-8 mb-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <Film className="w-3.5 h-3.5 text-[#FF1493]" />
              <span>Unlimited Videos • Auto-Shuffled</span>
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold">Community Videos</h1>
            <p className="text-sm text-white/85 mt-1">
              <strong>{unlockedItems.length}</strong> unlocked &bull;{" "}
              <strong>+{lockedCount}</strong> locked ({items.length} loaded). Share with friends
              or groups to unlock <strong>+{batchSize}</strong> more videos!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "videos_shuffle", section: "videos", label: activeCategory });
                notify("Videos: Shuffle Random");
                setPage(1);
                loadVideos(activeCategory, 1, false, true);
              }}
              disabled={shuffling}
              className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Shuffle className={`w-4 h-4 ${shuffling ? "animate-spin" : ""}`} />
              <span>{shuffling ? "Shuffling..." : "Shuffle Random"}</span>
            </button>
            {lockedCount > 0 ? (
              nextUnlockIsSponsor ? (
                <AdPlacement
                  placementId="videos_hero"
                  enabled={hasSponsorLink}
                  directLinkUrl={settings?.adsterra.directLinkUrl}
                  label={`Explore Sponsor to Unlock +${batchSize}`}
                  onAfterClick={() => {
                    setShowNextLockedPreview(false);
                    handleSponsorUnlock();
                  }}
                  className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 hover:scale-[1.02] transition-transform"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLockedShareItem(items[unlockedLimit] || items[0] || null);
                    trackSiteInteraction({ action: "unlock_modal_open", section: "videos", label: "hero_unlock_btn" });
                    notify("Videos: Share to Unlock");
                    setUnlockOpen(true);
                  }}
                  className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 hover:scale-[1.02] transition-transform"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Share to Unlock +{batchSize} More</span>
                </button>
              )
            ) : null}
            <AdPlacement
              placementId="videos_hero"
              enabled={hasSponsorLink}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label="VIP Partner"
            />
          </div>
        </div>
      </section>

      {categories.length > 1 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "category_select", section: "videos", label: cat });
                notify(`Videos Category: ${cat}`);
                setActiveCategory(cat);
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                activeCategory === cat
                  ? "cta-gradient text-white shadow-md"
                  : "bg-white text-[#43008A] border border-purple-100 hover:border-[#7200D9]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-video rounded-2xl bg-purple-100 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-purple-100 p-12 text-center">
          <p className="font-bold text-[#43008A]">No videos found for this tag yet.</p>
          <p className="text-sm text-purple-900/60 mt-1">
            Try switching tags or clicking Shuffle Random.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {unlockedItems.map((video, idx) => {
            const isPlayingInline = inlinePlayingId === video.id;
            const embedSrc = video.embedUrl || video.url;

            return (
              <div
                key={`${video.id}:${idx}`}
                className="group rounded-2xl overflow-hidden bg-white border border-purple-100 glow-card text-left transition-transform hover:-translate-y-0.5 flex flex-col"
              >
                <div className="relative aspect-video bg-[#17052c] overflow-hidden">
                  {isPlayingInline ? (
                    isIframeSource(video) ? (
                      <iframe
                        src={embedSrc}
                        title={video.title}
                        scrolling="no"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                        className="absolute inset-0 w-full h-full border-0"
                      />
                    ) : (
                      <video
                        src={video.url}
                        poster={video.thumbnailUrl}
                        controls
                        autoPlay
                        playsInline
                        className="w-full h-full object-cover bg-black"
                      />
                    )
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleCardPlay(idx)}
                      className="w-full h-full block relative text-left"
                      aria-label={`Play ${video.title}`}
                    >
                      {video.thumbnailUrl ? (
                        <img
                          src={resolveThumbSrc(video.thumbnailUrl)}
                          alt={video.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full brand-gradient opacity-85" />
                      )}
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full cta-gradient text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-5 h-5 ml-0.5" />
                        </span>
                      </div>
                      {video.duration ? (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-bold">
                          {video.duration}
                        </span>
                      ) : null}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openTheater(idx)}
                    title="Open Theater Mode"
                    aria-label="Open Theater Mode"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/65 hover:bg-[#8500F5] text-white flex items-center justify-center transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <p className="font-bold text-sm text-[#1f1035] line-clamp-2">{video.title}</p>
                  <div className="flex items-center justify-between mt-2 text-xs text-purple-900/60">
                    <span>{video.category}</span>
                    {video.views > 0 ? <span>{video.views.toLocaleString()} views</span> : null}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Locked preview video cards (same blurred card pattern as GalleryView) */}
          {showNextLockedPreview && !nextUnlockIsSponsor
            ? items.slice(unlockedLimit, unlockedLimit + batchSize).map((video, offset) => {
                const realIdx = unlockedLimit + offset;
                return (
                  <button
                    key={`locked:${video.id}:${realIdx}`}
                    type="button"
                    onClick={() => handleCardPlay(realIdx)}
                    className="group rounded-2xl overflow-hidden bg-white border border-purple-200 glow-card text-left transition-transform hover:-translate-y-0.5 flex flex-col"
                  >
                    <div className="relative aspect-video bg-[#17052c] overflow-hidden w-full">
                      {video.thumbnailUrl ? (
                        <img
                          src={resolveThumbSrc(video.thumbnailUrl)}
                          alt={video.title}
                          loading="lazy"
                          className="w-full h-full object-cover blur-lg scale-110 brightness-75"
                        />
                      ) : (
                        <div className="w-full h-full brand-gradient opacity-85 blur-lg" />
                      )}
                      <div className="absolute inset-0 bg-[#1e063b]/55 flex flex-col items-center justify-center p-3 text-center text-white">
                        <span className="w-11 h-11 rounded-full cta-gradient flex items-center justify-center shadow-lg mb-2">
                          <Lock className="w-5 h-5" />
                        </span>
                        <span className="text-xs font-bold">Tap to Share &amp; Unlock</span>
                      </div>
                      {video.duration ? (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/75 text-white text-[11px] font-bold">
                          {video.duration}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between w-full">
                      <p className="font-bold text-sm text-[#1f1035]/60 line-clamp-2 blur-[2px] select-none">
                        {video.title}
                      </p>
                      <div className="flex items-center justify-between mt-2 text-xs text-purple-900/50">
                        <span>{video.category}</span>
                        <span>Locked</span>
                      </div>
                    </div>
                  </button>
                );
              })
            : null}
        </div>
      )}

      {/* Locked Next-Batch Gate (matching GalleryView) */}
      {!loading && (lockedCount > 0 || hasMore) ? (
        <div className="mt-6 rounded-3xl bg-white border border-purple-200 p-5 sm:p-6 text-center shadow-sm flex flex-col items-center gap-3">
          <span className="text-[11px] uppercase tracking-wider font-bold text-purple-900/50">
            {nextUnlockIsSponsor ? "Sponsored Unlock" : `Next ${batchSize} Collection`} &bull; +
            {lockedCount} more available
          </span>
          <p className="text-sm sm:text-base font-extrabold text-[#43008A]">
            {nextUnlockIsSponsor
              ? `Explore our Sponsored Partner to unlock the next ${batchSize} videos!`
              : showNextLockedPreview
              ? `Tap any locked video above or click Share to unlock all ${batchSize} videos!`
              : `Reveal the next ${batchSize} locked videos and share to unlock them!`}
          </p>
          {nextUnlockIsSponsor ? (
            <AdPlacement
              placementId="videos_hero"
              enabled={hasSponsorLink}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label={`Explore Sponsored Partner (+${batchSize} Videos)`}
              onAfterClick={() => {
                setShowNextLockedPreview(false);
                handleSponsorUnlock();
              }}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            />
          ) : !showNextLockedPreview ? (
            <button
              type="button"
              onClick={() => {
                notify("Videos: Show More");
                setShowNextLockedPreview(true);
              }}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            >
              <Lock className="w-4 h-4" />
              <span>Show More (+{batchSize} Locked)</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLockedShareItem(items[unlockedLimit] || items[0] || null);
                trackSiteInteraction({ action: "unlock_modal_open", section: "videos", label: "boundary_share_btn" });
                notify("Videos: Share to Unlock");
                setUnlockOpen(true);
              }}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            >
              <Lock className="w-4 h-4" />
              <span>Share to Unlock +{batchSize} Videos</span>
            </button>
          )}
        </div>
      ) : null}

      {settings?.adsterra.enabled && settings.adsterra.inlineBannerHtml ? (
        <div className="mt-6">
          <AdSlot html={settings.adsterra.inlineBannerHtml} label="Sponsored" />
        </div>
      ) : null}

      <div ref={sentinelRef} className="h-1" />

      {/* Theater Modal Player */}
      {activeVideo && playerIndex !== null ? (
        <div
          className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#0d0219]/98 backdrop-blur-md flex flex-col justify-between py-2 px-0 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-5xl mx-auto w-full flex items-center justify-between text-white mb-2 px-3 sm:px-1">
            <h2 className="font-bold text-sm sm:text-base truncate pr-4">{activeVideo.title}</h2>
            <button
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "video_close", section: "videos", itemId: activeVideo.id });
                notify("Close video player");
                setPlayerIndex(null);
              }}
              className="w-11 h-11 rounded-full bg-white/20 hover:bg-[#FF1493] flex items-center justify-center shrink-0 shadow-lg"
              aria-label="Close video player"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="max-w-5xl mx-auto w-full flex-1 flex flex-col justify-center">
            {isIframeSource(activeVideo) ? (
              <div className="relative aspect-video w-full sm:rounded-2xl overflow-hidden bg-black shadow-2xl">
                <iframe
                  key={activeVideo.embedUrl || activeVideo.url}
                  src={activeVideo.embedUrl || activeVideo.url}
                  title={activeVideo.title}
                  width="100%"
                  height="100%"
                  scrolling="no"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  className="absolute inset-0 w-full h-full border-0"
                />
              </div>
            ) : (
              <video
                key={activeVideo.url}
                src={activeVideo.url}
                poster={activeVideo.thumbnailUrl}
                controls
                autoPlay
                playsInline
                className="w-full max-h-[78dvh] sm:rounded-2xl bg-black shadow-2xl"
              />
            )}

            <div className="flex items-center justify-between mt-3 px-3 sm:px-0 text-white">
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
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {related.map((rel, rIdx) => {
                    const idx = unlockedItems.findIndex((v) => v.id === rel.id);
                    return (
                      <button
                        key={`rel:${rel.id}:${rIdx}`}
                        type="button"
                        onClick={() => {
                          notify(`Up Next Video: ${rel.title}`);
                          setPlayerIndex(idx);
                        }}
                        className="rounded-xl bg-white/10 hover:bg-white/20 p-2.5 text-left text-white transition-colors"
                      >
                        <p className="text-xs font-bold truncate">{rel.title}</p>
                        <p className="text-[11px] text-white/60 mt-0.5">
                          {rel.duration || "Video"}
                        </p>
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
        shareContext={{
          id: lockedShareItem?.id || activeVideo?.id || items[unlockedLimit]?.id || items[0]?.id,
          type: "video",
          title: lockedShareItem?.title || activeVideo?.title || items[unlockedLimit]?.title || items[0]?.title,
          imageUrl:
            lockedShareItem?.thumbnailUrl ||
            activeVideo?.thumbnailUrl ||
            items[unlockedLimit]?.thumbnailUrl ||
            items[0]?.thumbnailUrl,
        }}
        onUnlocked={(next) => {
          setStats(next);
          setLocalBatches((prev) => prev + 1);
          setShowNextLockedPreview(false);
        }}
      />
    </div>
  );
}

