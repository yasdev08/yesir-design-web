import { CATALOG, priceOf } from "@/studio/core/catalog";
import type { Layout } from "@/studio/core/types";
import type { Finance, Property } from "./types";

/** Starting assumptions. Every one is editable, per property and in Settings. */
export const DEFAULT_FINANCE: Finance = {
  depositMonths: 2,
  advanceMonths: 6,
  agencyMonths: 1,
  adminFees: 25000,
  renovation: 0,
  furnishingMode: "layout",
  furnishingManual: 350000,
  electricity: 6000,
  internet: 4000,
  water: 1500,
  charges: 0,
  otherMonthly: 0,
};

export interface FurnitureLine {
  item: string;
  name: string;
  qty: number;
  unit: number;
  total: number;
}
export function furnitureLines(layout: Layout | undefined, book: Record<string, number>): FurnitureLine[] {
  const lines = new Map<string, FurnitureLine>();
  for (const o of layout?.objects ?? []) {
    const it = CATALOG[o.item];
    if (!it) continue;
    const unit = priceOf(o, book);
    const key = `${o.item}@${unit}`;
    const line = lines.get(key) ?? { item: o.item, name: it.name, qty: 0, unit, total: 0 };
    line.qty++;
    line.total += unit;
    lines.set(key, line);
  }
  return [...lines.values()].sort((a, b) => b.total - a.total);
}

export interface Costs {
  rent: number;
  deposit: number;
  agency: number;
  admin: number;
  renovation: number;
  furnishing: number;
  /** false when the furnishing figure is the manual estimate rather than the 3D layout. */
  furnishingFromLayout: boolean;
  utilities: number;
  monthly: number;
  /** Deposit + agency + admin + renovation + furnishing. */
  initial: number;
  prepaidRent: number;
  /** Cash that has to be in hand on signing and fitting-out, prepaid rent included. */
  cashToOpen: number;
  firstYear: number;
  /** First year without the deposit, which comes back at the end of the lease. */
  firstYearNet: number;
}

export function computeCosts(p: Pick<Property, "rent" | "finance">, layout: Layout | undefined, book: Record<string, number>): Costs {
  const f = p.finance;
  const { rent } = p;
  const fromLayout = f.furnishingMode === "layout" && !!layout?.objects.length;
  const furnishing = fromLayout ? furnitureLines(layout, book).reduce((s, l) => s + l.total, 0) : f.furnishingManual;
  const deposit = rent * f.depositMonths;
  const agency = rent * f.agencyMonths;
  const utilities = f.electricity + f.internet + f.water + f.charges + f.otherMonthly;
  const monthly = rent + utilities;
  const initial = deposit + agency + f.adminFees + f.renovation + furnishing;
  const prepaidRent = rent * Math.max(1, f.advanceMonths);
  const firstYear = initial + monthly * 12;
  return {
    rent, deposit, agency, admin: f.adminFees, renovation: f.renovation, furnishing, furnishingFromLayout: fromLayout,
    utilities, monthly, initial, prepaidRent, cashToOpen: initial + prepaidRent, firstYear, firstYearNet: firstYear - deposit,
  };
}

/** Cash paid out by the end of each month, month 0 being signing day. */
export function cumulativeCash(p: Pick<Property, "rent" | "finance">, c: Costs): number[] {
  const prepaid = Math.max(1, p.finance.advanceMonths);
  const out = [c.cashToOpen];
  for (let m = 1; m <= 12; m++) {
    // Rent for month m+1 falls due once the prepaid months are used up; month 13 belongs to year two.
    const rent = m >= prepaid && m < 12 ? c.rent : 0;
    out.push(out[m - 1] + c.utilities + rent);
  }
  return out;
}
