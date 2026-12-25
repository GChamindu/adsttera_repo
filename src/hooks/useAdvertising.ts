"use client";

import { useCallback, useEffect, useMemo } from "react";
import type { AdPlacementId } from "@/types/advertising";
import { buildAdConfig, validateAdUrl } from "@/lib/advertising/ad-config";
import { trackAdEvent } from "@/lib/advertising/ad-events";
import { canTriggerAdClick, recordAdFrequencyClick } from "@/lib/advertising/ad-frequency";
import { openSponsorLink } from "@/lib/sponsor-action";

interface UseAdvertisingOptions {
  placementId: AdPlacementId;
  enabled?: boolean;
  directLinkUrl?: string | null;
}

/**
 * Reusable React hook for policy-compliant, user-initiated advertising placements.
 * Opens the validated HTTPS destination in a separate browser window (not a tab)
 * and enforces session frequency caps.
 */
export function useAdvertising({
  placementId,
  enabled = true,
  directLinkUrl,
}: UseAdvertisingOptions) {
  const config = useMemo(
    () => buildAdConfig({ enabled, directLinkUrl }),
    [enabled, directLinkUrl]
  );

  useEffect(() => {
    if (config.enabled) {
      trackAdEvent(placementId, "impression");
    }
  }, [config.enabled, placementId]);

  const openAdInNewWindow = useCallback(
    (overrideUrl?: string | null) => {
      if (!config.enabled) return false;

      if (!canTriggerAdClick(config)) {
        trackAdEvent(placementId, "skipped_frequency");
        return false;
      }

      const targetUrl = validateAdUrl(overrideUrl) || config.destinationUrl;
      recordAdFrequencyClick(placementId);
      trackAdEvent(placementId, "click");
      openSponsorLink(targetUrl);
      return true;
    },
    [config, placementId]
  );

  return {
    enabled: config.enabled,
    destinationUrl: config.destinationUrl,
    openAdInNewWindow,
  };
}

