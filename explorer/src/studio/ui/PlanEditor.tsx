"use client";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/controls";
import { clamp, cn, round } from "@/lib/utils";
import { useMediaUrl } from "@/store/media";
import { makeRoom } from "../core/build";
import { CATALOG } from "../core/catalog";
import { buildWalls, edges, footprint, inPoly, isSimple, layoutBounds, nearestWall, orient, projectOnSegment, signedArea } from "../core/geometry";
import type { Opening, Pt, Room } from "../core/types";
import { snapToGrid, useEditor } from "../editor-store";
import { isWallItem, placeOnWall, snapToWalls } from "../scene/drag";
import { PlanBase, PlanObject } from "./plan-svg";

/** Openings follow their physical position when corners are added or removed. */
function rebind(room: Room, points: Pt[], openings: Opening[]): Opening[] {
  const before = edges(room.points);
  const after = edges(points);
  return openings.map((o) => {
    if (o.roomId !== room.id || !before[o.wall]) return o;
    const e = before[o.wall];
    const p = { x: e.a.x + e.dir.x * o.offset, z: e.a.z + e.dir.z * o.offset };
    let best = { wall: 0, offset: 0, d: Infinity };
    after.forEach((f, wall) => {
      const q = projectOnSegment(p, f.a, f.b);
      const dist = Math.hypot(q.x - p.x, q.z - p.z);
      if (dist < best.d - 1e-6) best = { wall, offset: q.t * f.len, d: dist };
    });
    return { ...o, wall: best.wall, offset: best.offset };
  });
}

export function PlanEditor({ flagged }: { flagged: Set<string> }) {
  const layout = useEditor((s) => s.layout);
  const selection = useEditor((s) => s.selection);
  const tool = useEditor((s) => s.tool);
  const furnished = useEditor((s) => s.furnished);
  const frameTick = useEditor((s) => s.frameTick);
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 600 });
  /** Top-left corner in metres, and pixels per metre. */
  const [view, setView] = useState<{ x: number; z: number; k: number } | null>(null);
  const [draft, setDraft] = useState<Pt[]>([]);
  const [hover, setHover] = useState<Pt | null>(null);
  const [realLength, setRealLength] = useState(3);

  const walls = useMemo(() => buildWalls(layout), [layout]);
  const room = selection?.type === "room" ? layout.rooms.find((r) => r.id === selection.id) : undefined;
  const { plan } = layout;
  const planUrl = useMediaUrl(plan?.mediaId);
  const [img, setImg] = useState<{ url: string; w: number; h: number } | null>(null);
  useEffect(() => {
    if (!planUrl) return;
    const i = new Image();
    i.onload = () => setImg({ url: planUrl, w: i.naturalWidth, h: i.naturalHeight });
    i.src = planUrl;
  }, [planUrl]);

  // Fit the drawing when the panel size is first known and whenever framing is requested.
  const fitted = useRef("");
  useEffect(() => {
    const el = box.current!;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setSize({ w, h });
      const key = `${useEditor.getState().frameTick}`;
      if (fitted.current === key || !w) return;
      fitted.current = key;
      const l = useEditor.getState().layout;
      const b = l.rooms.length || !l.plan ? layoutBounds(l.rooms) : { minX: l.plan.x, minZ: l.plan.z, w: 10, d: 8, cx: l.plan.x + 5, cz: l.plan.z + 4 };
      const k = Math.min((w - 90) / b.w, (h - 90) / b.d, 160);
      setView({ k, x: b.cx - w / 2 / k, z: b.cz - h / 2 / k });
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();
    return () => ro.disconnect();
  }, [frameTick]);

  // React attaches wheel listeners as passive; zooming must be able to stop page scroll.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      const [px, py] = [e.clientX - r.left, e.clientY - r.top];
      setView((v) => {
        if (!v) return v;
        const k = clamp(v.k * Math.exp(-e.deltaY * 0.0014), 12, 500);
        return { k, x: v.x + px / v.k - px / k, z: v.z + py / v.k - py / k };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const v = view ?? { x: -1, z: -1, k: 60 };
  const px = (n: number) => n / v.k;
  const toPlan = (e: { clientX: number; clientY: number }): Pt => {
    const r = svg.current!.getBoundingClientRect();
    return { x: v.x + (e.clientX - r.left) / v.k, z: v.z + (e.clientY - r.top) / v.k };
  };
  const grid = (p: Pt): Pt => ({ x: snapToGrid(p.x, true), z: snapToGrid(p.z, true) });
  /** 5 cm grid, plus magnetic alignment with other corners so walls come out straight. */
  const align = (p: Pt, others: Pt[]): Pt => {
    const g = grid(p);
    const t = px(9);
    const near = (key: "x" | "z") => others.map((o) => o[key]).sort((a, b) => Math.abs(a - p[key]) - Math.abs(b - p[key]))[0];
    const [nx, nz] = [near("x"), near("z")];
    return { x: nx !== undefined && Math.abs(nx - p.x) < t ? nx : g.x, z: nz !== undefined && Math.abs(nz - p.z) < t ? nz : g.z };
  };

  const drag = (e: RPE, onMove: (p: Pt, ev: PointerEvent) => void, onEnd?: (moved: boolean) => void) => {
    e.stopPropagation();
    const [sx, sy] = [e.clientX, e.clientY];
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 3) return;
      moved = true;
      onMove(toPlan(ev), ev);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      onEnd?.(moved);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  const { begin, set, apply, ui, moveObject } = useEditor.getState();
  /** Undo point on the first real movement only, so a plain click never fills the history. */
  const once = () => {
    let done = false;
    return () => {
      if (!done) begin();
      done = true;
    };
  };

  function finish() {
    const pts = orient(draft);
    if (!isSimple(pts)) {
      toast.error(draft.length < 3 ? "Click at least three corners." : "The walls cross each other. Undo the last corner with Backspace.");
      return;
    }
    const n = layout.rooms.length;
    const like = layout.rooms[0];
    const r = makeRoom(n ? `Room ${n + 1}` : "Main room", pts, like ? { height: like.height, wallThickness: like.wallThickness, floor: like.floor, walls: like.walls } : {});
    apply((l) => ({ ...l, rooms: [...l.rooms, r] }));
    ui({ selection: { type: "room", id: r.id }, tool: "select" });
    setDraft([]);
  }

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input,textarea,select")) return;
      if (tool === "select") return;
      if (e.key === "Escape") {
        setDraft([]);
        useEditor.getState().ui({ tool: "select" });
      }
      if (e.key === "Backspace") setDraft((d) => d.slice(0, -1));
      if (e.key === "Enter" && tool === "draw-room") finish();
    };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  });

  const canvasDown = (e: RPE) => {
    if (e.button === 2) return;
    const p = toPlan(e);
    if (tool === "draw-room" && e.button === 0) {
      const q = align(p, [...draft, ...layout.rooms.flatMap((r) => r.points)]);
      if (draft.length >= 3 && Math.hypot(q.x - draft[0].x, q.z - draft[0].z) < px(14)) return finish();
      setDraft([...draft, q]);
      return;
    }
    if (tool === "calibrate" && e.button === 0) {
      setDraft((d) => (d.length >= 2 ? [p] : [...d, p]));
      return;
    }
    const from = { ...v };
    const [sx, sy] = [e.clientX, e.clientY];
    drag(
      e,
      (_, ev) => setView({ k: from.k, x: from.x - (ev.clientX - sx) / from.k, z: from.z - (ev.clientY - sy) / from.k }),
      (moved) => {
        if (moved) return;
        const hit = layout.rooms.find((r) => inPoly(p, r.points));
        ui({ selection: hit ? { type: "room", id: hit.id } : null, ...(hit ? { panel: "space" as const } : {}) });
      },
    );
  };

  const objectDown = (e: RPE, id: string) => {
    if (tool !== "select" || e.button !== 0) return;
    ui({ selection: { type: "object", id } });
    const o = layout.objects.find((x) => x.id === id)!;
    if (o.locked) return e.stopPropagation();
    const s = toPlan(e);
    const mark = once();
    drag(e, (p) => {
      mark();
      const st = useEditor.getState();
      const cur = st.layout.objects.find((x) => x.id === id);
      if (!cur) return;
      const to = { x: snapToGrid(o.x + p.x - s.x, st.snap), z: snapToGrid(o.z + p.z - s.z, st.snap) };
      if (isWallItem(o.item)) {
        const w = nearestWall(walls, to);
        if (w) moveObject(id, placeOnWall({ wall: w.wall, along: w.along, y: 0 }, cur, st.snap, cur.y), false);
      } else moveObject(id, st.snap && CATALOG[o.item]?.mount === "floor" ? snapToWalls({ ...cur, ...to }, walls) : to, false);
    });
  };
  const cornerDown = (e: RPE, r: Room, i: number) => {
    const others = layout.rooms.flatMap((x) => x.points.filter((_, j) => x.id !== r.id || j !== i));
    const mark = once();
    drag(e, (p) => {
      const q = align(p, others);
      const pts = r.points.map((o, j) => (j === i ? q : o));
      if (!isSimple(pts) || signedArea(pts) <= 0) return;
      mark();
      set((l) => ({ ...l, rooms: l.rooms.map((x) => (x.id === r.id ? { ...x, points: pts } : x)) }));
    });
  };
  const insertCorner = (e: RPE, r: Room, i: number) => {
    e.stopPropagation();
    const a = r.points[i];
    const b = r.points[(i + 1) % r.points.length];
    const mid = { x: round((a.x + b.x) / 2), z: round((a.z + b.z) / 2) };
    const pts = [...r.points.slice(0, i + 1), mid, ...r.points.slice(i + 1)];
    apply((l) => ({ ...l, rooms: l.rooms.map((x) => (x.id === r.id ? { ...x, points: pts, accents: undefined } : x)), openings: rebind(r, pts, l.openings) }));
    // Keep dragging the corner that was just created.
    drag(e, (p) => {
      const moved = pts.map((o, j) => (j === i + 1 ? align(p, pts.filter((_, k) => k !== j)) : o));
      if (isSimple(moved) && signedArea(moved) > 0) set((l) => ({ ...l, rooms: l.rooms.map((x) => (x.id === r.id ? { ...x, points: moved } : x)) }));
    });
  };
  const removeCorner = (r: Room, i: number) => {
    const pts = r.points.filter((_, j) => j !== i);
    if (!isSimple(pts)) return void toast("A room needs at least three corners.");
    apply((l) => ({ ...l, rooms: l.rooms.map((x) => (x.id === r.id ? { ...x, points: pts, accents: undefined } : x)), openings: rebind(r, pts, l.openings) }));
  };
  const openingDown = (e: RPE, o: Opening) => {
    if (tool !== "select" || e.button !== 0) return;
    ui({ selection: { type: "opening", id: o.id }, panel: "space" });
    const r = layout.rooms.find((x) => x.id === o.roomId)!;
    const mark = once();
    drag(e, (p) => {
      let best = { wall: o.wall, offset: 0, d: Infinity };
      edges(r.points).forEach((f, wall) => {
        const q = projectOnSegment(p, f.a, f.b);
        const dist = Math.hypot(q.x - p.x, q.z - p.z);
        if (dist < best.d && f.len > 0.5) best = { wall, offset: snapToGrid(q.t * f.len, true), d: dist };
      });
      mark();
      set((l) => ({ ...l, openings: l.openings.map((x) => (x.id === o.id ? { ...x, wall: best.wall, offset: best.offset } : x)) }));
    });
  };

  const applyScale = () => {
    if (!plan || draft.length < 2) return;
    const len = Math.hypot(draft[1].x - draft[0].x, draft[1].z - draft[0].z);
    if (len < 0.01) return;
    const k = realLength / len;
    // Scale around the first point, so what you clicked stays put.
    useEditor.getState().setPlan({ ...plan, scale: plan.scale * k, x: draft[0].x - (draft[0].x - plan.x) * k, z: draft[0].z - (draft[0].z - plan.z) * k });
    setDraft([]);
    ui({ tool: "select" });
    toast.success("Plan scaled. You can now trace the rooms at real size.");
  };

  const cursor = tool === "draw-room" && hover ? align(hover, [...draft, ...layout.rooms.flatMap((r) => r.points)]) : hover;
  const fs = px(12);
  const trace = tool !== "select" && cursor ? [...draft, ...(tool === "calibrate" && draft.length > 1 ? [] : [cursor])] : draft;

  return (
    <div ref={box} className="plan-paper absolute inset-0 overflow-hidden bg-bg">
      <svg
        ref={svg}
        role="application"
        aria-label="2D plan editor"
        className={cn("size-full touch-none select-none", tool === "select" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair")}
        viewBox={`${v.x} ${v.z} ${size.w / v.k} ${size.h / v.k}`}
        onPointerDown={canvasDown}
        onPointerMove={(e) => tool !== "select" && setHover(toPlan(e))}
      >
        <defs>
          <pattern id="g1" width={1} height={1} patternUnits="userSpaceOnUse">
            <path d="M1 0H0V1" fill="none" stroke="var(--line)" strokeWidth={px(1)} />
          </pattern>
        </defs>
        <rect x={v.x} y={v.z} width={size.w / v.k} height={size.h / v.k} fill="url(#g1)" />
        <PlanBase layout={layout} walls={walls} selectedRoom={room?.id} />
        {plan?.visible && img && <image href={img.url} x={plan.x} y={plan.z} width={img.w * plan.scale} height={img.h * plan.scale} opacity={plan.opacity} preserveAspectRatio="none" pointerEvents="none" />}

        {furnished &&
          [...layout.objects]
            .sort((a, b) => Number(CATALOG[a.item]?.mount !== "floor") - Number(CATALOG[b.item]?.mount !== "floor") || Number(!CATALOG[a.item]?.flat) - Number(!CATALOG[b.item]?.flat))
            .filter((o) => CATALOG[o.item]?.mount !== "ceiling" || selection?.id === o.id)
            .map((o) => (
              <g key={o.id} onPointerDown={(e) => objectDown(e, o.id)} className={tool === "select" ? "cursor-move" : ""}>
                <PlanObject o={o} selected={selection?.id === o.id} flagged={flagged.has(o.id)} />
              </g>
            ))}

        {walls.flatMap((w) =>
          w.holes.filter((h) => h.own).map((h) => {
            const t = w.shared ? w.thickness * 2 : w.thickness;
            const on = selection?.id === h.opening.id;
            const m = (h.from + h.to) / 2;
            const q = footprint({ x: w.a.x + w.dir.x * m - (w.n.x * t) / 2, z: w.a.z + w.dir.z * m - (w.n.z * t) / 2, rot: Math.atan2(w.n.x, w.n.z), w: h.to - h.from, d: Math.max(t, px(16)) });
            return <path key={h.opening.id} d={`M${q.map((p) => `${p.x} ${p.z}`).join("L")}Z`} fill={on ? "var(--plan-on)" : "transparent"} fillOpacity={0.35} className={tool === "select" ? "cursor-pointer" : ""} onPointerDown={(e) => openingDown(e, h.opening)} />;
          }),
        )}

        {/* Wall lengths */}
        {walls.filter((w) => w.len * v.k > 46 && (!room || w.room.id === room.id)).map((w) => {
          const out = (w.shared && !room ? -1 : 1) * (w.thickness + px(13));
          let a = (Math.atan2(w.dir.z, w.dir.x) * 180) / Math.PI;
          if (a > 90.1 || a <= -89.9) a += 180;
          return (
            <text key={`${w.room.id}${w.index}`} transform={`translate(${(w.a.x + w.b.x) / 2 - w.n.x * out} ${(w.a.z + w.b.z) / 2 - w.n.z * out}) rotate(${a})`} fontSize={fs} textAnchor="middle" dominantBaseline="central" className="pointer-events-none fill-ink font-mono" stroke="var(--bg)" strokeWidth={px(4)} paintOrder="stroke">
              {w.len.toFixed(2)}
            </text>
          );
        })}

        {/* Corner handles */}
        {room && tool === "select" &&
          edges(room.points).map((e, i) => (
            <g key={i}>
              {e.len * v.k > 60 && (
                <circle cx={(e.a.x + e.b.x) / 2} cy={(e.a.z + e.b.z) / 2} r={px(5)} fill="var(--panel)" stroke="var(--plan-on)" strokeWidth={px(1.5)} strokeDasharray={`${px(2)} ${px(2)}`} className="cursor-copy" onPointerDown={(ev) => ev.button === 0 && insertCorner(ev, room, i)}>
                  <title>Drag to add a corner</title>
                </circle>
              )}
              <rect data-corner={i} x={e.a.x - px(6)} y={e.a.z - px(6)} width={px(12)} height={px(12)} fill="var(--plan-on)" stroke="var(--panel)" strokeWidth={px(2)} className="cursor-move" onPointerDown={(ev) => ev.button === 0 && cornerDown(ev, room, i)} onDoubleClick={() => removeCorner(room, i)}>
                <title>Drag to move, double-click to remove</title>
              </rect>
            </g>
          ))}

        {/* Drawing in progress */}
        {trace.length > 0 && tool !== "select" && (
          <g pointerEvents="none">
            <polyline points={trace.map((p) => `${p.x},${p.z}`).join(" ")} fill={tool === "draw-room" ? "var(--plan-on)" : "none"} fillOpacity={0.12} stroke="var(--plan-on)" strokeWidth={px(2)} />
            {trace.slice(1).map((p, i) => {
              const q = trace[i];
              const len = Math.hypot(p.x - q.x, p.z - q.z);
              return len > 0.05 && tool === "draw-room" ? (
                <text key={i} x={(p.x + q.x) / 2} y={(p.z + q.z) / 2 - px(10)} fontSize={fs} textAnchor="middle" className="fill-ink font-mono" stroke="var(--bg)" strokeWidth={px(4)} paintOrder="stroke">{len.toFixed(2)}</text>
              ) : null;
            })}
            {draft.map((p, i) => <circle key={i} cx={p.x} cy={p.z} r={px(i ? 4 : 6)} fill="var(--plan-on)" />)}
          </g>
        )}
      </svg>

      {tool !== "select" && (
        <div className="absolute top-3 left-1/2 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-lg border border-line-strong bg-panel px-3 py-2 text-sm">
          {tool === "draw-room" ? (
            <>
              <span>{draft.length < 3 ? "Click each corner of the room in order." : "Click the first corner to close the room."}</span>
              <Button size="sm" variant="primary" disabled={draft.length < 3} onClick={finish}>Close room</Button>
            </>
          ) : draft.length < 2 ? (
            <span>Click both ends of something whose real length you know, such as a wall.</span>
          ) : (
            <>
              <span>Its real length is</span>
              <NumberInput label="Real length" className="w-24" value={realLength} min={0.1} max={100} step={0.1} unit="m" onCommit={setRealLength} />
              <Button size="sm" variant="primary" onClick={applyScale}>Set scale</Button>
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => { setDraft([]); ui({ tool: "select" }); }}>Cancel</Button>
        </div>
      )}
    </div>
  );
}
