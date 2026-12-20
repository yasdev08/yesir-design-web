"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";
import { readUtm } from "@/lib/whatsapp";

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID?.trim();

type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; loaded?: boolean; version?: string; push?: unknown };

/**
 * Meta Pixel without blocking the page: the fbq queue exists right after hydration
 * (so early clicks are not lost), fbevents.js itself loads when the browser is idle.
 * No pixel ID → cookie-free beacons to /api/track instead.
 */
let started = false;

export function MetaPixel() {
  useEffect(() => {
    if (started) return;
    started = true;
    readUtm(); // capture utm_* from the landing URL for the WhatsApp messages
    if (!PIXEL_ID) {
      track("PageView");
      return;
    }
    const w = window as unknown as { fbq?: Fbq; _fbq?: Fbq };
    if (!w.fbq) {
      const n: Fbq = function (...args: unknown[]) {
        if (n.callMethod) n.callMethod(...args);
        else n.queue!.push(args);
      } as Fbq;
      n.queue = [];
      n.loaded = true;
      n.version = "2.0";
      n.push = n;
      w.fbq = n;
      w._fbq = n;
    }
    w.fbq("init", PIXEL_ID);
    w.fbq("track", "PageView");
    const load = () => {
      const s = document.createElement("script");
      s.async = true;
      s.src = "https://connect.facebook.net/en_US/fbevents.js";
      document.head.appendChild(s);
    };
    if ("requestIdleCallback" in window) requestIdleCallback(load, { timeout: 4000 });
    else setTimeout(load, 2500);
  }, []);

  if (!PIXEL_ID) return null;
  return (
    <noscript>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img height="1" width="1" style={{ display: "none" }} alt="" src={`https://www.facebook.com/tr?id=${PIXEL_ID}&ev=PageView&noscript=1`} />
    </noscript>
  );
}
