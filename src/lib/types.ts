export type MediaType = "gallery" | "video" | "preview";

export interface MediaItem {
  id: string;
  type: MediaType;
  title: string;
  caption?: string;
  category: string;
  url: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  duration?: string;
  tags?: string[];
  source: "local" | "external";
  enabled: boolean;
  views: number;
  createdAt: string;
}

export interface SiteSettings {
  siteName: string;
  logoText: string;
  initialGalleryLimit: number;
  galleryBatchSize: number;
  initialVideoLimit: number;
  videoBatchSize: number;
  milestones: number[];
  adsterra: {
    enabled: boolean;
    topBannerHtml: string;
    inlineBannerHtml: string;
    nativeBannerHtml: string;
    socialBarScriptUrl: string;
    directLinkUrl: string;
  };
}

export interface ReferralStats {
  code: string;
  visits: number;
  unlockedGalleryCount: number;
  unlockedVideoCount: number;
  nextMilestone: number | null;
  progressToNext: number;
}

