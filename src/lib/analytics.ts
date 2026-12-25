export type SiteInteractionAction =
  | "image_open"
  | "image_close"
  | "gallery_shuffle"
  | "video_play"
  | "video_theater"
  | "video_close"
  | "videos_shuffle"
  | "live_open"
  | "live_shuffle"
  | "call_start"
  | "call_end"
  | "category_select"
  | "load_more"
  | "media_step"
  | "nav_click"
  | "unlock_modal_open"
  | "unlock_modal_close"
  | "share_copy"
  | "share_whatsapp"
  | "share_telegram"
  | "share_more_apps"
  | "ad_click";

export interface SiteInteractionEvent {
  action: SiteInteractionAction;
  section: "gallery" | "videos" | "live" | "video_calls" | "unlock_modal" | "navbar" | "ads";
  itemId?: string;
  label?: string;
  timestamp: number;
}

const MAX_EVENTS = 100;
const events: SiteInteractionEvent[] = [];

/**
 * Single reusable analytics function for tracking user interactions across the site.
 */
export function trackSiteInteraction(
  event: Omit<SiteInteractionEvent, "timestamp">
): void {
  const entry: SiteInteractionEvent = {
    ...event,
    timestamp: Date.now(),
  };

  events.push(entry);
  if (events.length > MAX_EVENTS) {
    events.shift();
  }

  if (typeof window !== "undefined") {
    console.log("[SiteAnalytics]", entry);
    try {
      window.dispatchEvent(new CustomEvent("purple-gallery:analytics", { detail: entry }));
    } catch {
      // ignore CustomEvent errors
    }
  }
}

export function getSiteAnalyticsEvents(): readonly SiteInteractionEvent[] {
  return events;
}

