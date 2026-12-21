"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ExternalLink, SlidersHorizontal } from "lucide-react";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Input, NumberInput, Select, Switch } from "@/components/ui/controls";
import { CITIES, PORTALS } from "@/domain/places";
import { isVerified, TYPE_LABEL, type City, type PropertyType } from "@/domain/types";
import { formatCompact } from "@/lib/utils";
import { useAssessed } from "@/store/app-store";
import { PropertyCard } from "./PropertyCard";

const MapView = dynamic(() => import("../map/MapView"), { ssr: false, loading: () => <div className="grid h-full place-items-center bg-raised text-muted">Loading the map…</div> });

const SORTS = { score: "Best match", rent: "Lowest rent", area: "Largest", sqm: "Rent per m²", year: "First-year cost" };
const START = { q: "", city: "" as City | "", hood: "", type: "" as PropertyType | "", source: "", maxRent: 0, minArea: 0, maxArea: 0, sort: "score" as keyof typeof SORTS, gone: false };

export function Explore() {
  const all = useAssessed();
  const [f, setF] = useState(START);
  const [active, setActive] = useState<string | null>(null);
  const set = (p: Partial<typeof START>) => setF((o) => ({ ...o, ...p }));
  const hoods = [...new Set(all.filter((a) => !f.city || a.property.city === f.city).map((a) => a.property.neighborhood))].sort();

  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return all
      .filter(({ property: p }) =>
        (!q || `${p.name} ${p.neighborhood} ${p.city} ${p.address ?? ""}`.toLowerCase().includes(q)) &&
        (!f.city || p.city === f.city) && (!f.hood || p.neighborhood === f.hood) && (!f.type || p.type === f.type) &&
        (!f.maxRent || p.rent <= f.maxRent) && (!f.minArea || p.area >= f.minArea) && (!f.maxArea || p.area <= f.maxArea) &&
        (f.gone || p.status !== "unavailable") &&
        (!f.source || (f.source === "verified" ? isVerified(p) : p.origin === f.source)))
      .sort((a, b) => {
        const [p, q2] = [a.property, b.property];
        if (f.sort === "rent") return p.rent - q2.rent;
        if (f.sort === "area") return q2.area - p.area;
        if (f.sort === "sqm") return p.rent / (p.area || 1) - q2.rent / (q2.area || 1);
        if (f.sort === "year") return a.costs.firstYear - b.costs.firstYear;
        return b.evaluation.score - a.evaluation.score;
      });
  }, [all, f]);

  const lbl = "mb-1 block text-xs font-medium text-muted";
  return (
    <Page title="Explore Properties" intro="Everything you have recorded in Oran and Mascara, on a map. New places are found on the portals below, then added here." actions={<Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>}>
      <div className="mb-4 grid grid-cols-2 gap-3 rounded-xl border border-line bg-panel p-4 md:grid-cols-4 xl:grid-cols-8">
        <label className="col-span-2 md:col-span-1"><span className={lbl}>Search</span><Input type="search" placeholder="Name or street" value={f.q} onChange={(e) => set({ q: e.target.value })} /></label>
        <label><span className={lbl}>City</span><Select value={f.city} onChange={(e) => set({ city: e.target.value as City | "", hood: "" })}><option value="">Both cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</Select></label>
        <label><span className={lbl}>Neighbourhood</span><Select value={f.hood} onChange={(e) => set({ hood: e.target.value })}><option value="">All</option>{hoods.map((h) => <option key={h}>{h}</option>)}</Select></label>
        <label><span className={lbl}>Type</span><Select value={f.type} onChange={(e) => set({ type: e.target.value as PropertyType | "" })}><option value="">All</option>{Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
        <div><span className={lbl}>Max rent (0 = any)</span><NumberInput label="Maximum rent" value={f.maxRent} step={5000} unit="DA" onCommit={(maxRent) => set({ maxRent })} /></div>
        <div><span className={lbl}>Surface, min and max</span><div className="flex gap-1"><NumberInput label="Minimum surface" value={f.minArea} step={5} unit="m²" onCommit={(minArea) => set({ minArea })} /><NumberInput label="Maximum surface, 0 for any" value={f.maxArea} step={5} unit="m²" onCommit={(maxArea) => set({ maxArea })} /></div></div>
        <label><span className={lbl}>Source</span><Select value={f.source} onChange={(e) => set({ source: e.target.value })}><option value="">All</option><option value="verified">Verified by you</option><option value="imported">Imported</option><option value="manual">Manual</option><option value="demo">Demo data</option></Select></label>
        <label><span className={lbl}>Sort by</span><Select value={f.sort} onChange={(e) => set({ sort: e.target.value as keyof typeof SORTS })}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
        <p role="status" className="num font-medium">{list.length} of {all.length} properties</p>
        <Switch label="Include unavailable" checked={f.gone} onChange={(gone) => set({ gone })} />
        {JSON.stringify({ ...f, sort: "" }) !== JSON.stringify({ ...START, sort: "" }) && <Button size="sm" variant="ghost" onClick={() => setF({ ...START, sort: f.sort })}><SlidersHorizontal />Clear filters</Button>}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="order-2 min-w-0 xl:order-1">
          {list.length ? (
            <div className="grid gap-4 sm:grid-cols-2">{list.map((a) => <PropertyCard key={a.property.id} a={a} active={active === a.property.id} onHover={setActive} />)}</div>
          ) : (
            <Empty title={all.length ? "No property matches these filters" : "Nothing recorded yet"} text={all.length ? "Raise the rent limit or clear a filter to see more." : "Find a place on one of the portals below, then add it here with its link."} action={all.length ? <Button onClick={() => setF(START)}>Clear filters</Button> : <Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>} />
          )}
        </div>
        <div className="order-1 xl:order-2">
          <MapView
            className="h-80 rounded-xl border border-line xl:sticky xl:top-6 xl:h-[calc(100dvh-3rem)]"
            pins={list.map(({ property: p }) => ({ id: p.id, lat: p.lat, lng: p.lng, exact: p.pinExact, label: `${formatCompact(p.rent)} DA`, title: `${p.name}, ${p.neighborhood}${p.origin === "demo" ? " (demo data)" : ""}` }))}
            active={active}
            onHover={setActive}
            onSelect={(id) => {
              setActive(id);
              document.getElementById(`card-${id}`)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
            }}
          />
          <p className="mt-2 text-xs text-muted">Pins inside a circle mark the neighbourhood, not the building.</p>
        </div>
      </div>

      <section className="mt-10">
        <h2 className="text-xl">Find real listings</h2>
        <p className="mt-1 max-w-[70ch] text-muted">This app doesn’t copy listings automatically, so it can’t tell you what is available today. Search these, then paste the advert’s text and link into <Link href="/properties/new?mode=import" className="text-accent-ink underline">Import from an advert</Link>.</p>
        <ul className="mt-4 grid gap-x-8 sm:grid-cols-2">
          {PORTALS.map((p) => (
            <li key={p.name} className="border-t border-line">
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="group flex items-start justify-between gap-4 py-3">
                <span><span className="font-medium group-hover:underline">{p.name}</span><span className="block text-muted">{p.detail}</span></span>
                <ExternalLink className="mt-1 size-4 shrink-0 text-muted" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
