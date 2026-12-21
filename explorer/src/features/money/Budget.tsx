"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { OriginBadge } from "@/components/badges";
import { Empty, Page } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Field, Input, NumberInput, Segmented, Select } from "@/components/ui/controls";
import { cumulativeCash, furnitureLines } from "@/domain/finance";
import type { Finance } from "@/domain/types";
import { formatDA } from "@/lib/utils";
import { CATALOG_LIST } from "@/studio/core/catalog";
import { useApp, useAssessed } from "@/store/app-store";
import { CityTable } from "../Dashboard";
import { CashLine } from "./charts";
import { CostTable } from "./CostTable";

export function Budget() {
  const all = useAssessed();
  const router = useRouter();
  const wanted = useSearchParams().get("property");
  const book = useApp((s) => s.priceBook);
  const settings = useApp((s) => s.settings);
  const { patchProperty } = useApp.getState();
  const a = all.find((x) => x.property.id === wanted) ?? all.find((x) => x.property.origin !== "demo") ?? all[0];
  if (!a) return <Page title="Budget Planner"><Empty title="Nothing to budget yet" text="Add a property and its costs are calculated here." action={<Button asChild variant="primary"><Link href="/properties/new">Add a property</Link></Button>} /></Page>;
  const { property: p, layout, costs } = a;
  const f = p.finance;
  const set = (patch: Partial<Finance>) => patchProperty(p.id, { finance: { ...f, ...patch } });
  const lines = furnitureLines(layout, book);
  const over = (v: number, max: number) => (v > max ? <span className="text-bad">{formatDA(v - max)} over your limit</span> : <span className="text-good">within your limit</span>);
  const N = (label: string, key: keyof Finance, unit: string, step: number, hint?: string) => <Field key={key} label={label} hint={hint}>{(id) => <NumberInput id={id} value={f[key] as number} step={step} unit={unit} max={unit === "DA" ? 1e8 : 36} onCommit={(v) => set({ [key]: v })} />}</Field>;

  return (
    <Page title="Budget Planner" intro="Change any assumption and every total updates, here and in the comparison.">
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Select aria-label="Property" className="w-auto max-w-full font-medium" value={p.id} onChange={(e) => router.replace(`/budget?property=${e.target.value}`, { scroll: false })}>{all.map(({ property: x }) => <option key={x.id} value={x.id}>{x.origin === "demo" ? "[Demo] " : ""}{x.name}, {x.city}</option>)}</Select>
        <OriginBadge p={p} />
      </div>

      <dl className="num mb-8 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-line py-5 lg:grid-cols-4">
        <div><dt className="text-[13px] text-muted">Initial investment</dt><dd className="text-2xl font-semibold">{formatDA(costs.initial)}</dd><dd className="text-[13px] text-muted">before prepaid rent</dd></div>
        <div><dt className="text-[13px] text-muted">Cash needed to open</dt><dd className="text-2xl font-semibold">{formatDA(costs.cashToOpen)}</dd><dd className="text-[13px]">{over(costs.cashToOpen, settings.maxInitial)}</dd></div>
        <div><dt className="text-[13px] text-muted">Every month</dt><dd className="text-2xl font-semibold">{formatDA(costs.monthly)}</dd><dd className="text-[13px]">{over(costs.monthly, settings.maxMonthly)}</dd></div>
        <div><dt className="text-[13px] text-muted">First year</dt><dd className="text-2xl font-semibold">{formatDA(costs.firstYear)}</dd><dd className="text-[13px] text-muted">{formatDA(costs.deposit)} of it is refundable</dd></div>
      </dl>

      <div className="grid gap-10 *:min-w-0 xl:grid-cols-2">
        <section>
          <h2 className="mb-4 text-xl">Assumptions</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Monthly rent">{(id) => <NumberInput id={id} value={p.rent} step={1000} unit="DA" onCommit={(rent) => patchProperty(p.id, { rent, verification: { ...p.verification, priceConfirmed: false } })} />}</Field>
            {N("Rent paid in advance", "advanceMonths", "months", 1)}
            {N("Deposit", "depositMonths", "months", 1)}
            {N("Agency fee", "agencyMonths", "months", 0.5)}
            {N("Notary and paperwork", "adminFees", "DA", 1000)}
            {N("Renovation", "renovation", "DA", 5000)}
            {N("Electricity", "electricity", "DA", 500, "per month")}
            {N("Internet", "internet", "DA", 500, "per month")}
            {N("Water", "water", "DA", 500, "per month")}
            {N("Building charges", "charges", "DA", 500, "per month")}
            {N("Other", "otherMonthly", "DA", 500, "per month: insurance, cleaning…")}
          </div>
          <div className="mt-5">
            <p className="mb-1 text-[13px] font-medium">Furnishing cost</p>
            <Segmented label="Furnishing cost" value={f.furnishingMode} onChange={(furnishingMode) => set({ furnishingMode })} options={[{ value: "layout", label: "From the 3D layout" }, { value: "manual", label: "My own estimate" }]} />
            {f.furnishingMode === "manual" ? <NumberInput label="Furnishing estimate" className="mt-2 max-w-60" value={f.furnishingManual} step={10000} unit="DA" onCommit={(furnishingManual) => set({ furnishingManual })} /> : !lines.length && <p className="mt-2 text-warn">The 3D layout is empty, so your estimate of {formatDA(f.furnishingManual)} is used for now. <Link className="underline" href={`/studio?property=${p.id}`}>Furnish it</Link></p>}
          </div>
        </section>
        <section><h2 className="mb-3 text-xl">Breakdown</h2><CostTable costs={costs} finance={f} /></section>
        <section><h2 className="mb-3 text-xl">Cash over the first year</h2><CashLine values={cumulativeCash(p, costs)} /></section>
        <section><h2 className="mb-3 text-xl">Oran and Mascara</h2><CityTable pool={all.filter((x) => (x.property.origin === "demo") === (p.origin === "demo"))} /><p className="mt-2 text-[13px] text-muted">Averages of {p.origin === "demo" ? "the demo records" : "your own properties"}, not market prices.</p></section>
      </div>

      {lines.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-xl">Furniture in this layout</h2>
          <div className="overflow-x-auto"><table className="num w-full max-w-3xl text-left"><thead><tr className="border-b border-line-strong text-[13px] text-muted"><th scope="col" className="py-2 font-medium">Item</th><th scope="col" className="py-2 text-right font-medium">Quantity</th><th scope="col" className="py-2 text-right font-medium">Each</th><th scope="col" className="py-2 text-right font-medium">Total</th></tr></thead><tbody>{lines.map((l) => <tr key={`${l.item}${l.unit}`} className="border-b border-line"><th scope="row" className="py-2 font-normal">{l.name}</th><td className="py-2 text-right">{l.qty}</td><td className="py-2 pl-3 text-right whitespace-nowrap">{l.unit ? formatDA(l.unit) : "Already owned"}</td><td className="py-2 pl-3 text-right whitespace-nowrap">{formatDA(l.total)}</td></tr>)}<tr className="font-semibold"><th scope="row" className="py-2">Total</th><td className="py-2 text-right">{lines.reduce((t, l) => t + l.qty, 0)}</td><td /><td className="py-2 text-right whitespace-nowrap">{formatDA(lines.reduce((t, l) => t + l.total, 0))}</td></tr></tbody></table></div>
        </section>
      )}
      <PriceBook />
    </Page>
  );
}

function PriceBook() {
  const book = useApp((s) => s.priceBook);
  const setPrice = useApp((s) => s.setPrice);
  const [q, setQ] = useState("");
  const list = CATALOG_LIST.filter((i) => i.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <section className="mt-10">
      <h2 className="text-xl">Price book</h2>
      <p className="mt-1 mb-3 max-w-[70ch] text-muted">Starting prices are rough estimates, not quotes. Replace them as you visit shops and carpenters; every layout uses the new price.</p>
      <Input aria-label="Search the price book" placeholder="Search" className="mb-3 max-w-60" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="grid gap-x-8 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 border-b border-line py-1.5">
            <span className="min-w-0 flex-1">{i.name}<span className="block text-xs text-muted">{book[i.id] === undefined ? "Estimate" : <button type="button" className="text-accent-ink underline" onClick={() => setPrice(i.id, null)}>Your price, reset</button>}</span></span>
            <NumberInput label={`Price of ${i.name}`} className="w-32" value={book[i.id] ?? i.price} step={500} unit="DA" onCommit={(v) => setPrice(i.id, v)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
