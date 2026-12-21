"use client";
import Link from "next/link";
import { Columns3, Star } from "lucide-react";
import { OriginBadge, VerdictBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { floorLabel, TYPE_LABEL } from "@/domain/types";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { useApp, type Assessed } from "@/store/app-store";
import { Cover } from "./Cover";

export function PropertyCard({ a, active, onHover }: { a: Assessed; active?: boolean; onHover?: (id: string | null) => void }) {
  const { property: p, costs, evaluation } = a;
  const comparing = useApp((s) => s.compare.includes(p.id));
  const { toggleCompare, patchProperty } = useApp.getState();
  return (
    <article id={`card-${p.id}`} onMouseEnter={() => onHover?.(p.id)} onMouseLeave={() => onHover?.(null)} className={cn("relative flex flex-col overflow-hidden rounded-xl border bg-panel transition-colors", active ? "border-accent" : "border-line hover:border-line-strong")}>
      <Cover p={p} className="aspect-[16/9] w-full" />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex flex-wrap gap-1.5"><OriginBadge p={p} /><VerdictBadge verdict={evaluation.verdict} /></div>
        <h2 className="text-[17px]"><Link href={`/properties/${p.id}`} className="after:absolute after:inset-0">{p.name}</Link></h2>
        <p className="text-muted">{p.neighborhood}, {p.city}</p>
        <p className="mt-3 flex items-baseline justify-between gap-2">
          <span className="num text-lg font-semibold">{formatDA(p.rent)}<span className="text-sm font-normal text-muted"> / month</span></span>
          <span className="num text-muted">{formatArea(p.area)}</span>
        </p>
        <p className="num text-[13px] text-muted">{TYPE_LABEL[p.type]}, {floorLabel(p.floor).toLowerCase()} · {formatDA(costs.firstYear)} first year</p>
        <div className="relative z-10 mt-auto flex gap-2 pt-4">
          <Button asChild size="sm" className="flex-1"><Link href={`/studio?property=${p.id}`}>Open in 3D</Link></Button>
          <Button size="icon-sm" aria-pressed={comparing} aria-label={comparing ? "Remove from comparison" : "Add to comparison"} title={comparing ? "Remove from comparison" : "Add to comparison"} className={cn(comparing && "border-accent bg-accent-soft text-accent-ink")} onClick={() => toggleCompare(p.id)}><Columns3 /></Button>
          <Button size="icon-sm" aria-pressed={p.shortlisted} aria-label={p.shortlisted ? "Remove from shortlist" : "Shortlist"} title={p.shortlisted ? "Remove from shortlist" : "Shortlist"} onClick={() => patchProperty(p.id, { shortlisted: !p.shortlisted })}><Star className={cn(p.shortlisted && "fill-current text-accent-ink")} /></Button>
        </div>
      </div>
    </article>
  );
}
