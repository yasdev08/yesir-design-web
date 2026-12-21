"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { OriginBadge, VerdictBadge } from "@/components/badges";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { CITIES } from "@/domain/places";
import { isVerified } from "@/domain/types";
import { formatArea, formatDA } from "@/lib/utils";
import { useApp, useAssessed, type Assessed } from "@/store/app-store";
import { FirstYearBars } from "./money/charts";
import { Cover } from "./properties/Cover";

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0);
const RANK = { strong: 3, possible: 2, unknown: 1, poor: 0 };

export function Dashboard() {
  const all = useAssessed();
  const settings = useApp((s) => s.settings);
  const loadDemo = useApp((s) => s.loadDemo);
  const live = all.filter((a) => a.property.status !== "unavailable");
  const own = live.filter((a) => a.property.origin !== "demo");
  // Real properties take over the dashboard as soon as there are any.
  const pool = own.length ? own : live;
  const demo = !own.length && live.length > 0;
  const ranked = [...pool].sort((a, b) => RANK[b.evaluation.verdict] - RANK[a.evaluation.verdict] || b.evaluation.score - a.evaluation.score);
  const best = ranked[0];

  if (!live.length)
    return (
      <Page title="Dashboard">
        <Empty title="Add the first place you’re considering" text="Enter its rent and measurements, rebuild it in 3D, and see whether your studio fits and what it costs." action={<><Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button><Button onClick={loadDemo}>Load demo data</Button></>} />
      </Page>
    );

  return (
    <Page title="Dashboard" intro={demo ? undefined : `${own.length} real ${own.length === 1 ? "property" : "properties"} under review.`} actions={<><Button asChild><Link href="/properties/new?mode=import">Import from an advert</Link></Button><Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button></>}>
      {demo && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warn-soft px-4 py-3 text-warn">
          <p><strong>You are looking at demo data.</strong> These places, rents and sizes are invented. Add a real property and it replaces them here.</p>
        </div>
      )}
      {best && <Best a={best} />}

      <div className="mt-8 grid gap-8 *:min-w-0 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <h2 className="mb-4 text-xl">First-year cost</h2>
          <FirstYearBars rows={[...pool].sort((a, b) => a.costs.firstYear - b.costs.firstYear).slice(0, 8).map((a) => ({ id: a.property.id, label: a.property.name, note: a.property.city, initial: a.costs.initial, running: a.costs.monthly * 12 }))} />
        </section>
        <section>
          <h2 className="mb-4 text-xl">Oran and Mascara</h2>
          <CityTable pool={pool} />
          <p className="mt-2 text-[13px] text-muted">Averages of the {pool.length} {demo ? "demo records" : "properties you recorded"}, not market prices.</p>
        </section>
      </div>

      <div className="mt-10 grid gap-8 *:min-w-0 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-xl">Ranking</h2><Button asChild size="sm" variant="ghost"><Link href="/compare">Compare side by side<ArrowRight /></Link></Button></div>
          <ol className="divide-y divide-line border-y border-line">
            {ranked.slice(0, 6).map((a) => (
              <li key={a.property.id}>
                <Link href={`/properties/${a.property.id}`} className="flex items-center gap-4 py-2.5 transition-colors hover:bg-raised">
                  <Cover p={a.property} className="h-12 w-[72px] shrink-0 rounded" />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.property.name}</span><span className="num block truncate text-[13px] text-muted">{a.property.neighborhood}, {a.property.city} · {formatDA(a.property.rent)} · {formatArea(a.property.area)}</span></span>
                  <span className="max-sm:hidden"><VerdictBadge verdict={a.evaluation.verdict} /></span>
                  <span className="num w-9 text-right text-lg font-semibold">{a.evaluation.score}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="mb-3 text-xl">To do next</h2>
          <NextSteps own={own} />
          <p className="mt-5 text-[13px] text-muted">Judged against your limits: {formatDA(settings.maxMonthly)} a month, {formatDA(settings.maxInitial)} to open, {settings.minArea} m² or more. <Link href="/settings" className="text-accent-ink underline">Change limits</Link></p>
        </section>
      </div>
    </Page>
  );
}

function Best({ a }: { a: Assessed }) {
  const { property: p, costs, evaluation: e } = a;
  const facts = [
    ["Rent", `${formatDA(p.rent)}`, "per month"],
    ["To run", `${formatDA(costs.monthly)}`, "per month, all in"],
    ["To open", `${formatDA(costs.cashToOpen)}`, "cash on day one"],
    ["First year", `${formatDA(costs.firstYear)}`, "in total"],
  ];
  return (
    <section className="grid overflow-hidden rounded-xl border border-line bg-panel lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="relative h-64 lg:h-auto lg:min-h-80"><Cover p={p} className="absolute inset-0 size-full" /></div>
      <div className="flex flex-col p-5 lg:p-7">
        <div className="flex flex-wrap items-center gap-2"><VerdictBadge verdict={e.verdict} /><OriginBadge p={p} /></div>
        <h2 className="mt-3 text-2xl">{p.name}</h2>
        <p className="text-muted">Highest-ranked option, {p.neighborhood}, {p.city}. {formatArea(p.area)}.</p>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4">
          {facts.map(([k, v, n]) => <div key={k}><dt className="text-[13px] text-muted">{k}</dt><dd className="num text-xl font-semibold">{v}</dd><dd className="text-[13px] text-muted">{n}</dd></div>)}
        </dl>
        {(e.blockers[0] || e.unknowns[0]) && <p className="mt-5 text-[13px]">{e.blockers[0] ?? e.unknowns[0]}.</p>}
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          <Button asChild variant="primary"><Link href={`/studio?property=${p.id}`}>Open in 3D Studio</Link></Button>
          <Button asChild><Link href={`/properties/${p.id}`}>See the full assessment</Link></Button>
        </div>
      </div>
    </section>
  );
}

export function CityTable({ pool }: { pool: Assessed[] }) {
  const by = CITIES.map((c) => pool.filter((a) => a.property.city === c));
  const rows: [string, (l: Assessed[]) => number, (v: number) => string][] = [
    ["Average rent", (l) => mean(l.map((a) => a.property.rent)), formatDA],
    ["Rent per m²", (l) => mean(l.filter((a) => a.property.area).map((a) => a.property.rent / a.property.area)), formatDA],
    ["Average area", (l) => mean(l.map((a) => a.property.area)), (v) => formatArea(Math.round(v))],
    ["Monthly running cost", (l) => mean(l.map((a) => a.costs.monthly)), formatDA],
    ["Cash to open", (l) => mean(l.map((a) => a.costs.cashToOpen)), formatDA],
    ["First-year cost", (l) => mean(l.map((a) => a.costs.firstYear)), formatDA],
  ];
  return (
    <div className="overflow-x-auto">
      <table className="num w-full text-left">
        <thead><tr className="border-b border-line-strong"><th scope="col" className="py-2 font-medium text-muted"><span className="sr-only">Measure</span></th>{CITIES.map((c, i) => <th key={c} scope="col" className="py-2 pl-4 text-right font-semibold">{c} <span className="font-normal text-muted">({by[i].length})</span></th>)}</tr></thead>
        <tbody>
          {rows.map(([label, f, fmt]) => (
            <tr key={label} className="border-b border-line"><th scope="row" className="py-2 font-normal text-muted">{label}</th>{by.map((l, i) => <td key={i} className="py-2 pl-4 text-right whitespace-nowrap">{l.length ? fmt(f(l)) : "–"}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function NextSteps({ own }: { own: Assessed[] }) {
  const steps = own.flatMap(({ property: p, layout }) => {
    const v = p.verification;
    const s: { t: string; href: string }[] = [];
    if (!layout?.rooms.length) s.push({ t: `Rebuild “${p.name}” in 3D`, href: `/studio?property=${p.id}` });
    else if (!layout.objects.length) s.push({ t: `Arrange your studio in “${p.name}”`, href: `/studio?property=${p.id}` });
    if (!v.visited) s.push({ t: `Visit and photograph “${p.name}”`, href: `/properties/${p.id}` });
    else if (!isVerified(p)) s.push({ t: `Finish confirming “${p.name}”`, href: `/properties/${p.id}` });
    return s;
  });
  if (!own.length) steps.push({ t: "Search the listing portals for a real place", href: "/explore" }, { t: "Add it with its rent and area", href: "/properties/new" }, { t: "Set your budget limits", href: "/settings" });
  if (!steps.length) return <p className="text-muted">Everything is measured, furnished and confirmed. Time to compare and decide.</p>;
  return (
    <ul className="divide-y divide-line border-y border-line">
      {steps.slice(0, 6).map((s) => <li key={s.t}><Link href={s.href} className="flex items-center justify-between gap-3 py-2.5 hover:bg-raised"><span>{s.t}</span><ArrowRight className="size-4 shrink-0 text-muted" /></Link></li>)}
    </ul>
  );
}
