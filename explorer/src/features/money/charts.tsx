"use client";
import { useState } from "react";
import { formatCompact, formatDA } from "@/lib/utils";

const niceMax = (v: number) => {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, v)));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((k) => k * p).find((k) => k >= v) ?? v;
};

/** First-year cost per property: what it takes to open, then twelve months of running it. */
export function FirstYearBars({ rows }: { rows: { id: string; label: string; note?: string; initial: number; running: number }[] }) {
  const [on, setOn] = useState<string | null>(null);
  const max = Math.max(1, ...rows.map((r) => r.initial + r.running));
  return (
    <div>
      <ul className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
        <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-chart-1" />Initial investment</li>
        <li className="flex items-center gap-2"><span className="size-3 rounded-sm bg-chart-2" />12 months of running costs</li>
      </ul>
      <ul className="space-y-3">
        {rows.map((r) => {
          const total = r.initial + r.running;
          return (
            <li key={r.id} tabIndex={0} className="relative" onMouseEnter={() => setOn(r.id)} onMouseLeave={() => setOn(null)} onFocus={() => setOn(r.id)} onBlur={() => setOn(null)} aria-label={`${r.label}: initial ${formatDA(r.initial)}, running ${formatDA(r.running)}, total ${formatDA(total)}`}>
              <div className="mb-1 flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate">{r.label}{r.note && <span className="text-muted"> · {r.note}</span>}</span>
                <span className="num font-semibold whitespace-nowrap">{formatDA(total)}</span>
              </div>
              <div className="flex h-4 gap-0.5" style={{ width: `${(total / max) * 100}%` }}>
                <span className="block bg-chart-1" style={{ flexGrow: r.initial, flexBasis: 0 }} />
                <span className="block rounded-r bg-chart-2" style={{ flexGrow: r.running, flexBasis: 0 }} />
              </div>
              {on === r.id && (
                <div role="tooltip" className="num pointer-events-none absolute top-full left-0 z-20 mt-1 rounded-md border border-line-strong bg-panel px-3 py-2 text-[13px]">
                  <div className="flex justify-between gap-6"><span>Initial investment</span><strong>{formatDA(r.initial)}</strong></div>
                  <div className="flex justify-between gap-6"><span>12 months running</span><strong>{formatDA(r.running)}</strong></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Cash paid out so far, from signing day to the end of month 12. */
export function CashLine({ values }: { values: number[] }) {
  const [i, setI] = useState<number | null>(null);
  const [W, H, L, R, T, B] = [640, 240, 48, 84, 14, 26];
  const max = niceMax(Math.max(...values));
  const x = (k: number) => L + (k / 12) * (W - L - R);
  const y = (v: number) => H - B - (v / max) * (H - T - B);
  const line = values.map((v, k) => `${k ? "L" : "M"}${x(k)} ${y(v)}`).join("");
  const at = i ?? 12;
  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Cumulative cash: ${formatDA(values[0])} on signing, ${formatDA(values[12])} after 12 months`}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setI(Math.max(0, Math.min(12, Math.round(((px - L) / (W - L - R)) * 12)))); }}
        onPointerLeave={() => setI(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((k) => (
          <g key={k}>
            <line x1={L} x2={W - R} y1={y(max * k)} y2={y(max * k)} stroke="var(--grid)" />
            <text x={L - 8} y={y(max * k)} textAnchor="end" dominantBaseline="central" fontSize={11} className="num fill-muted">{formatCompact(max * k)}</text>
          </g>
        ))}
        {[0, 3, 6, 9, 12].map((k) => <text key={k} x={x(k)} y={H - 6} textAnchor="middle" fontSize={11} className="fill-muted">{k ? `Month ${k}` : "Signing"}</text>)}
        <path d={`${line}L${x(12)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="var(--chart-1)" opacity={0.1} />
        <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" />
        {i !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} stroke="var(--line-strong)" />}
        <circle cx={x(at)} cy={y(values[at])} r={5} fill="var(--chart-1)" stroke="var(--panel)" strokeWidth={2} />
        <text x={x(12) + 10} y={y(values[12])} dominantBaseline="central" fontSize={12} fontWeight={600} className="num fill-ink">{formatCompact(values[12])} DA</text>
      </svg>
      <figcaption className="num text-[13px] text-muted">{at === 0 ? "On signing day" : `By the end of month ${at}`}: <strong className="text-ink">{formatDA(values[at])}</strong> paid out in total.</figcaption>
    </figure>
  );
}

export function ScoreBar({ value, label }: { value: number | null; label: string }) {
  return (
    <span className="flex items-center gap-2" aria-label={value === null ? `${label}: not enough information` : `${label}: ${Math.round(value * 100)} out of 100`}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised">{value !== null && <span className="block h-full rounded-full bg-chart-1" style={{ width: `${value * 100}%` }} />}</span>
      <span className="num w-7 text-right text-[13px] text-muted">{value === null ? "–" : Math.round(value * 100)}</span>
    </span>
  );
}
