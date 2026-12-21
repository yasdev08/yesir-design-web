import { checkProgramme, findIssues, layoutStats, type Issue, type ZoneCheck } from "@/studio/core/analysis";
import type { Layout } from "@/studio/core/types";
import { formatDA } from "@/lib/utils";
import type { Costs } from "./finance";
import { isVerified, type Property, type Settings } from "./types";

export interface Criterion {
  id: string;
  label: string;
  weight: number;
  /** 0 to 1, or null when there is not enough information to judge. */
  score: number | null;
  note: string;
}
export type Verdict = "strong" | "possible" | "poor" | "unknown";
export interface Evaluation {
  /** 0 to 100, over the criteria that could be judged. */
  score: number;
  verdict: Verdict;
  criteria: Criterion[];
  zones: ZoneCheck[];
  issues: Issue[];
  blockers: string[];
  unknowns: string[];
}

export const VERDICT_LABEL: Record<Verdict, string> = {
  strong: "Strong candidate",
  possible: "Possible, with trade-offs",
  poor: "Doesn't fit your needs",
  unknown: "Not enough information",
};

const ramp = (v: number, bad: number, good: number) => Math.min(1, Math.max(0, (v - bad) / (good - bad)));

export function evaluate(p: Property, layout: Layout | undefined, costs: Costs, s: Settings): Evaluation {
  const hasLayout = !!layout?.rooms.length;
  const zones = layout ? checkProgramme(layout, s.workstations) : [];
  const issues = layout && hasLayout ? findIssues(layout) : [];
  const stats = layout && hasLayout ? layoutStats(layout) : null;
  const area = stats?.area || p.area;
  const has = (a: Property["amenities"][number]) => p.amenities.includes(a);
  const blockers: string[] = [];
  const unknowns: string[] = [];

  const placed = zones.filter((z) => z.done);
  const furnished = !!layout?.objects.length;
  const zoneScore = furnished
    ? Math.max(0, zones.reduce((t, z) => t + (z.done ? (z.core ? 2 : 1) : 0), 0) / zones.reduce((t, z) => t + (z.core ? 2 : 1), 0) - Math.min(0.4, issues.length * 0.05))
    : null;
  if (!hasLayout) unknowns.push("No 3D layout yet, so nobody has checked that your workspace fits");
  else if (!furnished) unknowns.push("The 3D rooms are empty: arrange your workspace to test the fit");

  const budgetM = p.rent > 0 ? 1 - ramp(costs.monthly / s.maxMonthly, 0.75, 1.25) : null;
  const budgetI = p.rent > 0 ? 1 - ramp(costs.cashToOpen / s.maxInitial, 0.75, 1.25) : null;
  if (p.rent <= 0) unknowns.push("No rent entered");

  const criteria: Criterion[] = [
    {
      id: "fit", label: "Workspace fit in 3D", weight: 30, score: zoneScore,
      note: furnished ? `${placed.length} of ${zones.length} zones placed${issues.length ? `, ${issues.length} layout issue(s)` : ", no layout issues"}` : "Arrange the workspace in the 3D Studio to score this",
    },
    { id: "monthly", label: "Monthly cost", weight: 20, score: budgetM, note: `${formatDA(costs.monthly)} against your ${formatDA(s.maxMonthly)} limit` },
    { id: "cash", label: "Cash needed to open", weight: 15, score: budgetI, note: `${formatDA(costs.cashToOpen)} against your ${formatDA(s.maxInitial)} limit` },
    { id: "area", label: "Surface area", weight: 10, score: area > 0 ? ramp(area, s.minArea * 0.7, s.minArea * 1.25) : null, note: area > 0 ? `${area.toFixed(0)} m², you asked for ${s.minArea} m² or more` : "No area entered" },
    { id: "light", label: "Natural light", weight: 8, score: (p.light - 1) / 4, note: ["", "Dark", "Dim", "Average", "Bright", "Very bright"][p.light] },
    { id: "condition", label: "Condition", weight: 7, score: { new: 1, good: 0.8, refresh: 0.45, renovate: 0.15 }[p.condition], note: { new: "Ready to use", good: "Good", refresh: "Needs a refresh", renovate: "Needs renovation" }[p.condition] },
    {
      id: "practical", label: "Practical for customers", weight: 10,
      score: (p.floor === 0 || has("elevator") ? 0.35 : p.floor === 1 ? 0.2 : 0) + (has("storefront") ? 0.2 : 0) + (has("signage") ? 0.15 : 0) + (has("fibre") ? 0.2 : 0) + (has("toilet") ? 0.1 : 0),
      note: [p.floor === 0 ? "Ground floor" : `Floor ${p.floor}${has("elevator") ? " with elevator" : ""}`, has("storefront") ? "shopfront" : "no shopfront", has("fibre") ? "internet ready" : "internet not confirmed"].join(", "),
    },
  ];

  if (p.rent > 0 && costs.monthly > s.maxMonthly * 1.25) blockers.push(`Monthly cost is ${Math.round((costs.monthly / s.maxMonthly - 1) * 100)}% over your limit`);
  if (p.rent > 0 && costs.cashToOpen > s.maxInitial * 1.25) blockers.push(`Opening cash is ${Math.round((costs.cashToOpen / s.maxInitial - 1) * 100)}% over your limit`);
  if (furnished) for (const z of zones) if (z.core && !z.done) blockers.push(`Missing: ${z.label.toLowerCase()} (${z.detail.toLowerCase()})`);
  if (p.status === "unavailable") blockers.push("No longer available");
  if (p.origin !== "demo" && !isVerified(p)) {
    const v = p.verification;
    const open = [!v.visited && "visit", !v.priceConfirmed && "rent", !v.measured && "measurements", !v.ownerConfirmed && "owner's identity"].filter(Boolean);
    unknowns.push(`Not confirmed yet: ${open.join(", ")}`);
  }

  const judged = criteria.filter((c) => c.score !== null);
  const total = judged.reduce((t, c) => t + c.weight, 0);
  const score = total ? Math.round((judged.reduce((t, c) => t + c.weight * c.score!, 0) / total) * 100) : 0;
  const verdict: Verdict =
    p.status === "unavailable" ? "poor" : p.rent <= 0 || !furnished ? "unknown" : score >= 70 && !blockers.length ? "strong" : score >= 50 ? "possible" : "poor";
  return { score, verdict, criteria, zones, issues, blockers, unknowns };
}
