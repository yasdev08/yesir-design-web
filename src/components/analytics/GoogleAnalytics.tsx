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
/** Google Tag Manager container (GTM-XXXXXXX). Empty string disables GTM. */
export const GTM_ID = (process.env.NEXT_PUBLIC_GTM_ID ?? business.gtmContainerId).trim();

/**
 * Site-wide Google Analytics 4:
 * - page_view on load; client-side navigations are counted by GA4's
 *   enhanced measurement ("page changes based on browser history events").
 * - generate_lead on every WhatsApp (wa.me) or phone (tel:) click, with
 *   method = whatsapp | phone and section = the link's data-track (or "site").
 *   Mark generate_lead as a key event in GA4 to count leads.
 * gtag.js loads after the page is interactive; queued events are replayed.
 *
 * Google Tag Manager (when GTM_ID is set) loads the container and receives
 * the same lead as a dataLayer event: {event: "generate_lead", method, section, ...}.
 * In GTM, use a "Custom Event" trigger named generate_lead. If GA4 is set up
 * inside GTM, leave GA_ID empty so page views are not counted twice.
 */
export function GoogleAnalytics() {
  useEffect(() => {
    if (!GA_ID && !GTM_ID) return;
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (!link) return;
      const href = link.getAttribute("href") ?? "";
      const method = href.startsWith("https://wa.me/") ? "whatsapp" : href.startsWith("tel:") ? "phone" : null;
      if (!method) return;
      const params = { method, section: link.dataset.track ?? "site", page_path: window.location.pathname, ...storedUtm() };
      if (GA_ID) window.gtag?.("event", "generate_lead", params);
      if (GTM_ID) (window.dataLayer = window.dataLayer || []).push({ event: "generate_lead", ...params });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!GA_ID && !GTM_ID) return null;
  return (
    <>
      {GTM_ID ? (
        <Script id="gtm-init" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer',${JSON.stringify(GTM_ID)});`}
        </Script>
      ) : null}
      {GA_ID ? <GaTags /> : null}
    </>
  );
}

function GaTags() {
  return (
    <>
      <Script id="ga4-src" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)});`}
      </Script>
    </>
  );
}
