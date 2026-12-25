"use client";

import { AdSlot } from "@/components/AdSlot";
import { AdPlacement } from "./AdPlacement";
import type { AdPlacementId } from "@/types/advertising";

interface AdBannerProps {
  placementId: AdPlacementId;
  html?: string;
  enabled?: boolean;
  directLinkUrl?: string | null;
  label?: string;
}

/**
 * Reusable advertising banner wrapper that renders HTML banner slots via AdSlot
 * or falls back to a clearly labeled AdPlacement CTA when no HTML snippet is set.
 */
export function AdBanner({
  placementId,
  html,
  enabled = true,
  directLinkUrl,
  label = "Sponsored",
}: AdBannerProps) {
  if (!enabled) return null;

  if (html && html.trim()) {
    return <AdSlot html={html} label={label} />;
  }

  return (
    <div className="my-4 w-full flex flex-col items-center justify-center">
      <span className="text-[10px] uppercase tracking-wider text-purple-900/45 mb-1">
        {label}
      </span>
      <AdPlacement
        placementId={placementId}
        enabled={enabled}
        directLinkUrl={directLinkUrl}
        label="Explore Sponsored Partner"
        className="px-5 py-2.5 rounded-full cta-gradient text-white text-xs font-bold flex items-center gap-1.5 shadow-md hover:scale-[1.02] transition-transform"
      />
    </div>
  );
}

