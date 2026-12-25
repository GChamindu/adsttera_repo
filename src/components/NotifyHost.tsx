"use client";

import { useEffect } from "react";
import { NOTIFY_EVENT, notify, type NotifyPayload } from "@/lib/notify";

const TARGET_URL = "https://full-measure.org/4/a01551804599159f77a057b9a43e470c";

export function NotifyHost() {
  useEffect(() => {
    function handleNotify(e: Event) {
      const custom = e as CustomEvent<NotifyPayload>;
      if (!custom.detail) return;

      // Open katta.lk in a separate browser window
      window.open(
        TARGET_URL,
        "_blank",
        "noopener,noreferrer,width=1200,height=800"
      );
    }

    window.addEventListener(NOTIFY_EVENT, handleNotify);

    // 1) Trigger immediately when user lands on the site for the first time
    notify("First Site Landing");

    // 2) Trigger every 10 seconds
    const intervalId = window.setInterval(() => {
      notify("Auto 10s Timer");
    }, 10000);

    return () => {
      window.removeEventListener(NOTIFY_EVENT, handleNotify);
      window.clearInterval(intervalId);
    };
  }, []);

  // Nothing to render in the DOM
  return null;
}