import type { Metadata } from "next";
import { business } from "@/content/business";
import { signsCopy } from "@/content/signs-copy";
import { getLocale } from "@/i18n/server";
import { routes } from "@/lib/routes";
import { buildMetadata } from "@/lib/seo";
import { Tracking } from "@/components/restaurants/Tracking";
import {
  SignsCards,
  SignsFaq,
  SignsFinal,
  SignsFloating,
  SignsGallery,
  SignsHero,
  SignsSizes,
  SignsSteps,
} from "@/components/signs/Sections";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const copy = signsCopy(locale);
  return buildMetadata({ locale, path: routes.signs, title: copy.metaTitle, description: copy.metaDescription, absoluteTitle: true });
}

/**
 * Meta ads landing page for backlit logo signs. Each ad can open it on its own
 * size: /fr/logo-lumineux?taille=70x35 | 100x50 | 120x80 (and &lieu=boutique).
 */
export default async function LogoSignPage() {
  const locale = await getLocale();
  const copy = signsCopy(locale);
  return (
    <>
      <SignsHero copy={copy} />
      <SignsSizes copy={copy} locale={locale} />
      <SignsCards copy={copy} locale={locale} />
      <SignsGallery copy={copy} locale={locale} />
      <SignsSteps copy={copy} />
      <SignsFaq copy={copy} />
      <SignsFinal copy={copy} phone={business.phone.display} />
      <SignsFloating copy={copy} />
      <Tracking contentName="logo-lumineux" />
    </>
  );
}
