"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { OriginBadge } from "@/components/badges";
import { formatArea } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { PlanThumb } from "./plan-svg";
import { Studio } from "./Studio";

export function StudioPage() {
  const id = useSearchParams().get("property");
  const properties = useApp((s) => s.properties);
  const layouts = useApp((s) => s.layouts);
  const property = properties.find((p) => p.id === id);
  if (property) return <Studio key={property.id} property={property} />;

  return (
    <Page title="3D Studio" intro="Pick a property to measure, rebuild and furnish." actions={<Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>}>
      {id && <p className="mb-4 rounded-md bg-warn-soft px-3 py-2 text-warn">That property no longer exists in this browser.</p>}
      {properties.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {properties.map((p) => (
            <li key={p.id}>
              <Link href={`/studio?property=${p.id}`} className="group block overflow-hidden rounded-xl border border-line bg-panel transition-colors hover:border-accent">
                <PlanThumb layout={layouts[p.id]} className="aspect-[16/10] w-full" />
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <h2 className="truncate text-base">{p.name}</h2>
                    <p className="text-muted">{p.neighborhood}, {p.city} · {formatArea(p.area)}</p>
                  </div>
                  <OriginBadge p={p} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="No properties yet" text="Add a property first. You only need its length, width and ceiling height to start in 3D." action={<Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>} />
      )}
    </Page>
  );
}
