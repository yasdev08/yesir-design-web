import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter, IBM_Plex_Mono } from "next/font/google";
import { brand, offer } from "@/config/offer";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["600", "800"],
  display: "swap",
});
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: `${offer.name} à ${brand.city} — ${brand.name}`,
  description: `${brand.tagline} ${offer.name} : vos clients vous trouvent, consultent votre menu et vous écrivent sur WhatsApp.`,
};

export const viewport: Viewport = {
  themeColor: "#2a4dff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${bricolage.variable} ${inter.variable} ${plexMono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
