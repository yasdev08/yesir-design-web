"use client";
import { create } from "zustand";
import { clamp, round, uid } from "@/lib/utils";
import { CATALOG } from "./core/catalog";
import { DEFAULT_ENV, dropPoint } from "./core/build";
import { footprint, inPoly, roomAt } from "./core/geometry";
import type { Environment, Layout, Opening, PlacedObject, PlanImage, Pt, Room } from "./core/types";

export type CameraMode = "orbit" | "top" | "walk";
export type WallMode = "auto" | "low" | "full";
export type Selection = { type: "object" | "room" | "opening"; id: string } | null;
export type Tool = "select" | "draw-room" | "calibrate";
export type Panel = "space" | "library" | "light" | "check";

interface EditorState {
  propertyId: string | null;
  layout: Layout;
  past: Layout[];
  future: Layout[];
  selection: Selection;
  view: "3d" | "plan";
  camera: CameraMode;
  walls: WallMode;
  furnished: boolean;
  ceiling: boolean;
  measures: boolean;
  snap: boolean;
  tool: Tool;
  panel: Panel;
  /** Catalog id being dragged from the library. */
  dragItem: string | null;
  /** True while something is being dragged, which freezes the camera. */
  busy: boolean;
  /** Bumped to ask the scene to frame the whole space again. */
  frameTick: number;

  open: (id: string, l: Layout | undefined) => void;
  ui: (p: Partial<Pick<EditorState, "selection" | "view" | "camera" | "walls" | "furnished" | "ceiling" | "measures" | "snap" | "tool" | "panel" | "dragItem" | "busy">>) => void;
  /** Save an undo point; follow with one or more `set` calls (used for drags and sliders). */
  begin: () => void;
  set: (fn: (l: Layout) => Layout) => void;
  /** begin + set. */
  apply: (fn: (l: Layout) => Layout) => void;
  undo: () => void;
  redo: () => void;

  addObject: (item: string, at?: Pt, extra?: Partial<PlacedObject>) => string | null;
  patchObject: (id: string, p: Partial<PlacedObject>, commit?: boolean) => void;
  /** Move or turn an object together with whatever stands on it. */
  moveObject: (id: string, to: Partial<Pick<PlacedObject, "x" | "z" | "y" | "rot">>, commit?: boolean) => void;
  duplicate: (id: string) => void;
  remove: (sel: Selection) => void;
  patchRoom: (id: string, p: Partial<Room>, commit?: boolean) => void;
  patchOpening: (id: string, p: Partial<Opening>, commit?: boolean) => void;
  setEnv: (p: Partial<Environment>) => void;
  setPlan: (p: PlanImage | undefined) => void;
  frame: () => void;
}

const EMPTY: Layout = { rooms: [], openings: [], objects: [], env: DEFAULT_ENV };
const mountOf = (o: PlacedObject) => CATALOG[o.item]?.mount;

/** Put surface pieces on what is under them, and ceiling pieces under the ceiling. Keeps identity when nothing moved. */
export function settle(l: Layout): Layout {
  let changed = false;
  const tops = l.objects.filter((o) => CATALOG[o.item]?.surface);
  const objects = l.objects.map((o) => {
    const mount = mountOf(o);
    let y = o.y;
    if (mount === "surface") {
      const under = tops.filter((t) => t.id !== o.id && inPoly(o, footprint(t))).sort((a, b) => b.y + b.h - (a.y + a.h))[0];
      y = under ? under.y + under.h : 0;
    } else if (mount === "ceiling") {
      const room = roomAt(l.rooms, o) ?? l.rooms[0];
      y = (room?.height ?? 2.8) - o.h - (CATALOG[o.item].base ?? 0);
    } else if (mount === "floor") y = 0;
    if (Math.abs(y - o.y) < 1e-4) return o;
    changed = true;
    return { ...o, y };
  });
  return changed ? { ...l, objects } : l;
}

const riders = (l: Layout, base: PlacedObject) =>
  CATALOG[base.item]?.surface ? l.objects.filter((o) => mountOf(o) === "surface" && Math.abs(o.y - (base.y + base.h)) < 0.02 && inPoly(o, footprint(base))) : [];

const LIMIT = 80;

export const useEditor = create<EditorState>()((set, get) => ({
  propertyId: null,
  layout: EMPTY,
  past: [],
  future: [],
  selection: null,
  view: "3d",
  camera: "orbit",
  walls: "auto",
  furnished: true,
  ceiling: false,
  measures: true,
  snap: true,
  tool: "select",
  panel: "space",
  dragItem: null,
  busy: false,
  frameTick: 0,

  open: (id, l) => set((s) => ({ propertyId: id, layout: l ? settle(l) : EMPTY, past: [], future: [], selection: null, tool: "select", view: "3d", camera: "orbit", busy: false, furnished: true, frameTick: s.frameTick + 1 })),
  ui: (p) => set(p),
  begin: () => set((s) => ({ past: [...s.past.slice(-LIMIT + 1), s.layout], future: [] })),
  set: (fn) => set((s) => ({ layout: settle(fn(s.layout)) })),
  apply: (fn) => {
    get().begin();
    get().set(fn);
  },
  undo: () =>
    set((s) => (s.past.length ? { layout: s.past[s.past.length - 1], past: s.past.slice(0, -1), future: [s.layout, ...s.future], selection: keep(s.selection, s.past[s.past.length - 1]) } : s)),
  redo: () => set((s) => (s.future.length ? { layout: s.future[0], future: s.future.slice(1), past: [...s.past, s.layout], selection: keep(s.selection, s.future[0]) } : s)),

  addObject: (item, at, extra) => {
    const it = CATALOG[item];
    const { layout } = get();
    if (!it || !layout.rooms.length) return null;
    const p = at ?? dropPoint(layout, get().selection?.type === "room" ? get().selection!.id : null);
    const [w, h, d] = it.size;
    const id = uid("o");
    const obj: PlacedObject = { id, item, x: round(p.x), z: round(p.z), y: it.mount === "wall" ? (it.base ?? 1.4) : 0, rot: 0, w, h, d, ...(it.text ? { text: it.text } : {}), ...extra };
    get().apply((l) => ({ ...l, objects: [...l.objects, obj] }));
    set({ selection: { type: "object", id }, furnished: true });
    return id;
  },
  patchObject: (id, p, commit = true) => (commit ? get().apply : get().set)((l) => ({ ...l, objects: l.objects.map((o) => (o.id === id ? { ...o, ...p } : o)) })),
  moveObject: (id, to, commit = true) =>
    (commit ? get().apply : get().set)((l) => {
      const base = l.objects.find((o) => o.id === id);
      if (!base) return l;
      const next = { ...base, ...to };
      const on = new Set(riders(l, base).map((o) => o.id));
      const turn = next.rot - base.rot;
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      return {
        ...l,
        objects: l.objects.map((o) => {
          if (o.id === id) return next;
          if (!on.has(o.id)) return o;
          const [dx, dz] = [o.x - base.x, o.z - base.z];
          return { ...o, x: next.x + dx * c + dz * s, z: next.z - dx * s + dz * c, rot: o.rot + turn };
        }),
      };
    }),
  duplicate: (id) => {
    const { layout } = get();
    const o = layout.objects.find((x) => x.id === id);
    if (!o) return;
    const copy = uid("o");
    // Step sideways along the object's own width, towards wherever there is room.
    const step = o.w + 0.05;
    const dir = [1, -1].find((k) => roomAt(layout.rooms, { x: o.x + Math.cos(o.rot) * step * k, z: o.z - Math.sin(o.rot) * step * k })) ?? 1;
    const [dx, dz] = [Math.cos(o.rot) * step * dir, -Math.sin(o.rot) * step * dir];
    get().apply((l) => ({
      ...l,
      objects: [...l.objects, { ...o, id: copy, x: o.x + dx, z: o.z + dz, locked: false }, ...riders(l, o).map((r) => ({ ...r, id: uid("o"), x: r.x + dx, z: r.z + dz }))],
    }));
    set({ selection: { type: "object", id: copy } });
  },
  remove: (sel) => {
    if (!sel) return;
    get().apply((l) =>
      sel.type === "object"
        ? { ...l, objects: l.objects.filter((o) => o.id !== sel.id) }
        : sel.type === "opening"
          ? { ...l, openings: l.openings.filter((o) => o.id !== sel.id) }
          : {
              ...l,
              rooms: l.rooms.filter((r) => r.id !== sel.id),
              openings: l.openings.filter((o) => o.roomId !== sel.id),
              objects: l.objects.filter((o) => {
                const r = l.rooms.find((x) => x.id === sel.id);
                return !r || !inPoly(o, r.points);
              }),
            },
    );
    set({ selection: null });
  },
  patchRoom: (id, p, commit = true) => (commit ? get().apply : get().set)((l) => ({ ...l, rooms: l.rooms.map((r) => (r.id === id ? { ...r, ...p } : r)) })),
  patchOpening: (id, p, commit = true) => (commit ? get().apply : get().set)((l) => ({ ...l, openings: l.openings.map((o) => (o.id === id ? { ...o, ...p } : o)) })),
  setEnv: (p) => set((s) => ({ layout: { ...s.layout, env: { ...s.layout.env, ...p, hour: clamp(p.hour ?? s.layout.env.hour, 6, 20) } } })),
  setPlan: (plan) => set((s) => ({ layout: { ...s.layout, plan } })),
  frame: () => set((s) => ({ frameTick: s.frameTick + 1 })),
}));

function keep(sel: Selection, l: Layout): Selection {
  if (!sel) return null;
  const list: { id: string }[] = sel.type === "object" ? l.objects : sel.type === "room" ? l.rooms : l.openings;
  return list.some((x) => x.id === sel.id) ? sel : null;
}

/** Snap a dragged floor object: back against a nearby wall, otherwise a 5 cm grid. */
export function snapToGrid(v: number, on: boolean) {
  return on ? round(Math.round(v / 0.05) * 0.05) : round(v);
}
