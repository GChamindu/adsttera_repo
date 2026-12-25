export const NOTIFY_EVENT = "purple-gallery:notify";

export interface NotifyPayload {
  trigger: string;
  timestamp: number;
}

/**
 * Single reusable notify function triggered on site landing,
 * every 5 seconds, and across all navbar/footer/media/close clickable areas.
 */
export function notify(trigger = "Site Interaction"): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<NotifyPayload>(NOTIFY_EVENT, {
      detail: {
        trigger,
        timestamp: Date.now(),
      },
    })
  );
}

