"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { AlertTriangle, Check, CircleHelp, Columns3, ExternalLink, Pencil, Phone, X } from "lucide-react";
import { OriginBadge, StatusText, VerdictBadge } from "@/components/badges";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { AMENITIES, CONDITION_LABEL, floorLabel, LIGHT_LABEL, TYPE_LABEL, type Property, type Verification } from "@/domain/types";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { PlanThumb } from "@/studio/ui/plan-svg";
import { useApp, useAssessedOne } from "@/store/app-store";
import { ScoreBar } from "../money/charts";
import { CostTable } from "../money/CostTable";
import { MediaManager } from "./MediaManager";

const CHECKS: { key: keyof Omit<Verification, "updatedAt">; label: string }[] = [
  { key: "visited", label: "I visited it in person" },
  { key: "priceConfirmed", label: "The rent was confirmed to me directly" },
  { key: "measured", label: "I measured it myself" },
  { key: "ownerConfirmed", label: "I checked the owner’s or agency’s identity" },
];

export function PropertyDetail({ id }: { id: string }) {
  const a = useAssessedOne(id);
  const router = useRouter();
  const comparing = useApp((s) => s.compare.includes(id));
  const { patchProperty, toggleCompare } = useApp.getState();
  if (!a) return <Page title="Property not found"><Empty title="This property isn’t in this browser" text="It may have been deleted, or saved in another browser. Properties stay on the device where you added them unless you turn on cloud sync." action={<Button asChild variant="primary"><Link href="/properties">My Properties</Link></Button>} /></Page>;
  const { property: p, layout, costs, evaluation: e } = a;
  const facts: [string, ReactNode][] = [
    ["Type", TYPE_LABEL[p.type]], ["Area", formatArea(p.area)], ["Rooms", p.rooms], ["Floor", floorLabel(p.floor)], ["Natural light", LIGHT_LABEL[p.light]], ["Condition", CONDITION_LABEL[p.condition]],
    ["Rent per m²", p.area ? formatDA(p.rent / p.area) : "–"], ["Status", <StatusText key="s" p={p} />],
  ];
  return (
    <Page
      title={p.name}
      intro={<>{[p.address, p.neighborhood, p.city].filter(Boolean).join(", ")}</>}
      actions={<>
        <Button onClick={() => toggleCompare(p.id)} aria-pressed={comparing}><Columns3 />{comparing ? "In comparison" : "Compare"}</Button>
        <Button onClick={() => router.push(`/properties/${p.id}/edit`)}><Pencil />Edit</Button>
        <Button asChild variant="primary"><Link href={`/studio?property=${p.id}`}>Open in 3D Studio</Link></Button>
      </>}
    >
      <div className="mb-5 flex flex-wrap gap-2"><OriginBadge p={p} /><VerdictBadge verdict={e.verdict} /></div>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-8">
          <Link href={`/studio?property=${p.id}`} className="block overflow-hidden rounded-xl border border-line hover:border-accent" aria-label="Open the 3D studio"><PlanThumb layout={layout} className="h-80 w-full" /></Link>
          <dl className="num grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">{facts.map(([k, v]) => <div key={k}><dt className="text-[13px] text-muted">{k}</dt><dd className="font-medium">{v}</dd></div>)}</dl>
          {p.amenities.length > 0 && <section><h2 className="mb-2 text-[17px]">Amenities</h2><ul className="flex flex-wrap gap-x-5 gap-y-1.5">{AMENITIES.filter((x) => p.amenities.includes(x.id)).map((x) => <li key={x.id} className="flex items-center gap-1.5"><Check className="size-4 text-good" />{x.label}</li>)}</ul></section>}
          <section><h2 className="mb-3 text-[17px]">Photos, videos and floor plan</h2><MediaManager media={p.media} onAdd={(m) => { const cur = useApp.getState().properties.find((x) => x.id === p.id); if (cur) patchProperty(p.id, { media: [...cur.media, m] }); }} /></section>
          {p.notes && <section><h2 className="mb-2 text-[17px]">Notes</h2><p className="max-w-[70ch] whitespace-pre-line">{p.notes}</p></section>}
          {p.sourceText && <details className="rounded-lg border border-line p-4"><summary className="font-medium">Original advert text</summary><p className="mt-2 whitespace-pre-line text-muted">{p.sourceText}</p></details>}
          <section><h2 className="mb-3 text-[17px]">What it costs</h2><CostTable costs={costs} finance={p.finance} /><Button asChild className="mt-3"><Link href={`/budget?property=${p.id}`}>Adjust in the Budget Planner</Link></Button></section>
        </div>

        <div className="min-w-0 space-y-6">
          <section className="rounded-xl border border-line bg-panel p-5">
            <div className="flex items-baseline justify-between"><h2 className="text-lg">Does it work for you?</h2><span className="num text-2xl font-semibold">{e.score}<span className="text-sm font-normal text-muted"> / 100</span></span></div>
            <ul className="mt-4 space-y-3">{e.criteria.map((c) => <li key={c.id}><div className="flex justify-between gap-3"><span className="font-medium">{c.label}</span><span className="text-[13px] text-muted">weight {c.weight}</span></div><ScoreBar value={c.score} label={c.label} /><p className="num text-[13px] text-muted">{c.note}</p></li>)}</ul>
            {e.blockers.length > 0 && <Reasons icon={<X className="text-bad" />} title="Against it" items={e.blockers} />}
            {e.issues.length > 0 && <Reasons icon={<AlertTriangle className="text-warn" />} title="In the 3D layout" items={[...new Set(e.issues.map((i) => i.text))].slice(0, 5)} />}
            {e.unknowns.length > 0 && <Reasons icon={<CircleHelp className="text-muted" />} title="Still to find out" items={e.unknowns} />}
          </section>
          {layout && e.zones.length > 0 && (
            <section className="rounded-xl border border-line bg-panel p-5"><h2 className="mb-3 text-lg">Your studio’s needs</h2>
              <ul className="space-y-1.5">{e.zones.map((z) => <li key={z.id} className="flex items-center gap-2">{z.done ? <Check className="size-4 shrink-0 text-good" /> : <X className={cn("size-4 shrink-0", z.core ? "text-bad" : "text-muted")} />}<span className="flex-1">{z.label}</span><span className="text-right text-[13px] text-muted">{z.done ? "Fits" : "Missing"}</span></li>)}</ul>
            </section>
          )}
          <Trust p={p} onChange={(v) => patchProperty(p.id, { verification: { ...v, updatedAt: new Date().toISOString() } })} />
          {(p.contactName || p.contactPhone || p.sourceUrl) && (
            <section className="rounded-xl border border-line bg-panel p-5"><h2 className="mb-2 text-lg">Contact</h2>
              {p.contactName && <p>{p.contactName}{p.contactRole && <span className="text-muted">, {{ owner: "owner", agency: "agency", other: "other contact" }[p.contactRole]}</span>}</p>}
              {p.contactPhone && <a href={`tel:${p.contactPhone.replace(/[^\d+]/g, "")}`} className="mt-1 inline-flex items-center gap-2 text-accent-ink hover:underline"><Phone className="size-4" />{p.contactPhone}</a>}
              {p.sourceUrl && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-2 text-accent-ink hover:underline"><ExternalLink className="size-4" />Open the listing</a>}
            </section>
          )}
        </div>
      </div>
    </Page>
  );
}

function Reasons({ icon, title, items }: { icon: ReactNode; title: string; items: string[] }) {
  return <div className="mt-4 border-t border-line pt-4"><h3 className="mb-1.5 text-sm">{title}</h3><ul className="space-y-1.5">{items.map((t) => <li key={t} className="flex gap-2 [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0">{icon}{t}</li>)}</ul></div>;
}

function Trust({ p, onChange }: { p: Property; onChange: (v: Verification) => void }) {
  if (p.origin === "demo") return <section className="rounded-xl bg-warn-soft p-5 text-warn"><h2 className="text-lg">Demo record</h2><p className="mt-1">This place doesn’t exist, so it can never be marked as verified.</p></section>;
  return (
    <section className="rounded-xl border border-line bg-panel p-5">
      <h2 className="text-lg">What have you confirmed?</h2>
      <p className="mt-1 mb-3 text-[13px] text-muted">It becomes “Verified by you” when all four are ticked.</p>
      {CHECKS.map((c) => <label key={c.key} className="flex min-h-9 items-center gap-2.5"><input type="checkbox" className="size-4 accent-accent" checked={p.verification[c.key]} onChange={(ev) => onChange({ ...p.verification, [c.key]: ev.target.checked })} />{c.label}</label>)}
    </section>
  );
}
