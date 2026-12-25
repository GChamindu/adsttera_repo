"use client";

import { useState } from "react";
import { Check, Copy, ExternalLink, Lock, Send, Share2, X } from "lucide-react";
import type { ReferralStats } from "@/lib/types";

interface WhatsAppUnlockModalProps {
  open: boolean;
  onClose: () => void;
  stats: ReferralStats | null;
  directLinkUrl?: string;
  shareContext?: { title?: string; imageUrl?: string };
  onUnlocked?: (nextStats: ReferralStats) => void;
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
  const [unlocking, setUnlocking] = useState(false);

  if (!open) return null;

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const urlObj = new URL(origin || "https://example.com");
  if (stats?.code) urlObj.searchParams.set("ref", stats.code);
  if (shareContext?.imageUrl) urlObj.searchParams.set("img", shareContext.imageUrl);
  if (shareContext?.title) urlObj.searchParams.set("title", shareContext.title);
  const referralUrl = origin ? urlObj.toString() : "";

  const shareText = `🔥 Exclusive Sri Lankan & Global Photos + HD Videos! Join now via my VIP link and unlock +10 bonus items: ${referralUrl}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  const tgHref = `https://t.me/share/url?url=${encodeURIComponent(referralUrl)}&text=${encodeURIComponent(
    shareText
  )}`;

  const nextMilestone = stats?.nextMilestone ?? 1;
  const visits = stats?.visits ?? 0;
  const pct = Math.min(100, Math.round((visits / Math.max(1, nextMilestone)) * 100));

  async function confirmShareUnlock() {
    if (unlocking) return;
    setUnlocking(true);
    try {
      const res = await fetch("/api/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "share_unlock" }),
      });
      if (res.ok) {
        const nextStats = (await res.json()) as ReferralStats;
        onUnlocked?.(nextStats);
      }
    } catch {
      // ignore network error
    } finally {
      setUnlocking(false);
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      await confirmShareUnlock();
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareContext?.title || "MeetVibely VIP Gallery",
          text: shareText,
          url: referralUrl,
        });
        await confirmShareUnlock();
        onClose();
        return;
      } catch {
        // user cancelled native share
      }
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#17052c]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock more community content"
    >
      <div className="relative w-full max-w-md rounded-3xl bg-white border border-purple-100 shadow-2xl overflow-hidden">
        <div className="brand-gradient px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Lock className="w-5 h-5 text-[#FF1493]" />
            </span>
            <div>
              <h3 className="font-bold text-lg leading-tight">Share to Unlock +10</h3>
              <p className="text-xs text-white/80">Share with friends or groups to unlock now</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-purple-950/80 leading-relaxed">
            Share your invite link on <strong>WhatsApp, Telegram, or Social Media</strong> to
            instantly unlock <strong>+10 more</strong> photos and videos!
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
              confirmShareUnlock();
              setTimeout(() => onClose(), 800);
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
                confirmShareUnlock();
                setTimeout(() => onClose(), 800);
              }}
              className="py-2.5 rounded-2xl bg-[#0088cc] hover:bg-[#0077b5] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Telegram</span>
            </a>
            <button
              type="button"
              onClick={handleNativeShare}
              className="py-2.5 rounded-2xl bg-purple-100 hover:bg-purple-200 text-[#43008A] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>More Apps</span>
            </button>
          </div>

          {directLinkUrl ? (
            <a
              href={directLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-2xl border border-purple-200 hover:bg-purple-50 text-[#7200D9] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Support Us (VIP Partner)</span>
            </a>
          ) : null}

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 text-xs font-semibold text-purple-900/60 hover:text-[#7200D9] transition-colors"
          >
            Continue browsing unlocked content
          </button>
        </div>
      </div>
    </div>
  );
}
