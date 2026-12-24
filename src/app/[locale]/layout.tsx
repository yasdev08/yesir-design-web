import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, IBM_Plex_Mono, IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import { siteConfig } from "@/config/site";
import { localeMeta, locales } from "@/i18n/config";
import { getContent, getDictionary, getLocale } from "@/i18n/server";
import { buildMetadata } from "@/lib/seo";
import { organizationSchema } from "@/lib/schema";
import { JsonLd } from "@/components/seo/JsonLd";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { MetaPixel } from "@/components/analytics/MetaPixel";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { FirstUtm } from "@/components/analytics/FirstUtm";
import { business } from "@/content/business";
import "../globals.css";

// Brand typography (guidelines §06): Bricolage Grotesque for headings, Inter for text,
// IBM Plex Mono for eyebrows and numbers. Display + text are preloaded (hero LCP);
// mono and Arabic load on demand.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: ["600"], variable: "--font-bricolage", display: "swap" });
const plexMono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500"], variable: "--font-plex-mono", display: "swap", preload: false });
// "optional": on a slow first visit Arabic text renders immediately in the system face
// (no late swap, no layout shift); the brand face is used once cached.
const plexArabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "600"], variable: "--font-plex-arabic", display: "optional", preload: false });

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const bing = (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION ?? business.bingVerification).trim();
  return {
    metadataBase: new URL(siteConfig.url),
    applicationName: siteConfig.name,
    ...buildMetadata({ locale, path: "/", title: t.meta.title, description: t.meta.description, absoluteTitle: true }),
    title: { default: t.meta.title, template: t.meta.titleTemplate },
    formatDetection: { telephone: false },
    ...(bing ? { verification: { other: { "msvalidate.01": bing } } } : {}),
  };
}

export const viewport: Viewport = {
  themeColor: "#0b0b0d",
  colorScheme: "dark",
};

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();
  const t = getDictionary(locale);
  const c = getContent(locale);
  const meta = localeMeta[locale];
  const fontVars = [inter.variable, bricolage.variable, plexMono.variable, plexArabic.variable].join(" ");

  return (
    <html lang={meta.htmlLang} dir={meta.dir} className={fontVars}>
      <body>
        <a
          href="#main"
          className="fixed start-4 top-4 z-[100] -translate-y-24 bg-signal px-4 py-3 text-sm font-medium text-white transition-transform focus:translate-y-0"
        >
          {t.nav.skip}
        </a>
        {children}
        <Analytics />
        <SpeedInsights />
        <FirstUtm />
        <MetaPixel />
        <GoogleAnalytics />
        <JsonLd data={organizationSchema(locale, t.meta.description, Object.values(c.services).map((s) => s.name))} />
      </body>
    </html>
  );
}
