export type AdPlacementId =
  | "gallery_hero"
  | "videos_hero"
  | "live_hero"
  | "live_modal"
  | "video_calls_busy"
  | "unlock_modal"
  | "global_alert";

export type AdInteractionType = "impression" | "click" | "blocked" | "skipped_frequency";

export interface AdConfig {
  enabled: boolean;
  destinationUrl: string;
  sessionMaxClicks: number;
  cooldownMs: number;
}

export interface AdEventRecord {
  placementId: AdPlacementId;
  type: AdInteractionType;
  timestamp: number;
}

