"use client";

import { ExternalLink } from "lucide-react";
import type { AdPlacementId } from "@/types/advertising";
import { useAdvertising } from "@/hooks/useAdvertising";
import { trackSiteInteraction } from "@/lib/analytics";

interface AdPlacementProps {
  placementId: AdPlacementId;
  enabled?: boolean;
  directLinkUrl?: string | null;
  label?: string;
  className?: string;
  onAfterClick?: () => void;
}

/**
 * Reusable, clearly labeled Sponsored CTA button that opens the configured
 * advertising URL in a separate browser window on direct user click.
 */
export function AdPlacement({
  placementId,
  enabled = true,
  directLinkUrl,
  label = "VIP Partner",
  className = "px-4 py-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition-colors",
  onAfterClick,
}: AdPlacementProps) {
  const { enabled: isEnabled, openAdInNewWindow } = useAdvertising({
    placementId,
    enabled,
    directLinkUrl,
  });

  if (!isEnabled) return null;

  return (
    <button
      type="button"
      onClick={() => {
        trackSiteInteraction({ action: "ad_click", section: "ads", itemId: placementId, label });
        openAdInNewWindow();
        onAfterClick?.();
      }}
      className={className}
      aria-label={`Sponsored: ${label}`}
    >
      <ExternalLink className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );
}

