import { memo, useMemo } from "react";
import { CATALOG } from "../core/catalog";
import { buildWalls, layoutBounds, mitredOuter, type WallInfo } from "../core/geometry";
import type { Layout, Pt } from "../core/types";
import { cn } from "@/lib/utils";

const d = (pts: Pt[]) => `M${pts.map((p) => `${p.x.toFixed(3)} ${p.z.toFixed(3)}`).join("L")}Z`;

export function outline(walls: WallInfo[]) {
  return walls.map((_, i) => mitredOuter(walls, i)[0]);
}

/** Walls, floors and openings, in metres. Colours come from CSS so the same drawing works on any ground. */
export function PlanBase({ layout, walls, selectedRoom }: { layout: Pick<Layout, "rooms">; walls: WallInfo[]; selectedRoom?: string | null }) {
  const byRoom = layout.rooms.map((r) => ({ r, w: walls.filter((x) => x.room.id === r.id) }));
  return (
    <>
      {byRoom.map(({ r, w }) => <path key={r.id} d={d(outline(w))} style={{ fill: "var(--plan-wall)" }} />)}
      {byRoom.map(({ r }) => <path key={r.id} data-room={r.id} d={d(r.points)} style={{ fill: r.id === selectedRoom ? "var(--plan-floor-on)" : "var(--plan-floor)" }} />)}
      {walls.flatMap((w) => w.holes.filter((h) => h.own).map((h) => <PlanOpening key={h.opening.id} w={w} from={h.from} to={h.to} kind={h.opening.kind} />))}
    </>
  );
}

function PlanOpening({ w, from, to, kind }: { w: WallInfo; from: number; to: number; kind: string }) {
  const t = w.shared ? w.thickness * 2 : w.thickness;
  const angle = (Math.atan2(w.dir.z, w.dir.x) * 180) / Math.PI;
  const x = w.a.x + w.dir.x * from;
  const z = w.a.z + w.dir.z * from;
  const width = to - from;
  // Local axes: along the wall, and into the room (+y).
  return (
    <g transform={`translate(${x} ${z}) rotate(${angle})`} style={{ stroke: "var(--plan-line)", fill: "none" }} strokeWidth={0.025}>
      <rect x={0} y={-t - 0.01} width={width} height={t + 0.02} style={{ fill: "var(--plan-floor)" }} stroke="none" />
      {kind === "door" && <path d={`M0 0V${width}A${width} ${width} 0 0 0 ${width} 0`} />}
      {kind === "window" && <path d={`M0 ${-t}H${width}M0 0H${width}M0 ${-t / 2}H${width}`} />}
      {kind === "storefront" && <path d={`M0 ${-t / 2}H${width}`} strokeWidth={0.06} />}
      {kind === "passage" && <path d={`M0 ${-t}V0M${width} ${-t}V0`} />}
    </g>
  );
}

export function PlanObject({ o, selected, flagged }: { o: Layout["objects"][number]; selected?: boolean; flagged?: boolean }) {
  const it = CATALOG[o.item];
  if (!it) return null;
  const faint = it.mount === "ceiling" || it.flat;
  const stroke = flagged ? "var(--plan-bad)" : selected ? "var(--plan-on)" : "var(--plan-object-line)";
  return (
    <g transform={`translate(${o.x} ${o.z}) rotate(${(-o.rot * 180) / Math.PI})`}>
      <rect x={-o.w / 2} y={-o.d / 2} width={o.w} height={o.d} rx={it.id.startsWith("chair") || it.id === "plant" ? 0.12 : 0.02} style={{ fill: faint ? "transparent" : "var(--plan-object)", stroke }} strokeWidth={selected || flagged ? 0.045 : 0.018} strokeDasharray={faint ? "0.08 0.06" : undefined} />
      {/* A tick on the front edge shows which way it faces. */}
      {!faint && it.mount !== "surface" && o.d > 0.3 && <path d={`M${-o.w * 0.12} ${o.d / 2 - 0.06}H${o.w * 0.12}`} style={{ stroke }} strokeWidth={0.02} />}
    </g>
  );
}

/** Floor-plan drawing used wherever a property has no photo: it is real information, not decoration. */
export const PlanThumb = memo(function PlanThumb({ layout, className, objects = true }: { layout: Layout | undefined; className?: string; objects?: boolean }) {
  const walls = useMemo(() => (layout ? buildWalls(layout) : []), [layout]);
  if (!layout?.rooms.length)
    return (
      <div className={cn("plan-blue grid place-items-center text-center text-xs text-white/70", className)}>
        <span>No plan or photo yet</span>
      </div>
    );
  const b = layoutBounds(layout.rooms);
  const m = 0.7;
  return (
    <svg viewBox={`${b.minX - m} ${b.minZ - m} ${b.w + 2 * m} ${b.d + 2 * m}`} preserveAspectRatio="xMidYMid meet" className={cn("plan-blue block", className)} role="img" aria-label={`Floor plan, ${b.w.toFixed(1)} by ${b.d.toFixed(1)} metres overall`}>
      <PlanBase layout={layout} walls={walls} />
      {objects && layout.objects.filter((o) => CATALOG[o.item]?.mount === "floor").map((o) => <PlanObject key={o.id} o={o} />)}
    </svg>
  );
});
