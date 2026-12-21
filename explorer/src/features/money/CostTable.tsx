import type { Costs } from "@/domain/finance";
import type { Finance } from "@/domain/types";
import { formatDA } from "@/lib/utils";

const months = (n: number) => `${n} ${n === 1 ? "month" : "months"}`;

export function CostTable({ costs: c, finance: f }: { costs: Costs; finance: Finance }) {
  const row = (label: string, v: number, note?: string) => <tr className="border-b border-line"><th scope="row" className="py-2 pr-3 font-normal">{label}{note && <span className="text-muted"> · {note}</span>}</th><td className="py-2 text-right whitespace-nowrap">{formatDA(v)}</td></tr>;
  const sum = (label: string, v: number, note?: string) => <tr className="border-b-2 border-line-strong font-semibold"><th scope="row" className="py-2 pr-3">{label}{note && <span className="font-normal text-muted"> · {note}</span>}</th><td className="py-2 text-right whitespace-nowrap">{formatDA(v)}</td></tr>;
  return (
    <table className="num w-full text-left">
      <tbody>
        {row("Security deposit", c.deposit, `${months(f.depositMonths)}, refundable`)}
        {c.agency > 0 && row("Agency fee", c.agency, months(f.agencyMonths))}
        {row("Notary and paperwork", c.admin)}
        {row("Renovation", c.renovation)}
        {row("Furnishing", c.furnishing, c.furnishingFromLayout ? "from your 3D layout" : "your estimate")}
        {sum("Total initial investment", c.initial)}
        {row("Rent paid in advance", c.prepaidRent, months(Math.max(1, f.advanceMonths)))}
        {sum("Cash needed to open", c.cashToOpen)}
        {row("Rent", c.rent, "per month")}
        {row("Electricity, internet, water, charges", c.utilities, "per month")}
        {sum("Monthly operating cost", c.monthly)}
        {sum("First-year cost", c.firstYear, "investment + 12 months")}
        {row("Without the refundable deposit", c.firstYearNet)}
      </tbody>
    </table>
  );
}
