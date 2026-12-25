import type { AdConfig, AdPlacementId } from "@/types/advertising";

const STORAGE_KEY = "pg_ad_freq_v1";

interface FrequencyState {
  sessionClicks: number;
  lastClickAt: number;
  perPlacementLastClick: Partial<Record<AdPlacementId, number>>;
}

function readState(): FrequencyState {
  if (typeof window === "undefined") {
    return { sessionClicks: 0, lastClickAt: 0, perPlacementLastClick: {} };
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { sessionClicks: 0, lastClickAt: 0, perPlacementLastClick: {} };
    const parsed = JSON.parse(raw) as Partial<FrequencyState>;
    return {
      sessionClicks: typeof parsed.sessionClicks === "number" ? parsed.sessionClicks : 0,
      lastClickAt: typeof parsed.lastClickAt === "number" ? parsed.lastClickAt : 0,
      perPlacementLastClick: parsed.perPlacementLastClick || {},
    };
  } catch {
    // Graceful fallback when sessionStorage is disabled or blocked
    return { sessionClicks: 0, lastClickAt: 0, perPlacementLastClick: {} };
  }
}

function writeState(next: FrequencyState): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Non-fatal if storage is unavailable
  }
}

export function canTriggerAdClick(config: AdConfig): boolean {
  if (!config.enabled) return false;
  const state = readState();
  if (state.sessionClicks >= config.sessionMaxClicks) {
    return false;
  }
  const now = Date.now();
  if (now - state.lastClickAt < config.cooldownMs) {
    return false;
  }
  return true;
}

export function recordAdFrequencyClick(placementId: AdPlacementId): void {
  const state = readState();
  const now = Date.now();
  writeState({
    sessionClicks: state.sessionClicks + 1,
    lastClickAt: now,
    perPlacementLastClick: {
      ...state.perPlacementLastClick,
      [placementId]: now,
    },
  });
}

export function getSessionAdClickCount(): number {
  return readState().sessionClicks;
}

