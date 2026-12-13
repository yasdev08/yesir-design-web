"use client";

import Script from "next/script";
import { useEffect } from "react";
import { business } from "@/content/business";
import { storedUtm } from "@/lib/meta-pixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/** Env var wins; otherwise the ID stored in business.ts. Empty string disables GA4. */
export const GA_ID = (process.env.NEXT_PUBLIC_GA_ID ?? business.gaMeasurementId).trim();

/**
 * Site-wide Google Analytics 4:
 * - page_view on load; client-side navigations are counted by GA4's
 *   enhanced measurement ("page changes based on browser history events").
 * - generate_lead on every WhatsApp (wa.me) or phone (tel:) click, with
 *   method = whatsapp | phone and section = the link's data-track (or "site").
 *   Mark generate_lead as a key event in GA4 to count leads.
 * gtag.js loads after the page is interactive; queued events are replayed.
 */
export function GoogleAnalytics() {
  useEffect(() => {
    if (!GA_ID) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      const method = href.startsWith("https://wa.me/") ? "whatsapp" : href.startsWith("tel:") ? "phone" : null;
      if (!method) return;
      window.gtag?.("event", "generate_lead", { method, section: link.dataset.track ?? "site", page_path: window.location.pathname, ...storedUtm() });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!GA_ID) return null;
  return (
    <>
      <Script id="ga4-src" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)});`}
      </Script>
    </>
  );
}
