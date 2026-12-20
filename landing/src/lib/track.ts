/**
 * Tracking facade. Meta Pixel when NEXT_PUBLIC_META_PIXEL_ID is set,
 * otherwise a cookie-free beacon to /api/track (wired in the next step).
 */
type FbqFn = (cmd: "track" | "trackCustom" | "init", event: string, params?: Record<string, unknown>) => void;

declare global {
  interface Window {
    fbq?: FbqFn;
  }
}

export function track(event: "PageView" | "ViewContent" | "Contact", params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (window.fbq) {
    window.fbq("track", event, params);
    return;
  }
  try {
    const body = JSON.stringify({ event, params, path: window.location.pathname, t: Date.now() });
    navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }));
  } catch {
    /* tracking must never break a click */
  }
}
