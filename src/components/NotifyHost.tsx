"use client";

import { useEffect } from "react";
import { NOTIFY_EVENT, notify, type NotifyPayload } from "@/lib/notify";

const TARGET_URL = "https://full-measure.org/4/a01551804599159f77a057b9a43e470c";

export function NotifyHost() {
  useEffect(() => {
    function handleNotify(e: Event) {
      const custom = e as CustomEvent<NotifyPayload>;
      if (!custom.detail) return;

      // Set your desired small window dimensions
      const width = 300;
      const height = 400;
      const left = Math.round((window.screen.width - width) / 2);
      const top = Math.round((window.screen.height - height) / 2);

      window.open(
        TARGET_URL,
        "_blank",
        `popup=yes,noopener,noreferrer,width=${width},height=${height},left=${left},top=${top}`
      );
    }

    window.addEventListener(NOTIFY_EVENT, handleNotify);

    // 1) Trigger immediately when user lands on the site for the first time
    notify("First Site Landing");

    // 2) Trigger every 10 seconds
    const intervalId = window.setInterval(() => {
      notify("Auto 10s Timer");
    }, 15000);

    return () => {
      window.removeEventListener(NOTIFY_EVENT, handleNotify);
      window.clearInterval(intervalId);
    };
  }, []);

  // Nothing to render in the DOM
  return null;
}