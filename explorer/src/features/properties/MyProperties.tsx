"use client";
import Link from "next/link";
import { useState } from "react";
import { Box, Pencil, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { OriginBadge, VerdictBadge } from "@/components/badges";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Segmented, Select } from "@/components/ui/controls";
import { Confirm } from "@/components/ui/dialog";
import { STATUS_LABEL, type Availability } from "@/domain/types";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { useApp, useAssessed } from "@/store/app-store";
import { Cover } from "./Cover";

export function MyProperties() {
  const all = useAssessed();
  const own = all.filter((a) => a.property.origin !== "demo");
  const demos = all.length - own.length;
  const [tab, setTab] = useState<"own" | "short" | "demo">(own.length || !demos ? "own" : "demo");
  const { patchProperty, removeProperty, removeDemo } = useApp.getState();
  const list = tab === "own" ? own : tab === "short" ? all.filter((a) => a.property.shortlisted) : all.filter((a) => a.property.origin === "demo");
  return (
    <Page title="My Properties" intro="Track each place from first call to signature." actions={<><Button asChild><Link href="/properties/new?mode=import">Import from an advert</Link></Button><Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button></>}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented label="Show" value={tab} onChange={setTab} options={[{ value: "own", label: `Mine (${own.length})` }, { value: "short", label: `Shortlist (${all.filter((a) => a.property.shortlisted).length})` }, { value: "demo", label: `Demo data (${demos})` }]} />
        {tab === "demo" && demos > 0 && <Confirm trigger={<Button size="sm" variant="danger">Remove demo data</Button>} title="Remove all demo data?" description="Your own properties are kept. You can load the demo again from Settings." action="Remove demo data" onConfirm={() => { removeDemo(); setTab("own"); }} />}
      </div>
      {list.length ? (
        <div className="relative overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[900px] text-left">
            <thead><tr className="border-b border-line text-[13px] text-muted">{["Property", "Status", "Rent", "Area", "First year", "Assessment", ""].map((h, i) => <th key={i} scope="col" className="px-4 py-2.5 font-medium">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
            <tbody>
              {list.map(({ property: p, costs, evaluation }) => (
                <tr key={p.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Cover p={p} className="h-14 w-20 shrink-0 rounded" />
                      <div className="min-w-0"><Link href={`/properties/${p.id}`} className="font-medium hover:underline">{p.name}</Link><p className="text-[13px] text-muted">{p.neighborhood}, {p.city}</p><div className="mt-1"><OriginBadge p={p} /></div></div>
                    </div>
                  </td>
                  <td className="px-4 py-3"><Select aria-label={`Status of ${p.name}`} value={p.status} className="h-8 w-40" onChange={(e) => patchProperty(p.id, { status: e.target.value as Availability })}>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></td>
                  <td className="num px-4 py-3 whitespace-nowrap">{formatDA(p.rent)}</td>
                  <td className="num px-4 py-3 whitespace-nowrap">{formatArea(p.area)}</td>
                  <td className="num px-4 py-3 whitespace-nowrap">{formatDA(costs.firstYear)}</td>
                  <td className="px-4 py-3"><VerdictBadge verdict={evaluation.verdict} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" aria-pressed={p.shortlisted} aria-label={p.shortlisted ? "Remove from shortlist" : "Shortlist"} onClick={() => patchProperty(p.id, { shortlisted: !p.shortlisted })}><Star className={cn(p.shortlisted && "fill-current text-accent-ink")} /></Button>
                      <Button asChild size="icon-sm" variant="ghost"><Link href={`/studio?property=${p.id}`} aria-label={`Open ${p.name} in 3D`} title="Open in 3D"><Box /></Link></Button>
                      <Button asChild size="icon-sm" variant="ghost"><Link href={`/properties/${p.id}/edit`} aria-label={`Edit ${p.name}`} title="Edit"><Pencil /></Link></Button>
                      <Confirm trigger={<Button size="icon-sm" variant="ghost" aria-label={`Delete ${p.name}`} title="Delete"><Trash2 /></Button>} title={`Delete “${p.name}”?`} description="Its photos, 3D layout and budget are deleted from this browser. This can’t be undone." action="Delete property" onConfirm={() => { removeProperty(p.id); toast("Property deleted."); }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : tab === "short" ? (
        <Empty title="Your shortlist is empty" text="Star a property to keep it here." />
      ) : (
        <Empty title={tab === "own" ? "No real property yet" : "Demo data removed"} text={tab === "own" ? "Add one from a visit, a phone call or an advert." : "Load it again from Settings whenever you want to try something."} action={tab === "own" ? <Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button> : <Button asChild><Link href="/settings">Settings</Link></Button>} />
      )}
    </Page>
  );
}
