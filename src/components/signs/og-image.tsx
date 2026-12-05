import { ImageResponse } from "next/og";
import { business } from "@/content/business";
import { formatDA } from "@/content/pricing";
import { signSizes } from "@/content/signs";
import { BRAND_BLUE, MARK, markPoints } from "@/components/visuals/Logo";

export const ogSize = { width: 1200, height: 630 };
export const ogAlt = "Logo lumineux LED en 3 tailles : 70×35, 100×50, 120×80 cm — YESIR DESIGN, Oran";

/** Link preview: the three sizes drawn to the same scale. Latin text only (built-in font). */
export function signsOgImage(locale: string) {
  const en = locale === "en";
  const title = en ? ["Your logo,", "glowing on your wall"] : ["Votre logo,", "lumineux sur votre mur"];
  const cta = en ? "Send your logo on WhatsApp" : "Envoyez votre logo sur WhatsApp";
  const priced = signSizes.filter((s) => s.price !== null);
  const from = priced.length ? `${en ? "From" : "Dès"} ${formatDA(Math.min(...priced.map((s) => s.price!)), en ? "en" : "fr")}` : null;
  const scale = 2.1; // px per cm
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: business.colors.ink, color: "#fff", padding: 64, fontFamily: "sans-serif", position: "relative" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 560 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg width="56" height="59" viewBox={`0 0 ${MARK.width} ${MARK.height}`}>
              <polygon points={markPoints(MARK.blue)} fill={BRAND_BLUE} />
              <polygon points={markPoints(MARK.white)} fill="#ffffff" />
            </svg>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: 7 }}>YESIR</span>
              <span style={{ fontSize: 13, letterSpacing: 12, color: business.colors.lightBlue }}>DESIGN</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2 }}>{title[0]}</span>
            <span style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.05, letterSpacing: -2, color: "#ff6fb5" }}>{title[1]}</span>
            <span style={{ marginTop: 16, fontSize: 30, color: "#c8ccd6" }}>LED · 70×35 · 100×50 · 120×80 cm</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <span style={{ display: "flex", background: business.colors.blue, borderRadius: 14, padding: "14px 24px", fontSize: 26, fontWeight: 700 }}>{cta}</span>
            {from ? <span style={{ fontSize: 26, color: business.colors.lightBlue, fontWeight: 600 }}>{from}</span> : null}
          </div>
        </div>
        <div style={{ display: "flex", flex: 1, flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22 }}>
          {[...signSizes].reverse().map((s) => (
            <div key={s.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  display: "flex",
                  width: s.width * scale,
                  height: s.height * scale,
                  borderRadius: 10,
                  border: "4px solid #0b0b0d",
                  background: "linear-gradient(90deg, #ffffff 60%, #d43bd8 60%)",
                  boxShadow: "0 0 40px 8px rgba(255,79,163,0.55)",
                }}
              />
              <span style={{ fontSize: 22, color: "#c8ccd6" }}>{s.width} × {s.height} cm</span>
            </div>
          ))}
        </div>
      </div>
    ),
    ogSize,
  );
}
