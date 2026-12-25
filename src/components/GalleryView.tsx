"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Lock, Shuffle, Sparkles, X } from "lucide-react";
import type { MediaItem, ReferralStats, SiteSettings } from "@/lib/types";
import { AdSlot } from "./AdSlot";
import { AdPlacement } from "./advertising/AdPlacement";
import { LOCAL_SHARE_BATCHES_KEY, WhatsAppUnlockModal } from "./WhatsAppUnlockModal";
import { trackSiteInteraction } from "@/lib/analytics";
import { notify } from "@/lib/notify";

const LOCAL_SPONSOR_BATCHES_KEY = "pg_local_sponsor_batches";

function resolveImageSrc(url: string): string {
  if (/^https:\/\/pix-[^/]+\.phncdn\.com\//i.test(url)) {
    return `/api/img?u=${encodeURIComponent(url)}`;
  }
  return url;
}

export function GalleryView({ initialRef }: { initialRef?: string }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [shuffling, setShuffling] = useState(false);

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [lockedShareItem, setLockedShareItem] = useState<MediaItem | null>(null);
  const [showNextLockedPreview, setShowNextLockedPreview] = useState(false);
  const [localBatches, setLocalBatches] = useState(0);
  const [sponsorBatches, setSponsorBatches] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const touchStartX = useRef<number | null>(null);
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

  const loadGallery = useCallback(
    async (category: string, targetPage: number, append: boolean, isShuffle = false) => {
      if (isShuffle) setShuffling(true);
      else if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const mediaRes = await fetch(
          `/api/media?type=gallery&category=${encodeURIComponent(category)}&shuffle=1&page=${targetPage}`
        );
        const mediaJson = await mediaRes.json();
        const incoming: MediaItem[] = mediaJson.items || [];
        setSettings(mediaJson.settings || null);
        setHasMore(Boolean(mediaJson.hasMore));
        setCategories((prev) =>
          Array.from(new Set(["All", ...prev.filter((c) => c !== "All"), ...(mediaJson.categories || [])]))
        );
        setItems((prev) => {
          if (!append) return incoming;
          const seenIds = new Set(prev.map((i) => i.id));
          const seenUrls = new Set(prev.map((i) => i.url));
          return [...prev, ...incoming.filter((i) => !seenIds.has(i.id) && !seenUrls.has(i.url))];
        });
      } catch {
        // keep current state on transient network errors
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
    loadGallery(activeCategory, 1, false, false);
  }, [activeCategory, loadGallery]);

  const baseLimit = settings?.initialGalleryLimit ?? 20;
  const batchSize = settings?.galleryBatchSize ?? 10;
  const unlockedLimit = baseLimit + (localBatches + sponsorBatches) * batchSize;
  const validItems = items.filter((i) => !failedUrls.has(i.url));
  const nextUnlockIsSponsor = sponsorBatches <= localBatches;
  const unlockedItems = validItems.slice(0, unlockedLimit);
  const lockedCount = Math.max(0, validItems.length - unlockedItems.length);

  useEffect(() => {
    if (hasMore && !loading && !loadingMore && items.length > 0 && unlockedLimit >= items.length - 10) {
      const nextPage = page + 1;
      setPage(nextPage);
      loadGallery(activeCategory, nextPage, true, false);
    }
  }, [activeCategory, hasMore, items.length, loadGallery, loading, loadingMore, page, unlockedLimit]);

  function openImage(idx: number) {
    if (idx >= unlockedLimit) {
      const clicked = validItems[idx] || validItems[unlockedLimit] || validItems[0] || null;
      setLockedShareItem(clicked);
      trackSiteInteraction({ action: "unlock_modal_open", section: "gallery", itemId: clicked?.id });
      notify(`Locked Image Click: ${clicked?.title || "Gallery"}`);
      setUnlockOpen(true);
      return;
    }
    setLightboxIndex(idx);
    const item = validItems[idx];
    if (item) {
      trackSiteInteraction({ action: "image_open", section: "gallery", itemId: item.id, label: item.title });
      notify(`Image Click: ${item.title}`);
      fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }
  }

  function stepLightbox(delta: number) {
    if (lightboxIndex === null || unlockedItems.length === 0) return;
    notify(delta > 0 ? "Gallery Next Image" : "Gallery Prev Image");
    setLightboxIndex((lightboxIndex + delta + unlockedItems.length) % unlockedItems.length);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (lightboxIndex === null) return;
      if (e.key === "Escape") setLightboxIndex(null);
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const activeItem = lightboxIndex !== null ? unlockedItems[lightboxIndex] : null;
  const relatedItems = activeItem ? unlockedItems.filter((i) => i.id !== activeItem.id).slice(0, 4) : [];

  return (
    <div className="max-w-6xl mx-auto px-4 pt-6 pb-16">
      {/* Hero Banner */}
      <section className="rounded-3xl brand-gradient text-white p-6 md:p-8 mb-6 shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-[#FF1493]" />
              <span>Unlimited Gallery • Auto-Shuffled</span>
            </span>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              Explore Curated Purple Moments
            </h1>
            <p className="text-sm text-white/85 mt-1 max-w-xl">
              <strong>{unlockedItems.length}</strong> unlocked &bull;{" "}
              <strong>+{lockedCount}</strong> locked ({items.length} loaded). Share your link with
              friends or groups to unlock <strong>+{settings?.galleryBatchSize ?? 10}</strong> more
              photos each time!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            <button
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "gallery_shuffle", section: "gallery", label: activeCategory });
                notify("Gallery: Shuffle Photos");
                setPage(1);
                loadGallery(activeCategory, 1, false, true);
              }}
              disabled={shuffling}
              className="px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Shuffle className={`w-4 h-4 ${shuffling ? "animate-spin" : ""}`} />
              <span>{shuffling ? "Shuffling..." : "Shuffle Photos"}</span>
            </button>
            {lockedCount > 0 ? (
              nextUnlockIsSponsor ? (
                <AdPlacement
                  placementId="gallery_hero"
                  enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
                  directLinkUrl={settings?.adsterra.directLinkUrl}
                  label={`Explore Sponsor to Unlock +${batchSize}`}
                  onAfterClick={handleSponsorUnlock}
                  className="cta-gradient px-5 py-2.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 hover:scale-[1.02] transition-transform"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setLockedShareItem(validItems[unlockedLimit] || validItems[0] || null);
                    trackSiteInteraction({ action: "unlock_modal_open", section: "gallery", label: "hero_unlock_btn" });
                    notify("Gallery: Share to Unlock");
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
              placementId="gallery_hero"
              enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label="VIP Partner"
            />
          </div>
        </div>
      </section>

      {/* Category Filter Pills */}
      {categories.length > 1 ? (
        <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-4">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "category_select", section: "gallery", label: cat });
                notify(`Gallery Category: ${cat}`);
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
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] rounded-2xl bg-purple-100/70 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl bg-white border border-purple-100 p-12 text-center">
          <p className="font-bold text-[#43008A]">No gallery images found.</p>
          <p className="text-sm text-purple-900/60 mt-1">
            Try clicking Shuffle Photos or switching categories.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
          {unlockedItems.map((item, idx) => (
            <button
              key={`${item.id}:${idx}`}
              type="button"
              onClick={() => openImage(idx)}
              className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-white border border-purple-100 glow-card text-left transition-transform hover:-translate-y-1"
            >
              <img
                src={resolveImageSrc(item.url)}
                alt={item.title}
                loading="lazy"
                onError={() =>
                  setFailedUrls((prev) => {
                    const next = new Set(prev);
                    next.add(item.url);
                    return next;
                  })
                }
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-[#1a0533]/85 via-[#1a0533]/35 to-transparent text-white">
                <p className="text-xs font-bold truncate">{item.title}</p>
                <p className="text-[11px] text-white/75 truncate">{item.category}</p>
              </div>
            </button>
          ))}

          {/* When user clicks Show More after 20+ items, reveal the next 10 locked preview cards */}
          {showNextLockedPreview && !nextUnlockIsSponsor
            ? validItems.slice(unlockedLimit, unlockedLimit + batchSize).map((item, offset) => {
                const realIdx = unlockedLimit + offset;
                return (
                  <button
                    key={`locked:${item.id}:${realIdx}`}
                    type="button"
                    onClick={() => openImage(realIdx)}
                    className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-white border border-purple-200 glow-card text-left transition-transform hover:-translate-y-1"
                  >
                    <img
                      src={resolveImageSrc(item.url)}
                      alt={item.title}
                      loading="lazy"
                      className="w-full h-full object-cover blur-lg scale-110 brightness-75"
                    />
                    <div className="absolute inset-0 bg-[#1e063b]/55 flex flex-col items-center justify-center p-3 text-center text-white">
                      <span className="w-11 h-11 rounded-full cta-gradient flex items-center justify-center shadow-lg mb-2">
                        <Lock className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold">Tap to Share &amp; Unlock</span>
                    </div>
                  </button>
                );
              })
            : null}
        </div>
      )}

      {/* Locked Next-Batch Gate (hidden until unlocked / Show More) */}
      {!loading && (lockedCount > 0 || hasMore) ? (
        <div className="mt-6 rounded-3xl bg-white border border-purple-200 p-5 sm:p-6 text-center shadow-sm flex flex-col items-center gap-3">
          <span className="text-[11px] uppercase tracking-wider font-bold text-purple-900/50">
            {nextUnlockIsSponsor ? "Sponsored Unlock" : "Next 10 Collection"} &bull; +
            {lockedCount} more available
          </span>
          <p className="text-sm sm:text-base font-extrabold text-[#43008A]">
            {nextUnlockIsSponsor
              ? `Explore our Sponsored Partner to unlock the next ${batchSize} photos!`
              : showNextLockedPreview
              ? `Tap any locked photo above or click Share to unlock all ${batchSize} photos!`
              : `Reveal the next ${batchSize} locked photos and share to unlock them!`}
          </p>
          {nextUnlockIsSponsor ? (
            <AdPlacement
              placementId="gallery_hero"
              enabled={Boolean(settings?.adsterra.enabled && settings?.adsterra.directLinkUrl)}
              directLinkUrl={settings?.adsterra.directLinkUrl}
              label={`Explore Sponsored Partner (+${batchSize} Photos)`}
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
                notify("Gallery: Show More");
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
                setLockedShareItem(validItems[unlockedLimit] || validItems[0] || null);
                trackSiteInteraction({ action: "unlock_modal_open", section: "gallery", label: "boundary_share_btn" });
                notify("Gallery: Share to Unlock");
                setUnlockOpen(true);
              }}
              className="px-6 py-3 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-2 shadow-lg hover:scale-[1.02] transition-transform"
            >
              <Lock className="w-4 h-4" />
              <span>Share to Unlock +{batchSize} Photos</span>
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

      {/* Full-Screen Responsive Image Lightbox */}
      {activeItem && lightboxIndex !== null ? (
        <div
          className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#0f031e]/97 backdrop-blur-md flex flex-col justify-between p-2 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
            if (Math.abs(delta) > 45) {
              stepLightbox(delta > 0 ? -1 : 1);
            }
            touchStartX.current = null;
          }}
        >
          <div className="flex items-center justify-between text-white px-1 pt-1">
            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-white/15">
              {lightboxIndex + 1} / {unlockedItems.length}
            </span>
            <button
              type="button"
              onClick={() => {
                trackSiteInteraction({ action: "image_close", section: "gallery", itemId: activeItem.id });
                notify("Close lightbox");
                setLightboxIndex(null);
              }}
              className="w-11 h-11 rounded-full bg-white/20 hover:bg-[#FF1493] flex items-center justify-center transition-colors shadow-lg"
              aria-label="Close lightbox"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center my-2 min-h-0 w-full">
            <button
              type="button"
              onClick={() => stepLightbox(-1)}
              className="flex absolute left-1 sm:left-3 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-[#8500F5] text-white items-center justify-center backdrop-blur"
              aria-label="Previous image"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <img
              src={resolveImageSrc(activeItem.url)}
              alt={activeItem.title}
              className="w-full h-full max-h-[78dvh] max-w-[96vw] object-contain rounded-2xl shadow-2xl"
            />

            <button
              type="button"
              onClick={() => stepLightbox(1)}
              className="flex absolute right-1 sm:right-3 z-10 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/50 hover:bg-[#8500F5] text-white items-center justify-center backdrop-blur"
              aria-label="Next image"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <div className="text-center text-white space-y-2">
            <p className="text-sm font-bold">{activeItem.title}</p>
            {activeItem.caption ? (
              <p className="text-xs text-white/75">{activeItem.caption}</p>
            ) : null}
            {relatedItems.length > 0 ? (
              <div className="flex items-center justify-center gap-2 pt-1 overflow-x-auto">
                {relatedItems.map((rel, rIdx) => {
                  const relIdx = unlockedItems.findIndex((i) => i.id === rel.id);
                  return (
                    <button
                      key={`rel:${rel.id}:${rIdx}`}
                      type="button"
                      onClick={() => {
                        notify(`Related Image: ${rel.title}`);
                        setLightboxIndex(relIdx);
                      }}
                      className="w-12 h-12 rounded-xl overflow-hidden border border-white/25 hover:border-[#FF1493] shrink-0"
                    >
                      <img src={resolveImageSrc(rel.url)} alt={rel.title} className="w-full h-full object-cover" />
                    </button>
                  );
                })}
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
          id: lockedShareItem?.id || activeItem?.id || validItems[unlockedLimit]?.id || validItems[0]?.id,
          type: "gallery",
          title: lockedShareItem?.title || activeItem?.title || validItems[unlockedLimit]?.title || validItems[0]?.title,
          imageUrl: lockedShareItem?.url || activeItem?.url || validItems[unlockedLimit]?.url || validItems[0]?.url,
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
