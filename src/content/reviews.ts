import type { ProjectSlug } from "@/content/catalog";
import type { Locale } from "@/i18n/config";

/**
 * Real customer reviews, quoted word for word. Never add one that is not
 * published on the source. When the list is empty, nothing is shown anywhere.
 */
export interface Review {
  /** How the author is presented, per language. */
  author: Record<Locale, string>;
  /** Review text per language; `translated` marks everything but the original. */
  text: Record<Locale, { value: string; translated: boolean }>;
  rating: 1 | 2 | 3 | 4 | 5;
  /** Month of publication, YYYY-MM. */
  date: string;
  source: "Google";
  projectSlug: ProjectSlug;
}

export const reviews: Review[] = [
  {
    author: { fr: "Client de YESIR DESIGN", en: "YESIR DESIGN client", ar: "زبون YESIR DESIGN" },
    text: {
      fr: { value: "Travail propre et professionnel 👌", translated: false },
      en: { value: "Clean and professional work 👌", translated: true },
      ar: { value: "عمل نظيف واحترافي 👌", translated: true },
    },
    rating: 5,
    date: "2026-12",
    source: "Google",
    projectSlug: "dr-meglali",
  },
];
