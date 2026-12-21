import { AlertTriangle, BadgeCheck, CircleHelp, Download, FlaskConical, PencilLine, ThumbsUp, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { VERDICT_LABEL, type Verdict } from "@/domain/evaluate";
import { isVerified, STATUS_LABEL, type Property } from "@/domain/types";
import { cn } from "@/lib/utils";

export function Badge({ tone = "neutral", children, title, className }: { tone?: "neutral" | "good" | "warn" | "bad" | "accent"; children: ReactNode; title?: string; className?: string }) {
  const tones = { neutral: "bg-raised text-ink", good: "bg-good-soft text-good", warn: "bg-warn-soft text-warn", bad: "bg-bad-soft text-bad", accent: "bg-accent-soft text-accent-ink" };
  return <span title={title} className={cn("inline-flex h-6 shrink-0 items-center gap-1.5 rounded px-2 text-xs font-medium whitespace-nowrap [&_svg]:size-3.5", tones[tone], className)}>{children}</span>;
}

/** Always shown next to a property's name: where the record comes from and whether it can be trusted. */
export function OriginBadge({ p }: { p: Property }) {
  if (p.origin === "demo") return <Badge tone="warn" title="Invented for demonstration. This place does not exist."><FlaskConical />DEMO DATA</Badge>;
  if (isVerified(p)) return <Badge tone="good" title={`You confirmed the visit, rent, measurements and owner${p.verification.updatedAt ? ` on ${p.verification.updatedAt.slice(0, 10)}` : ""}.`}><BadgeCheck />Verified by you</Badge>;
  if (p.origin === "imported") return <Badge title="Copied from an advert. Nothing has been confirmed yet."><Download />Imported, unverified</Badge>;
  return <Badge title="Entered by you. Not everything has been confirmed yet."><PencilLine />Manual, unverified</Badge>;
}

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const [tone, Icon] = ({ strong: ["good", ThumbsUp], possible: ["warn", AlertTriangle], poor: ["bad", XCircle], unknown: ["neutral", CircleHelp] } as const)[verdict];
  return <Badge tone={tone}><Icon />{VERDICT_LABEL[verdict]}</Badge>;
}

export function StatusText({ p }: { p: Property }) {
  const dot = { available: "bg-good", "to-visit": "bg-accent", visited: "bg-accent", negotiating: "bg-warn", unavailable: "bg-bad" }[p.status];
  return <span className="inline-flex items-center gap-1.5 text-[13px]"><span className={cn("size-2 rounded-full", dot)} />{STATUS_LABEL[p.status]}</span>;
}
