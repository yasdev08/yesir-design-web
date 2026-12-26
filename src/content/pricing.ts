import type { Locale } from "@/i18n/config";

type L = Record<Locale, string>;

export interface Pack {
  id: "essentiel" | "pro" | "premium";
  name: string;
  screens: number;
  recommended?: boolean;
}

/** Pack "Digital Presence" = animated TV menu + mobile QR menu. Only the starting price is public; the rest goes in the quote. */
export const digitalPresence = {
  name: "Digital Presence",
  from: 59000,
  packs: [
    { id: "essentiel", name: "Essentiel", screens: 1 },
    { id: "pro", name: "Pro", screens: 2, recommended: true },
    { id: "premium", name: "Premium", screens: 3 },
  ] satisfies Pack[],
};

/** QR menu on its own. */
export const qrOnly = {
  from: 35000,
};

export const monthlyPlan = {
  price: 3000,
  includes: { fr: "hébergement + mises à jour de prix", en: "hosting + price updates", ar: "الاستضافة + تحديث الأسعار" } satisfies L,
};

export const payment = {
  depositPercent: 50,
  label: {
    fr: "50 % au démarrage, 50 % à la livraison",
    en: "50% to start, 50% on delivery",
    ar: "50 % عند الانطلاق، و50 % عند التسليم",
  } satisfies L,
};

/** "59 000 DA" (fr) · "59,000 DA" (en) · "59 000 دج" (ar) — always Latin digits. */
export function formatDA(amount: number, locale: Locale) {
  const n = amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, locale === "en" ? "," : " ");
  return locale === "ar" ? `${n} دج` : `${n} DA`;
}
