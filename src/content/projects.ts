import type { Locale } from "@/i18n/config";

type L = Record<Locale, string>;

/**
 * Restaurant projects shown on /restaurants (published with the clients' permission).
 * Media paths are relative to /public. Missing files are detected at build time and
 * replaced by a neutral "image à ajouter" placeholder, so the build never breaks.
 */
export interface RestaurantProject {
  slug: "maison-crousty" | "wonder-food" | "meat-love" | "bendenia-food";
  name: string;
  kind: L;
  line: L;
  /** Muted looping reel (H.264 MP4, ≤ 3 MB). */
  video?: string;
  poster: string;
  cover: string;
  /** Extra captures shown under the cover, with their aspect ratio. */
  gallery?: { aspect: "16/9" | "9/16"; images: string[] };
  /** Photo of the client's premises. The caption must say what YESIR made there. */
  place?: { src: string; alt: L; caption: L };
  /** Measured result, published with the client's agreement. Always give its source and date. */
  result?: { value: string; label: L; source: L };
  live?: string;
}

export const restaurantProjects: RestaurantProject[] = [
  {
    slug: "maison-crousty",
    name: "Maison Crousty",
    kind: { fr: "Fast-food · 3 écrans TV animés en 4K", en: "Fast food · 3 animated 4K TV screens", ar: "أكل سريع · 3 شاشات عرض متحرّكة بدقّة 4K" },
    line: { fr: "Vos plats bougent, votre carte se lit de loin.", en: "Your dishes move, your menu reads from across the room.", ar: "أطباقك تتحرّك، وقائمتك تُقرأ من بعيد." },
    video: "/projects/maison-crousty/reel.mp4",
    poster: "/projects/maison-crousty/poster.jpg",
    cover: "/projects/maison-crousty/cover.jpg",
    gallery: { aspect: "16/9", images: ["/projects/maison-crousty/screen-2.jpg", "/projects/maison-crousty/screen-3.jpg"] },
  },
  {
    slug: "wonder-food",
    name: "Wonder Food's Maraval",
    kind: { fr: "Oran · menu QR", en: "Oran · QR menu", ar: "وهران · قائمة QR" },
    line: {
      fr: "Votre menu sur le téléphone de vos clients, en un scan.",
      en: "Your menu on your customers' phones, in one scan.",
      ar: "قائمتك على هاتف زبائنك، بمسحة واحدة.",
    },
    video: "/projects/wonder-food/reel.mp4",
    poster: "/projects/wonder-food/poster-v2.jpg",
    cover: "/projects/wonder-food/cover-v2.jpg",
    place: {
      src: "/projects/wonder-food/facade.jpg",
      alt: {
        fr: "Façade de Wonder Food's Maraval, à Oran",
        en: "Shop front of Wonder Food's Maraval, in Oran",
        ar: "واجهة Wonder Food's Maraval في وهران",
      },
      caption: {
        fr: "Le restaurant, à Maraval. Notre travail : le menu QR.",
        en: "The restaurant, in Maraval. Our work: the QR menu.",
        ar: "المطعم في مرافال. عملنا: قائمة QR.",
      },
    },
    result: {
      value: "250",
      label: { fr: "clics depuis Google en 28 jours", en: "clicks from Google in 28 days", ar: "نقرة من Google خلال 28 يومًا" },
      source: { fr: "Source : Google Search Console, 26 décembre 2026", en: "Source: Google Search Console, 26 December 2026", ar: "المصدر: Google Search Console، 26 ديسمبر 2026" },
    },
    live: "https://wonderfood-menu.vercel.app",
  },
  {
    slug: "meat-love",
    name: "Meat Love",
    kind: { fr: "Menu mobile", en: "Mobile menu", ar: "قائمة على الهاتف" },
    line: {
      fr: "Menu mobile avec photos, prix, français et arabe, bouton d'appel.",
      en: "Mobile menu with photos, prices, French and Arabic, and a call button.",
      ar: "قائمة على الهاتف بالصور والأسعار، بالفرنسية والعربية، مع زرّ اتصال.",
    },
    cover: "/projects/meat-love/cover-v2.jpg",
    poster: "/projects/meat-love/cover-v2.jpg",
    live: "https://meatlove.vercel.app",
  },
  {
    slug: "bendenia-food",
    name: "Bendenia Food",
    kind: { fr: "Commande WhatsApp + plaque QR", en: "WhatsApp ordering + QR plate", ar: "طلب عبر واتساب + لوحة QR" },
    line: {
      fr: "Page de commande WhatsApp + plaque QR en plexi.",
      en: "WhatsApp ordering page + acrylic QR plate.",
      ar: "صفحة طلب عبر واتساب + لوحة QR من البليكسي.",
    },
    cover: "/projects/bendenia-food/cover-v2.jpg",
    poster: "/projects/bendenia-food/cover-v2.jpg",
    live: "https://bendenia-food.vercel.app",
  },
];
