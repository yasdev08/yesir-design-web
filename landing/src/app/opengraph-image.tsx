import { ImageResponse } from "next/og";
import { brand, formatDA, offer } from "@/config/offer";

export const alt = `${brand.name} — ${offer.name} à ${brand.city}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#2a4dff", color: "#fff", padding: 72, position: "relative" }}>
        <svg width="1200" height="630" viewBox="0 0 1200 630" style={{ position: "absolute", left: 0, top: 0 }}>
          <path d="M-80 520 C 220 640, 420 300, 640 380 S 980 600, 1280 260" stroke="#0b0b0d" strokeWidth="110" fill="none" strokeLinecap="round" />
        </svg>
        <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, textTransform: "uppercase" }}>{`${brand.name} · ${brand.city}`}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1, letterSpacing: -2, maxWidth: 900 }}>Vos clients vous trouvent. Puis ils réservent.</div>
          <div style={{ display: "flex", marginTop: 28, fontSize: 32 }}>{`${offer.name} · ${offer.pricePrefix.toLowerCase()} ${formatDA(offer.price)}`}</div>
        </div>
      </div>
    ),
    size,
  );
}
