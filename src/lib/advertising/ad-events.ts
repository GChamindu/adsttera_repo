import type { AdEventRecord, AdInteractionType, AdPlacementId } from "@/types/advertising";

const MAX_BUFFER = 50;
const eventBuffer: AdEventRecord[] = [];
const recordedImpressions = new Set<AdPlacementId>();

/**
 * Records legitimate user-facing advertising impressions and clicks in memory.
 * Never fabricates or simulates clicks.
 */
export function trackAdEvent(placementId: AdPlacementId, type: AdInteractionType): void {
  if (type === "impression") {
    if (recordedImpressions.has(placementId)) return;
    recordedImpressions.add(placementId);
  }

  eventBuffer.push({
    placementId,
    type,
    timestamp: Date.now(),
  });

  if (eventBuffer.length > MAX_BUFFER) {
    eventBuffer.shift();
  }
}

export function getAdEventLog(): readonly AdEventRecord[] {
  return eventBuffer;
}

