import { ImageResponse } from "next/og";
import { locales } from "@/i18n/config";
import { OgLockup } from "@/components/visuals/OgLockup";

export const alt = "YESIR DESIGN — Agence créative et digitale en Algérie";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

// Latin-only text so the image renders identically for every locale.
const taglines: Record<string, string> = {
  fr: "Du pixel à la façade.",
  en: "From pixel to facade.",
  ar: "Web · Ads · Automation · Signage",
};

export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#0b0b0d", color: "#ffffff", padding: 72, position: "relative", fontFamily: "sans-serif" }}>
        {/* Brand hero ground: one soft blue glow from the top + 4.5% white hairline grid */}
        <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, display: "flex", backgroundImage: "radial-gradient(ellipse 60% 70% at 50% 0%, rgba(42,77,255,0.45), rgba(11,11,13,0) 70%)" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 1200, height: 630, display: "flex", backgroundImage: "linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)", backgroundSize: "100px 79px" }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%" }}>
          <OgLockup width={300} />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 92, fontWeight: 600, letterSpacing: -3, lineHeight: 1 }}>{taglines[locale] ?? taglines.fr}</span>
            <span style={{ marginTop: 28, fontSize: 26, color: "#a5a5ad", letterSpacing: 3 }}>SITES WEB · IDENTITÉ VISUELLE · SIGNALÉTIQUE · DIGITAL</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
