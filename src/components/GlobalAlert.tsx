"use client";

import { useEffect, useState } from "react";
import { Bell, ExternalLink, X } from "lucide-react";
import { useAdvertising } from "@/hooks/useAdvertising";

export interface SiteAlertOptions {
  title: string;
  message: string;
  actionLabel?: string;
  actionHref?: string;
  showSponsorButton?: boolean;
  onConfirm?: () => void;
}

const ALERT_EVENT = "purple-gallery:show-alert";

/**
 * Single reusable function to trigger an alert modal from any page or button click.
 */
export function showSiteAlert(options: SiteAlertOptions): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<SiteAlertOptions>(ALERT_EVENT, { detail: options }));
}

export function GlobalAlertHost({ directLinkUrl }: { directLinkUrl?: string }) {
  const [alert, setAlert] = useState<SiteAlertOptions | null>(null);
  const { openAdInNewWindow } = useAdvertising({
    placementId: "global_alert",
    enabled: Boolean(directLinkUrl),
    directLinkUrl,
  });

  useEffect(() => {
    function handleAlert(e: Event) {
      const custom = e as CustomEvent<SiteAlertOptions>;
      if (custom.detail) {
        setAlert(custom.detail);
      }
    }
    window.addEventListener(ALERT_EVENT, handleAlert);
    return () => window.removeEventListener(ALERT_EVENT, handleAlert);
  }, []);

  useEffect(() => {
    if (!alert) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAlert(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [alert]);

  if (!alert) return null;

  const ctaHref = alert.actionHref || (alert.showSponsorButton ? directLinkUrl : undefined);
  const ctaLabel = alert.actionLabel || "Visit VIP Partner";

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-[#17052c]/80 backdrop-blur-md"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="global-alert-title"
      onClick={() => setAlert(null)}
    >
      <div
        className="w-full max-w-sm rounded-3xl bg-white border border-purple-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="brand-gradient px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-2xl bg-white/15 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#FF1493]" />
            </span>
            <h3 id="global-alert-title" className="font-bold text-base">
              {alert.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAlert(null)}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            aria-label="Close alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-purple-950/85 leading-relaxed">{alert.message}</p>

          <div className="flex flex-col gap-2">
            {ctaHref ? (
              <button
                type="button"
                onClick={() => {
                  openAdInNewWindow(ctaHref);
                  setAlert(null);
                }}
                className="w-full py-2.5 rounded-2xl cta-gradient text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{ctaLabel}</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                alert.onConfirm?.();
                setAlert(null);
              }}
              className="w-full py-2.5 rounded-2xl bg-purple-100 hover:bg-purple-200 text-[#43008A] font-bold text-xs transition-colors"
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

