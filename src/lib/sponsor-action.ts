/**
 * Reusable onClick handler for explicit Sponsored / VIP Partner buttons.
 * Opens the partner URL in a separate window/tab on a direct user click
 * while keeping the current page open.
 */
export function openSponsorLink(url: string): void {
  if (typeof window === "undefined" || !url) return;
  const opened = window.open(url, "_blank", "noopener,noreferrer");
  if (opened) {
    try {
      opened.blur();
      window.focus();
    } catch {
      // Modern browsers may restrict focus changes across tabs
    }
  }
}

