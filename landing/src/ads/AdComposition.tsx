"use client";

import { advance } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { fonts } from "@/components/journey/fonts";
import JourneyScene, { type CameraKey, type RenderMode } from "@/components/journey/JourneyScene";
import { formatDA, offer } from "@/config/offer";
import { EndCard } from "./EndCard";
import { ease, H, SAFE_TOP, seg, track, W } from "./timeline";

export type AdId = "a" | "b" | "c";

export const ADS: Record<AdId, { duration: number; scene: boolean }> = {
  a: { duration: 14, scene: true },
  b: { duration: 13, scene: true },
  c: { duration: 13, scene: false },
};
const END = 2; // last 2 s = end card

/* ---------- Ad A: facade → sign → WhatsApp ---------- */
const progressA = (t: number) =>
  track(t, [
    [0, 0.02], [2.4, 0.15], [4.6, 0.34], [7.0, 0.56], [9.4, 0.74], [12, 0.96],
  ]);

/* ---------- Ad B: QR → phone menu (custom camera path) ---------- */
const KEYS_B: CameraKey[] = [
  [0.36, [-1.8, 1.75, 2.5], [-1.9, 1.75, 0]],
  [0.42, [-1.4, 2.2, 4.6], [-1.3, 2.1, 0.5]],
  [0.5, [-0.1, 2.7, 8.6], [0.1, 2.55, 2.4]],
  [0.62, [0.3, 2.6, 7.9], [0.3, 2.45, 2.6]],
];
const progressB = (t: number) => track(t, [[0, 0.36], [2.2, 0.365], [4.2, 0.44], [8.4, 0.58], [11, 0.615]]);

function Line({ children, t, at, className = "", style }: { children: React.ReactNode; t: number; at: number; className?: string; style?: React.CSSProperties }) {
  const k = ease(seg(t, at, at + 0.55));
  return (
    <span className="block overflow-hidden pb-[0.08em]">
      <span className={`block ${className}`} style={{ transform: `translateY(${(1 - k) * 110}%)`, ...style }}>
        {children}
      </span>
    </span>
  );
}

function SceneAdOverlay({ ad, t }: { ad: "a" | "b"; t: number }) {
  const headline =
    ad === "a" ? (
      <>
        <Line t={t} at={0.3}>Votre enseigne</Line>
        <Line t={t} at={0.55}>s&apos;allume,</Line>
        <Line t={t} at={4.3} className="text-blue-on-dark">vos clients</Line>
        <Line t={t} at={4.55} className="text-blue-on-dark">arrivent.</Line>
      </>
    ) : (
      <>
        <Line t={t} at={0.3}>Votre menu</Line>
        <Line t={t} at={0.55}>dans leur téléphone</Line>
        <Line t={t} at={4.4}>
          en <span className="rounded-[0.16em] bg-blue px-[0.14em]">1 scan.</span>
        </Line>
      </>
    );
  const chip = ad === "a" ? ["21h", "L'enseigne s'allume", "Le menu", "« Je voudrais réserver »", "Vendu."] : ["Un QR sur la table", "Un scan", "Votre menu, vos photos"];
  const chipTimes = ad === "a" ? [0.4, 2.8, 5.2, 7.6, 10] : [0.4, 3.2, 6.2];
  let idx = 0;
  chipTimes.forEach((ct, i) => t >= ct && (idx = i));
  return (
    <>
      {/* legibility gradient behind the headline */}
      <div className="absolute inset-x-0 top-0 h-[900px] bg-gradient-to-b from-ink via-ink/75 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[700px] bg-gradient-to-t from-ink via-ink/60 to-transparent" />
      <div className="absolute px-[72px]" style={{ top: SAFE_TOP + 10, left: 0, right: 0 }}>
        <p className="eyebrow text-blue-on-dark" style={{ fontSize: 30, opacity: ease(seg(t, 0, 0.4)) }}>
          YESIR DESIGN · Oran
        </p>
        <h1 className="mt-6 font-display font-extrabold leading-[0.98] tracking-[-0.03em] text-paper" style={{ fontSize: 112 }}>
          {headline}
        </h1>
      </div>
      <div className="absolute left-[72px]" style={{ top: 1370 }}>
        <div className="eyebrow rounded-full bg-paper px-8 py-5 text-ink" style={{ fontSize: 30 }} key={idx}>
          {String(idx + 1).padStart(2, "0")} — {chip[idx]}
        </div>
      </div>
    </>
  );
}

/* ---------- Ad C: kinetic typography only ---------- */
type Row = { text: string; outline?: boolean; blue?: boolean };
const slidesC: { from: number; to: number; eyebrow: string; rows: Row[] }[] = [
  { from: 0, to: 2.7, eyebrow: "01 — Aujourd'hui", rows: [{ text: "Invisible" }, { text: "sur", outline: true }, { text: "Google ?" }] },
  { from: 2.7, to: 5.4, eyebrow: "02 — Le menu", rows: [{ text: "Votre" }, { text: "menu", outline: true }, { text: "en 1 scan" }] },
  {
    from: 5.4,
    to: 8.1,
    eyebrow: "03 — WhatsApp",
    rows: [{ text: "Ils" }, { text: "réservent", outline: true }, { text: "sur" }, { text: "WhatsApp", blue: true }],
  },
  {
    from: 8.1,
    to: 11,
    eyebrow: `04 — ${offer.pricePrefix}`,
    rows: [{ text: formatDA(offer.price) }, { text: "Site +", outline: true }, { text: "menu QR" }],
  },
];

function KineticC({ t }: { t: number }) {
  const s = slidesC.find((x) => t >= x.from && t < x.to) ?? slidesC[slidesC.length - 1];
  const local = t - s.from;
  const len = s.to - s.from;
  const maxChars = Math.max(...s.rows.map((r) => r.text.length));
  const fontSize = Math.min(250, Math.floor(936 / (maxChars * 0.64)));
  const wipe = ease(seg(local, len - 0.25, len)); // blue bar wipe to the next slide
  return (
    <div className="absolute inset-0 overflow-hidden bg-ink">
      <p className="eyebrow absolute left-[72px] text-blue-on-dark" style={{ top: 520, fontSize: 32, opacity: ease(seg(local, 0, 0.4)) }}>
        {s.eyebrow}
      </p>
      <div className="absolute inset-x-0 px-[72px] font-display font-extrabold uppercase leading-[0.9] tracking-[-0.035em]" style={{ top: 600, fontSize }}>
        {s.rows.map((r, i) => {
          const enter = ease(seg(local, i * 0.12, i * 0.12 + 0.55));
          const dir = i % 2 ? 1 : -1; // rows slide in opposite directions
          const x = dir * ((1 - enter) * 1100 + (local / len) * 70);
          return (
            <div
              key={r.text + i}
              className={`whitespace-nowrap ${r.outline ? "text-outline-white" : r.blue ? "text-blue" : "text-paper"}`}
              style={{ transform: `translateX(${x}px)`, WebkitTextStrokeWidth: r.outline ? 4 : undefined }}
            >
              {r.text}
            </div>
          );
        })}
      </div>
      <div className="absolute inset-y-0 left-0 bg-blue" style={{ width: `${wipe * 100}%`, opacity: wipe > 0 && wipe < 1 ? 1 : 0 }} />
      <p className="eyebrow absolute left-[72px] text-paper/70" style={{ top: 1420, fontSize: 30 }}>
        YESIR DESIGN · Oran
      </p>
    </div>
  );
}

declare global {
  interface Window {
    __adReady?: boolean;
    __setFrame?: (t: number) => Promise<void>;
  }
}

export function AdComposition({ ad }: { ad: AdId }) {
  const { duration, scene } = ADS[ad];
  const [t, setT] = useState(0);
  const timeRef = useRef(0);
  const progressRef = useRef(ad === "b" ? 0.36 : 0);
  const [render] = useState<RenderMode>(() => ({ timeRef, keys: ad === "b" ? KEYS_B : undefined, lift: ad === "a" ? 1.5 : 0 }));
  const [fontsOk, setFontsOk] = useState(false);
  const [sceneReady, setSceneReady] = useState(!scene);

  useEffect(() => {
    const f = fonts();
    Promise.allSettled([
      document.fonts.load(`800 100px ${f.display}`),
      document.fonts.load(`600 30px ${f.sans}`),
      document.fonts.load(`500 20px ${f.mono}`),
    ]).then(() => setFontsOk(true));
  }, []);

  useEffect(() => {
    if (!fontsOk || !sceneReady) return;
    window.__setFrame = (time: number) =>
      new Promise<void>((resolve) => {
        timeRef.current = time;
        progressRef.current = ad === "a" ? progressA(time) : ad === "b" ? progressB(time) : 0;
        setT(time);
        requestAnimationFrame(() => {
          if (scene) advance(performance.now());
          requestAnimationFrame(() => resolve());
        });
      });
    window.__adReady = true;
  }, [fontsOk, sceneReady, ad, scene]);

  const endLocal = t - (duration - END);
  return (
    <div className="relative overflow-hidden bg-ink" style={{ width: W, height: H }}>
      {scene && fontsOk && (
        <div className="absolute inset-0">
          <JourneyScene progressRef={progressRef} active={false} render={render} onReady={() => setSceneReady(true)} />
        </div>
      )}
      {scene && (ad === "a" || ad === "b") && <SceneAdOverlay ad={ad} t={t} />}
      {!scene && <KineticC t={t} />}
      {endLocal >= 0 && <EndCard local={endLocal} />}
    </div>
  );
}
