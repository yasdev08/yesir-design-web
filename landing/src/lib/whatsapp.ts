import { WHATSAPP_NUMBER, offer } from "@/config/offer";

/** Sections that carry a WhatsApp CTA. The tag is added to the message, e.g. "[hero]". */
export type CtaSection =
  | "hero"
  | "probleme"
  | "parcours"
  | "offre"
  | "preuves"
  | "processus"
  | "faq"
  | "final"
  | "sticky";

export interface Utm {
  source?: string;
  campaign?: string;
}

const UTM_KEY = "yd_utm";

/** The prefilled French message. */
export function waMessage(section: CtaSection, utm?: Utm): string {
  let text = `Bonjour YESIR DESIGN, je viens de votre page et je voudrais en savoir plus sur l'offre « ${offer.name} ». [${section}]`;
  const parts: string[] = [];
  if (utm?.source) parts.push(`source: ${utm.source}`);
  if (utm?.campaign) parts.push(`campagne: ${utm.campaign}`);
  if (parts.length) text += ` (${parts.join(" / ")})`;
  return text;
}

export function waHref(section: CtaSection, utm?: Utm): string {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage(section, utm))}`;
}

/** Reads utm_source / utm_campaign from the URL once, keeps them for the session (no cookie). */
export function readUtm(): Utm {
  if (typeof window === "undefined") return {};
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl: Utm = {
      source: params.get("utm_source")?.slice(0, 60) || undefined,
      campaign: params.get("utm_campaign")?.slice(0, 60) || undefined,
    };
    if (fromUrl.source || fromUrl.campaign) {
      sessionStorage.setItem(UTM_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }
    const stored = sessionStorage.getItem(UTM_KEY);
    return stored ? (JSON.parse(stored) as Utm) : {};
  } catch {
    return {};
  }
}
