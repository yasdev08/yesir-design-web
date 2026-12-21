"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { Printer, X } from "lucide-react";
import { OriginBadge, StatusText, VerdictBadge } from "@/components/badges";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/controls";
import { AMENITIES, CONDITION_LABEL, floorLabel, LIGHT_LABEL, TYPE_LABEL } from "@/domain/types";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { layoutStats } from "@/studio/core/analysis";
import { PlanThumb } from "@/studio/ui/plan-svg";
import { useApp, useAssessed, type Assessed } from "@/store/app-store";
import { FirstYearBars, ScoreBar } from "./money/charts";

type Row = { label: string; cell: (a: Assessed) => ReactNode; /** Value to rank by, and which direction is better. */ rank?: (a: Assessed) => number; best?: "low" | "high" };

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "Money",
    rows: [
      { label: "Monthly rent", cell: (a) => formatDA(a.costs.rent), rank: (a) => a.costs.rent, best: "low" },
      { label: "Rent per m²", cell: (a) => (a.property.area ? formatDA(a.property.rent / a.property.area) : "–"), rank: (a) => a.property.rent / (a.property.area || 1), best: "low" },
      { label: "Monthly operating cost", cell: (a) => formatDA(a.costs.monthly), rank: (a) => a.costs.monthly, best: "low" },
      { label: "Deposit", cell: (a) => formatDA(a.costs.deposit), rank: (a) => a.costs.deposit, best: "low" },
      { label: "Agency fee", cell: (a) => formatDA(a.costs.agency), rank: (a) => a.costs.agency, best: "low" },
      { label: "Renovation", cell: (a) => formatDA(a.costs.renovation), rank: (a) => a.costs.renovation, best: "low" },
      { label: "Furnishing", cell: (a) => <>{formatDA(a.costs.furnishing)}{!a.costs.furnishingFromLayout && <span className="text-muted"> (estimate)</span>}</>, rank: (a) => a.costs.furnishing, best: "low" },
      { label: "Total initial investment", cell: (a) => formatDA(a.costs.initial), rank: (a) => a.costs.initial, best: "low" },
      { label: "Cash needed to open", cell: (a) => formatDA(a.costs.cashToOpen), rank: (a) => a.costs.cashToOpen, best: "low" },
      { label: "First-year cost", cell: (a) => formatDA(a.costs.firstYear), rank: (a) => a.costs.firstYear, best: "low" },
    ],
  },
  {
    title: "Space",
    rows: [
      { label: "Type", cell: (a) => TYPE_LABEL[a.property.type] },
      { label: "Area", cell: (a) => formatArea(a.property.area), rank: (a) => a.property.area, best: "high" },
      { label: "Rooms", cell: (a) => a.property.rooms },
      { label: "Floor", cell: (a) => floorLabel(a.property.floor) },
      { label: "Natural light", cell: (a) => LIGHT_LABEL[a.property.light], rank: (a) => a.property.light, best: "high" },
      { label: "Condition", cell: (a) => CONDITION_LABEL[a.property.condition], rank: (a) => ["renovate", "refresh", "good", "new"].indexOf(a.property.condition), best: "high" },
      { label: "Amenities", cell: (a) => <span className="text-[13px]">{AMENITIES.filter((x) => a.property.amenities.includes(x.id)).map((x) => x.label).join(", ") || "None recorded"}</span> },
    ],
  },
  {
    title: "Your studio in it",
    rows: [
      { label: "Zones that fit", cell: (a) => (a.layout?.objects.length ? `${a.evaluation.zones.filter((z) => z.done).length} of ${a.evaluation.zones.length}` : "Not arranged"), rank: (a) => (a.layout?.objects.length ? a.evaluation.zones.filter((z) => z.done).length : -1), best: "high" },
      { label: "Missing", cell: (a) => (a.layout?.objects.length ? a.evaluation.zones.filter((z) => !z.done).map((z) => z.label).join(", ") || "Nothing" : "–") },
      { label: "Floor covered by furniture", cell: (a) => (a.layout?.rooms.length ? `${Math.round(layoutStats(a.layout).density * 100)}%` : "–") },
      { label: "Layout problems", cell: (a) => (a.layout?.objects.length ? a.evaluation.issues.length : "–") },
    ],
  },
];

export function Compare() {
  const all = useAssessed();
  const ids = useApp((s) => s.compare);
  const { toggleCompare, setCompare } = useApp.getState();
  const cols = ids.map((id) => all.find((a) => a.property.id === id)).filter((a): a is Assessed => !!a);
  const rest = all.filter((a) => !ids.includes(a.property.id));
  const picker = rest.length > 0 && cols.length < 4 && (
    <Select aria-label="Add a property to compare" className="w-56" value="" onChange={(e) => e.target.value && toggleCompare(e.target.value)}><option value="">Add a property…</option>{rest.map(({ property: p }) => <option key={p.id} value={p.id}>{p.origin === "demo" ? "[Demo] " : ""}{p.name}, {p.city}</option>)}</Select>
  );
  if (!cols.length) return <Page title="Compare"><Empty title="Pick two to four properties" text="They appear side by side with their costs, space and how well your studio fits." action={picker || <Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>} /></Page>;

  const bestOf = (r: Row) => {
    if (!r.rank || cols.length < 2) return null;
    const v = cols.map(r.rank);
    const b = r.best === "low" ? Math.min(...v) : Math.max(...v);
    return v.every((x) => x === b) ? null : b;
  };
  const strong = [...cols].sort((a, b) => b.evaluation.score - a.evaluation.score)[0];
  const cheap = [...cols].sort((a, b) => a.costs.firstYear - b.costs.firstYear)[0];
  return (
    <Page title="Compare" intro={cols.length > 1 ? <>{strong === cheap ? <><strong className="text-ink">{strong.property.name}</strong> scores highest and costs least over the first year.</> : <><strong className="text-ink">{strong.property.name}</strong> scores highest. <strong className="text-ink">{cheap.property.name}</strong> costs {formatDA(strong.costs.firstYear - cheap.costs.firstYear)} less over the first year.</>}</> : "Add another property to compare."} actions={<>{picker}<Button onClick={() => window.print()}><Printer />Print</Button><Button variant="ghost" onClick={() => setCompare([])}>Clear</Button></>}>
      <div className="relative overflow-x-auto rounded-xl border border-line bg-panel">
        <table className="num w-full table-fixed text-left" style={{ minWidth: 180 + cols.length * 220 }}>
          <colgroup><col style={{ width: 180 }} />{cols.map((a) => <col key={a.property.id} />)}</colgroup>
          <thead>
            <tr className="align-top">
              <td className="sticky left-0 z-10 bg-panel p-4" />
              {cols.map(({ property: p, layout, evaluation }) => (
                <th key={p.id} scope="col" className="border-l border-line p-4 font-normal">
                  <PlanThumb layout={layout} className="mb-3 aspect-[4/3] w-full rounded-md" />
                  <div className="flex items-start justify-between gap-2"><Link href={`/properties/${p.id}`} className="font-display text-[17px] leading-snug font-semibold hover:underline">{p.name}</Link><Button size="icon-sm" variant="ghost" className="no-print -mt-1" aria-label={`Remove ${p.name}`} onClick={() => toggleCompare(p.id)}><X /></Button></div>
                  <p className="mb-2 text-muted">{p.neighborhood}, {p.city}</p>
                  <div className="flex flex-wrap gap-1.5"><OriginBadge p={p} /><VerdictBadge verdict={evaluation.verdict} /></div>
                  <p className="mt-3 text-2xl font-semibold">{evaluation.score}<span className="text-sm font-normal text-muted"> / 100</span></p>
                  <Button asChild size="sm" className="no-print mt-3 w-full"><Link href={`/studio?property=${p.id}`}>Open in 3D</Link></Button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <GroupHead title="Score by criterion" span={cols.length + 1} />
            {cols[0].evaluation.criteria.map((c, i) => <tr key={c.id} className="border-t border-line"><th scope="row" className="sticky left-0 z-10 bg-panel px-4 py-2 font-normal text-muted">{c.label}</th>{cols.map((a) => <td key={a.property.id} className="border-l border-line px-4 py-2"><ScoreBar value={a.evaluation.criteria[i].score} label={c.label} /></td>)}</tr>)}
            {GROUPS.map((g) => [
              <GroupHead key={g.title} title={g.title} span={cols.length + 1} />,
              ...g.rows.map((r) => {
                const b = bestOf(r);
                return <tr key={r.label} className="border-t border-line align-top"><th scope="row" className="sticky left-0 z-10 bg-panel px-4 py-2 font-normal text-muted">{r.label}</th>{cols.map((a) => { const win = b !== null && r.rank!(a) === b; return <td key={a.property.id} className={cn("border-l border-line px-4 py-2", win && "font-semibold")}>{r.cell(a)}{win && <span className="ml-2 rounded bg-good-soft px-1.5 py-0.5 text-xs font-medium text-good">Best</span>}</td>; })}</tr>;
              }),
            ])}
            <tr className="border-t border-line"><th scope="row" className="sticky left-0 z-10 bg-panel px-4 py-2 font-normal text-muted">Status</th>{cols.map((a) => <td key={a.property.id} className="border-l border-line px-4 py-2"><StatusText p={a.property} /></td>)}</tr>
          </tbody>
        </table>
      </div>
      <section className="mt-8 max-w-4xl"><h2 className="mb-4 text-xl">First-year cost</h2><FirstYearBars rows={cols.map((a) => ({ id: a.property.id, label: a.property.name, note: a.property.city, initial: a.costs.initial, running: a.costs.monthly * 12 }))} /></section>
    </Page>
  );
}
const GroupHead = ({ title, span }: { title: string; span: number }) => <tr className="border-t border-line bg-raised"><th scope="colgroup" colSpan={span} className="px-4 py-2 font-semibold">{title}</th></tr>;
