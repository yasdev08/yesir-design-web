"use client";
import Link from "next/link";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { useApp } from "@/store/app-store";
import { PropertyForm } from "./PropertyForm";

export function EditProperty({ id }: { id: string }) {
  const p = useApp((s) => s.properties.find((x) => x.id === id));
  if (!p) return <Page title="Property not found"><Empty title="This property isn’t in this browser" text="It may have been deleted, or saved in another browser." action={<Button asChild variant="primary"><Link href="/properties">My Properties</Link></Button>} /></Page>;
  return <PropertyForm initial={p} />;
}
