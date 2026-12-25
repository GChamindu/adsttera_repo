"use client";

import { useState } from "react";
import { Check, Copy, Lock, Send, Share2, X } from "lucide-react";
import type { ReferralStats } from "@/lib/types";
import { trackSiteInteraction } from "@/lib/analytics";
import { AdPlacement } from "./advertising/AdPlacement";

export const LOCAL_SHARE_BATCHES_KEY = "pg_local_share_batches";

interface WhatsAppUnlockModalProps {
  open: boolean;
  onClose: () => void;
  stats: ReferralStats | null;
  directLinkUrl?: string;
  shareContext?: { id?: string; type?: "gallery" | "video"; title?: string; imageUrl?: string };
  onUnlocked?: (nextStats: ReferralStats, localBatches: number) => void;
}

export function WhatsAppUnlockModal({
  open,
  onClose,
  stats,
  directLinkUrl,
  shareContext,
  onUnlocked,
}: WhatsAppUnlockModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const slugBase = (shareContext?.title || "exclusive-vip-collection")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 42) || "exclusive-vip";

  let sharePath = "/";
  if (shareContext?.id?.startsWith("ph:")) {
    sharePath = `/s/${slugBase}-v${shareContext.id.slice(3)}`;
  } else if (shareContext?.id?.startsWith("ph-album:")) {
    sharePath = `/s/${slugBase}-p${shareContext.id.slice(9).replace(":", "-")}`;
  }

  const urlObj = new URL(sharePath, origin || "https://example.com");
  if (stats?.code) urlObj.searchParams.set("ref", stats.code);
  const referralUrl = origin ? urlObj.toString() : "";

  const shareText = `🔥 Exclusive Sri Lankan & Global Photos + HD Videos! Join now via my VIP link and unlock +10 bonus items: ${referralUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(
    shareText
  )}`;

  const nextMilestone = stats?.nextMilestone ?? 1;
  const visits = stats?.visits ?? 0;
  const pct = Math.min(100, Math.round((visits / Math.max(1, nextMilestone)) * 100));

  function triggerInstantUnlock(closeAfterMs?: number) {
    // 1. Optimistically increment local share batches immediately so UI unlocks right away
    let nextLocalBatches = 1;
    try {
      const prev = Number(localStorage.getItem(LOCAL_SHARE_BATCHES_KEY) || "0");
      nextLocalBatches = (Number.isFinite(prev) ? prev : 0) + 1;
      localStorage.setItem(LOCAL_SHARE_BATCHES_KEY, String(nextLocalBatches));
    } catch {
      // ignore storage errors
    }

    const baseStats: ReferralStats = stats ?? {
      code: "",
      visits: 0,
      unlockedGalleryCount: 20,
      unlockedVideoCount: 20,
      nextMilestone: 1,
      progressToNext: 0,
    };

    onUnlocked?.(
      {
        ...baseStats,
        unlockedGalleryCount: baseStats.unlockedGalleryCount + 10,
        unlockedVideoCount: baseStats.unlockedVideoCount + 10,
      },
      nextLocalBatches
    );

    // 2. Persist on server with keepalive so mobile app-switching doesn't cancel the request
    fetch("/api/referrals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "share_unlock" }),
      keepalive: true,
    })
      .then(async (res) => {
        if (res.ok) {
          const serverStats = (await res.json()) as ReferralStats;
          onUnlocked?.(serverStats, nextLocalBatches);
        }
      })
      .catch(() => {});

    if (closeAfterMs !== undefined) {
      setTimeout(() => onClose(), closeAfterMs);
    }
  }

  async function copyLinkToClipboard(): Promise<void> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(referralUrl);
        return;
      }
    } catch {
      // fallback below
    }
    try {
      const input = document.createElement("input");
      input.value = referralUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      document.body.removeChild(input);
    } catch {
      // ignore
    }
  }

  async function handleCopy() {
    await copyLinkToClipboard();
    trackSiteInteraction({ action: "share_copy", section: "unlock_modal", label: shareContext?.title });
    setCopied(true);
    triggerInstantUnlock(600);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleMoreAppsShare() {
    trackSiteInteraction({ action: "share_more_apps", section: "unlock_modal", label: shareContext?.title });
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: shareContext?.title || "MeetVibely VIP Gallery",
          text: shareText,
          url: referralUrl,
        });
      } catch {
        // even if share sheet is closed/unsupported, fallback to copy
        await copyLinkToClipboard();
      }
    } else {
      await copyLinkToClipboard();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
    triggerInstantUnlock(400);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17052c]/80 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock more community content"
    >
      <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white border border-purple-100 shadow-2xl">
        <div className="brand-gradient px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#FF1493]" />
            </span>
            <div>
              <h3 className="font-bold text-lg leading-tight">Share to Unlock +10</h3>
              <p className="text-xs text-white/80">Tap any share button below to unlock now</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              trackSiteInteraction({ action: "unlock_modal_close", section: "unlock_modal" });
              onClose();
            }}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-purple-950/80 leading-relaxed">
            Click <strong>Copy</strong>, <strong>WhatsApp</strong>, <strong>Telegram</strong>, or{" "}
            <strong>More Apps</strong> to instantly unlock <strong>+10 more</strong> photos and
            videos!
          </p>

          {/* Progress Bar */}
          <div className="rounded-2xl bg-[#FAF7FF] border border-purple-100 p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#43008A] mb-2">
              <span>Referral Progress</span>
              <span>
                {visits} / {nextMilestone}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-purple-100 overflow-hidden">
              <div
                className="h-full cta-gradient transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Copy Link */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={referralUrl}
              className="flex-1 text-xs bg-[#FAF7FF] border border-purple-200 rounded-xl px-3 py-2.5 text-purple-950 select-all"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-[#43008A] text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? "Unlocked!" : "Copy"}</span>
            </button>
          </div>

          {/* WhatsApp Share CTA */}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              trackSiteInteraction({ action: "share_whatsapp", section: "unlock_modal", label: shareContext?.title });
              triggerInstantUnlock(500);
            }}
            className="w-full py-3 rounded-2xl bg-[#25D366] hover:bg-[#1fb857] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-green-500/20 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>Share on WhatsApp (+10 Unlock)</span>
          </a>

          {/* Telegram / Social Share */}
          <div className="grid grid-cols-2 gap-2">
            <a
              href={tgHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                trackSiteInteraction({ action: "share_telegram", section: "unlock_modal", label: shareContext?.title });
                triggerInstantUnlock(500);
              }}
              className="py-2.5 rounded-2xl bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>
            <button
              type="button"
              onClick={handleMoreAppsShare}
              className="py-2.5 rounded-2xl bg-purple-100 hover:bg-purple-200 text-[#43008A] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>More Apps</span>
            </button>
          </div>

          <AdPlacement
            placementId="unlock_modal"
            enabled={Boolean(directLinkUrl)}
            directLinkUrl={directLinkUrl}
            label="Support Us (VIP Partner)"
            className="w-full py-2.5 rounded-2xl border border-purple-200 hover:bg-purple-50 text-[#7200D9] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
          />

          <button
            type="button"
            onClick={() => {
              trackSiteInteraction({ action: "unlock_modal_close", section: "unlock_modal" });
              onClose();
            }}
            className="w-full py-2 text-xs font-semibold text-purple-900/60 hover:text-[#7200D9] transition-colors"
          >
            Continue browsing unlocked content
          </button>
        </div>
      </div>
    </div>
  );
}
