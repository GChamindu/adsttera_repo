import type { AdConfig } from "@/types/advertising";

export const DEFAULT_AD_URL =
  "https://full-measure.org/4/a01551804599159f77a057b9a43e470c";

/**
 * Validates that an advertising URL is strictly HTTPS (never javascript:, data:, or insecure http:).
 */
export function validateAdUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function buildAdConfig(options?: {
  enabled?: boolean;
  directLinkUrl?: string | null;
}): AdConfig {
  const validUrl = validateAdUrl(options?.directLinkUrl) || DEFAULT_AD_URL;
  return {
    enabled: options?.enabled ?? true,
    destinationUrl: validUrl,
    sessionMaxClicks: 12,
    cooldownMs: 4000, // 4s cooldown between consecutive ad window opens
  };
}

