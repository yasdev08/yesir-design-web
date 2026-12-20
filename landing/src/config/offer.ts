/**
 * EVERYTHING you need to change the offer lives here.
 * Components never hard-code the offer, the price or the WhatsApp number.
 *
 * Unknown facts stay as "[PLACEHOLDER]" on purpose: replace them, never invent them.
 */
export const offer = {
  /** Short name, used in the WhatsApp message and the page title. */
  name: "Site web + menu QR pour restaurants",
  /** Who it is for (hero eyebrow). */
  audience: "Restaurants · Cafés · Fast-food — Oran",
  /**
   * Price in Algerian dinars, as a number (e.g. 35000), or null to show "[PRIX DA]".
   * Rendered as "35 000 DA" with a thin (narrow no-break) space.
   */
  price: null as number | null,
  /** Shown before the price. */
  pricePrefix: "À partir de",
} as const;

export const brand = {
  name: "YESIR DESIGN",
  tagline: "Du premier regard à la vente.",
  city: "Oran",
} as const;

/** WhatsApp number, international format, digits only. */
export const WHATSAPP_NUMBER = "213555343765";

const THIN = "\u202F"; // narrow no-break space (thin, never breaks the line)
const NBSP = "\u00A0";

/** 35000 -> "35 000 DA" (thin space between thousands). */
export function formatDA(amount: number | null): string {
  if (amount == null) return "[PRIX DA]";
  return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, THIN) + NBSP + "DA";
}
