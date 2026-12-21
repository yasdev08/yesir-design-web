import type { Metadata } from "next";
import { EditProperty } from "@/features/properties/EditProperty";

export const metadata: Metadata = { title: "Edit property" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <EditProperty id={(await params).id} />;
}
