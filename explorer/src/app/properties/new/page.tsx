import type { Metadata } from "next";
import { PropertyForm } from "@/features/properties/PropertyForm";

export const metadata: Metadata = { title: "Add a property" };
export default async function Page({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return <PropertyForm key={mode} startMode={mode === "import" ? "import" : "manual"} />;
}
