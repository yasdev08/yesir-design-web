"use client";

import { useEffect, useState } from "react";
import { WaButton } from "./WaButton";

/** Mobile only: WhatsApp CTA pinned to the bottom once the hero CTA has scrolled away. */
export function StickyWhatsApp() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("hero-cta");
    if (!hero) return;
    const obs = new IntersectionObserver(([e]) => setShow(!e.isIntersecting));
    obs.observe(hero);
    return () => obs.disconnect();
  }, []);
  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-50 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 transition-transform duration-500 ease-brand sm:hidden ${
        show ? "translate-y-0" : "translate-y-[130%]"
      }`}
    >
      <WaButton section="sticky" variant="blue" className="w-full shadow-[0_10px_30px_rgba(42,77,255,0.45)]">
        Écrivez-nous sur WhatsApp
      </WaButton>
    </div>
  );
}
