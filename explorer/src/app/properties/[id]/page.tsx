import type { Metadata } from "next";
import { PropertyDetail } from "@/features/properties/PropertyDetail";

export const metadata: Metadata = { title: "Property" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PropertyDetail id={(await params).id} />;
}
