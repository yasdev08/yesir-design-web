import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdComposition, type AdId } from "@/ads/AdComposition";

/** Frame-by-frame compositions for the video ads (rendered by ads/render.mjs). Not part of the public site. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export function generateStaticParams() {
  return [{ ad: "a" }, { ad: "b" }, { ad: "c" }];
}

export default async function AdRenderPage({ params }: PageProps<"/ads-render/[ad]">) {
  if (process.env.NODE_ENV === "production" && process.env.ADS_RENDER !== "1") notFound();
  const { ad } = await params;
  if (ad !== "a" && ad !== "b" && ad !== "c") notFound();
  return <AdComposition ad={ad as AdId} />;
}
