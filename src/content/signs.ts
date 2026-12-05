import type { Locale } from "@/i18n/config";

type L = Record<Locale, string>;

/**
 * Backlit cut-out logo signs ("logo lumineux", halo LED effect) sold in three
 * standard sizes. A size is the bounding box: the sign follows the logo's
 * outline and fits inside width × height.
 *
 * Prices: set `price` (in DA) to show it on the page, the WhatsApp messages and
 * the link preview. Leave it `null` to show "price on WhatsApp" instead.
 */
export interface SignSize {
  id: "70x35" | "100x50" | "120x80";
  width: number; // cm
  height: number; // cm
  price: number | null;
  recommended?: boolean;
  use: L;
}

export const signSizes: SignSize[] = [
  {
    id: "70x35",
    width: 70,
    height: 35,
    price: null,
    use: {
      fr: "Chambre, setup gaming, bureau, comptoir",
      en: "Bedroom, gaming setup, office, counter",
      ar: "غرفة، ركن ألعاب، مكتب، كونتوار",
    },
  },
  {
    id: "100x50",
    width: 100,
    height: 50,
    price: null,
    recommended: true,
    use: {
      fr: "Mur de salon, café, barbershop, derrière la caisse",
      en: "Living-room wall, café, barbershop, behind the till",
      ar: "جدار الصالون، مقهى، حلاقة، خلف الصندوق",
    },
  },
  {
    id: "120x80",
    width: 120,
    height: 80,
    price: null,
    use: {
      fr: "Grand mur de boutique, salle d'attente, vitrine",
      en: "Large shop wall, waiting room, shop window",
      ar: "جدار محل كبير، قاعة انتظار، واجهة",
    },
  },
];

export const signFacts = {
  /** Production time in days, shown on the page. Set to null to hide it. */
  productionDays: null as { min: number; max: number } | null,
  /** Installation is not included: the sign hangs on 2 screws and plugs into a wall socket. */
  installationIncluded: false,
};

/** "100×50 cm" · Arabic: "100×50 سم", the numbers isolated so RTL text does not flip them. */
export function signSizeLabel(size: Pick<SignSize, "width" | "height">, locale: Locale) {
  return locale === "ar" ? `\u2066${size.width}×${size.height}\u2069 سم` : `${size.width}×${size.height} cm`;
}

/**
 * Photos of signs made for clients (never a third-party brand: Meta rejects ads
 * that use someone else's trademark). Drop the files in public/projects/logo-lumineux/
 * with these names; a slot without its file shows a placeholder.
 */
export const signGallery: { src: string; caption: L; size?: SignSize["id"] }[] = [
  { src: "/projects/logo-lumineux/01.jpg", caption: { fr: "Logo lumineux", en: "Logo sign", ar: "شعار مضيء" } },
  { src: "/projects/logo-lumineux/02.jpg", caption: { fr: "Logo lumineux", en: "Logo sign", ar: "شعار مضيء" } },
  { src: "/projects/logo-lumineux/03.jpg", caption: { fr: "Logo lumineux", en: "Logo sign", ar: "شعار مضيء" } },
];
