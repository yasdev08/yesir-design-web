import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, IBM_Plex_Mono } from "next/font/google";
import { MetaPixel } from "@/components/MetaPixel";
import { brand, offer } from "@/config/offer";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "800"],
  display: "swap",
});
// Inter is not preloaded: the LCP element (hero h1) uses Bricolage, which gets the bandwidth first.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap", preload: false });
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
  preload: false,
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

const title = `${offer.name} à ${brand.city} — ${brand.name}`;
const description = `${brand.tagline} Site web et menu QR pour votre restaurant : on vous trouve sur Google, on consulte votre menu, on vous écrit sur WhatsApp.`;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: { type: "website", locale: "fr_DZ", siteName: brand.name, title, description, url: "/" },
  twitter: { card: "summary_large_image", title, description },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#2a4dff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${inter.variable} ${plexMono.variable} antialiased`}>
      <body>
        {children}
        <MetaPixel />
      </body>
    </html>
  );
}
