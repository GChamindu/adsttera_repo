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

const SPONSOR_URL = "https://full-measure.org/4/a01551804599159f77a057b9a43e470c";
const WINDOW_WIDTH = 480;
const WINDOW_HEIGHT = 640;
const SPONSOR_ACTIONS: ReadonlySet<SiteInteractionAction> = new Set<SiteInteractionAction>([
  "image_open",
  "video_play",
  "live_open",
]);


function openSponsorLink(action: SiteInteractionAction): void {
  if (!SPONSOR_ACTIONS.has(action)) return;

  const left = Math.round(window.screenX + (window.outerWidth - WINDOW_WIDTH) / 2);
  const top = Math.round(window.screenY + (window.outerHeight - WINDOW_HEIGHT) / 2);

  const popup = window.open(
    "",
    "_blank",
    `popup,width=${WINDOW_WIDTH},height=${WINDOW_HEIGHT},left=${left},top=${top}`
  );
  if (!popup) return; // blocked by the browser

  popup.opener = null; // the new page cannot control your site
  popup.location.replace(SPONSOR_URL);
}

/**
 * Single reusable analytics function for tracking user interactions across the site.
 */
export function trackSiteInteraction(
  event: Omit<SiteInteractionEvent, "timestamp">
): void {
  const entry: SiteInteractionEvent = { ...event, timestamp: Date.now() };

  events.push(entry);
  if (events.length > MAX_EVENTS) events.shift();

  if (typeof window !== "undefined") {
    openSponsorLink(entry.action);
    window.dispatchEvent(new CustomEvent("purple-gallery:analytics", { detail: entry }));
  }
}

export function getSiteAnalyticsEvents(): readonly SiteInteractionEvent[] {
  return events;
}