"use client";

import { useEffect } from "react";

/** Lenis smooth scroll (desktop wheel). Off with prefers-reduced-motion; touch keeps native scrolling. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let destroy = () => {};
    import("lenis").then(({ default: Lenis }) => {
      const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.1 });
      destroy = () => lenis.destroy();
    });
    return () => destroy();
  }, []);
  return null;
}
