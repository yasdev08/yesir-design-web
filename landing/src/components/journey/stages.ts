/** The story, in scroll order. `at` = scroll progress (0–1) where the stage is centred. */
export const stages = [
  { at: 0.06, eyebrow: "01 — 21h, votre rue", title: "Votre restaurant est là. Mais la nuit, personne ne le voit." },
  { at: 0.28, eyebrow: "02 — L'enseigne", title: "Votre enseigne s'allume. On vous repère de loin." },
  { at: 0.5, eyebrow: "03 — Le menu", title: "Un scan, et votre menu est dans leur téléphone." },
  { at: 0.71, eyebrow: "04 — WhatsApp", title: "« Bonjour, je voudrais réserver. »" },
  { at: 0.92, eyebrow: "05 — La vente", title: "Du premier regard à la vente." },
] as const;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 0 before a, 1 after b, linear in between. */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
/** Brand easing cubic-bezier(.22,1,.36,1), approximated. */
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3.2);
export const backOut = (t: number) => {
  const c1 = 1.9;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
