"use client";

import type { ReactNode } from "react";
import { track } from "@/lib/track";
import { readUtm, waHref, type CtaSection } from "@/lib/whatsapp";

export function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.2-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.13-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.13-.56-1.35-.77-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

type Variant = "ink" | "blue" | "white";

const variants: Record<Variant, string> = {
  ink: "bg-ink text-paper hover:bg-black",
  blue: "bg-blue text-paper hover:bg-blue-deep",
  white: "bg-paper text-ink hover:bg-white/90",
};

/**
 * Every CTA on the page. The server-rendered href already works without JS;
 * on click we add the UTM values and fire the "Contact" event.
 */
export function WaButton({
  section,
  children = "Écrivez-nous sur WhatsApp",
  variant = "ink",
  className = "",
}: {
  section: CtaSection;
  children?: ReactNode;
  variant?: Variant;
  className?: string;
}) {
  return (
    <a
      href={waHref(section)}
      target="_blank"
      rel="noopener"
      onClick={(e) => {
        e.currentTarget.href = waHref(section, readUtm());
        track("Contact", { content_name: section });
      }}
      className={`inline-flex min-h-14 items-center justify-center gap-3 rounded-full px-7 text-base font-semibold transition-[transform,background-color] duration-300 ease-brand active:scale-[0.97] ${variants[variant]} ${className}`}
    >
      <WhatsAppIcon />
      <span>{children}</span>
    </a>
  );
}
