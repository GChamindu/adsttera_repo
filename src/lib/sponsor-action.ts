/**
 * Reusable onClick handler for explicit Sponsored / VIP Partner buttons.
 * Opens the partner URL in a separate browser window (with window features)
 * on a direct user click while keeping the current site window open.
 */
export function openSponsorLink(url: string): void {
  if (typeof window === "undefined" || !url) return;
  const width = Math.min(1024, Math.max(360, window.screen.availWidth - 120));
  const height = Math.min(720, Math.max(480, window.screen.availHeight - 140));
  const left = Math.max(0, Math.round((window.screen.availWidth - width) / 2));
  const top = Math.max(0, Math.round((window.screen.availHeight - height) / 2));

  const features = `noopener,noreferrer,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`;
  const opened = window.open(url, "vip_partner_window", features);
  if (opened) {
    try {
      opened.blur();
      window.focus();
    } catch {
      // Browsers may restrict programmatic focus switching
    }
  }
}
