import { business } from "@/content/business";
import { digitalPresence, formatDA, qrOnly } from "@/content/pricing";
import type { RestaurantsCopy } from "@/content/restaurants-copy";
import { localeMeta, localePath, type Locale } from "@/i18n/config";
import { absoluteUrl } from "./seo";

/** LocalBusiness + FAQPage + BreadcrumbList for /restaurants. */
export function restaurantsSchema(locale: Locale, copy: RestaurantsCopy, homeLabel: string) {
  const url = absoluteUrl(localePath(locale, "/restaurants"));
  /** Starting prices only: the exact price is in the quote. */
  const offer = (name: string, minPrice: number) => ({
    "@type": "Offer",
    name,
    priceSpecification: { "@type": "PriceSpecification", minPrice, priceCurrency: "DZD" },
    url,
  });
  return [
    {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${absoluteUrl("/")}#localbusiness`,
      name: business.name,
      slogan: business.tagline[locale],
      description: copy.metaDescription,
      url,
      // The restaurants preview image gets a hashed address, so use the stable business one.
      image: absoluteUrl(`${localePath(locale, "/")}/opengraph-image`),
      logo: absoluteUrl("/icon.svg"),
      telephone: business.phone.e164,
      sameAs: Object.values(business.social),
      address: {
        "@type": "PostalAddress",
        streetAddress: `${business.address.street}, ${business.address.district}`,
        addressLocality: business.address.city,
        addressCountry: business.address.country,
      },
      openingHours: business.hours.schema,
      areaServed: business.serviceArea.schema.map((name, i) => ({ "@type": i === 0 ? "City" : "Country", name })),
      priceRange: `≥ ${formatDA(qrOnly.from, "fr")}`,
      inLanguage: localeMeta[locale].htmlLang,
      makesOffer: [
        offer(digitalPresence.name, digitalPresence.from),
        offer("Menu QR", qrOnly.from),
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: copy.faq.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: i.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: homeLabel, item: absoluteUrl(localePath(locale, "/")) },
        { "@type": "ListItem", position: 2, name: copy.hero.eyebrow.split("·")[0].trim(), item: url },
      ],
    },
  ];
}
