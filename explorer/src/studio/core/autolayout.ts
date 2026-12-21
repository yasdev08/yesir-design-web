import { uid } from "@/lib/utils";
import { CATALOG } from "./catalog";
import { doorZones, findIssues, reachability } from "./analysis";
import { bounds, buildWalls, footprint, inPoly, overlap, quadInPoly, rotate, type WallInfo } from "./geometry";
import type { Layout, PlacedObject, Pt, Room } from "./types";

/**
 * Arranges the YESIR DESIGN STUDIO programme in any set of rooms.
 *
 * Each zone is a module: furniture plus the free floor needed to use it. Modules are tried in
 * order of importance, largest variant first, in every position along the walls (or on a grid for
 * free-standing ones). A position counts only if it fits the outline, keeps doors clear, and leaves
 * a walkable path to everything placed so far. Whatever doesn't fit is reported, not squeezed in.
 */

type Part = [item: string, x: number, z: number, rotDeg?: number, extra?: Partial<PlacedObject>];
interface Variant {
  /** Footprint of the module; its back edge sits on the wall at z = 0. */
  w: number;
  d: number;
  /** Clear floor kept in front of it. */
  front: number;
  parts: Part[];
  tall?: boolean;
}
interface Module {
  id: string;
  label: string;
  free?: boolean;
  variants: Variant[];
  score: (c: Candidate, ctx: Ctx) => number;
}
interface Candidate {
  x: number;
  z: number;
  rot: number;
  room: Room;
  wall?: WallInfo;
}
interface Ctx {
  entrance: Pt | null;
  windows: Pt[];
  dist: (c: Candidate, p: Pt | null) => number;
  nearWindow: (c: Candidate) => number;
  mainRoom: Room;
}

const station = (screen: string, w: number): Part[] => [
  ["desk", 0, 0.32],
  [screen, 0, 0.18],
  ["pc", w / 2 - 0.14, 0.3],
  ["chair-task", 0, 0.88, 180],
];

const MODULES: Module[] = [
  {
    id: "reception",
    label: "Reception desk",
    variants: [
      { w: 1.8, d: 1.75, front: 0.9, tall: true, parts: [["reception", 0, 1.4], ["chair-task", 0, 0.62], ["laptop", 0.35, 1.36, 180], ["sign-letters", 0, 0.04]] },
      { w: 1.4, d: 1.55, front: 0.8, tall: true, parts: [["reception", 0, 1.25, 0, { w: 1.25, d: 0.55 }], ["chair-task", 0, 0.55], ["laptop", 0.25, 1.22, 180], ["sign-letters", 0, 0.04, 0, { w: 1.2, h: 0.21 }]] },
      { w: 1.4, d: 1.55, front: 0.7, parts: [["reception", 0, 1.25, 0, { w: 1.25, d: 0.55 }], ["chair-task", 0, 0.55], ["laptop", 0.25, 1.22, 180]] },
    ],
    // Face the entrance, close to it.
    score: (c, x) => -x.dist(c, x.entrance) * 1.2 + (c.room === x.mainRoom ? 2 : 0),
  },
  {
    id: "design",
    label: "Graphic design station",
    variants: [
      { w: 1.75, d: 1.25, front: 0.45, parts: [["desk-design", 0, 0.4], ["monitor-pro", -0.33, 0.2, 6], ["monitor-pro", 0.33, 0.2, -6], ["tablet", 0, 0.58], ["pc", 0.67, 0.42], ["desk-lamp", -0.7, 0.3], ["chair-task", 0, 1, 180]] },
      { w: 1.45, d: 1.2, front: 0.4, parts: [["desk-design", 0, 0.36, 0, { w: 1.4, d: 0.7 }], ["monitor-pro", -0.1, 0.18], ["tablet", -0.1, 0.52], ["pc", 0.55, 0.36], ["chair-task", 0, 0.95, 180]] },
    ],
    score: (c, x) => -x.nearWindow(c) + x.dist(c, x.entrance) * 0.4,
  },
  {
    id: "station-1",
    label: "Workstation 1",
    variants: [
      { w: 1.25, d: 1.15, front: 0.4, parts: station("monitor", 1.2) },
      { w: 1.05, d: 1.1, front: 0.35, parts: [["desk", 0, 0.32, 0, { w: 1 }], ["monitor", -0.08, 0.18], ["pc", 0.36, 0.3], ["chair-task", 0, 0.86, 180]] },
    ],
    score: (c, x) => -x.nearWindow(c) * 0.7 + x.dist(c, x.entrance) * 0.4,
  },
  {
    id: "station-2",
    label: "Workstation 2",
    variants: [
      { w: 1.25, d: 1.15, front: 0.4, parts: station("monitor", 1.2) },
      { w: 1.05, d: 1.1, front: 0.35, parts: [["desk", 0, 0.32, 0, { w: 1 }], ["monitor", -0.08, 0.18], ["pc", 0.36, 0.3], ["chair-task", 0, 0.86, 180]] },
    ],
    score: (c, x) => -x.nearWindow(c) * 0.7 + x.dist(c, x.entrance) * 0.4,
  },
  {
    id: "storage",
    label: "Storage",
    variants: [
      { w: 1.85, d: 0.47, front: 0.6, tall: true, parts: [["cabinet", -0.46, 0.235], ["shelf", 0.46, 0.185]] },
      { w: 0.92, d: 0.47, front: 0.6, tall: true, parts: [["cabinet", 0, 0.235]] },
    ],
    score: (c, x) => x.dist(c, x.entrance) * 0.8 + x.nearWindow(c) * 0.4,
  },
  {
    id: "meeting",
    label: "Meeting table",
    free: true,
    variants: [
      { w: 1.6, d: 2.0, front: 0, parts: [["table-meeting", 0, 1], ["chair-visitor", -0.35, 0.32], ["chair-visitor", 0.35, 0.32], ["chair-visitor", -0.35, 1.68, 180], ["chair-visitor", 0.35, 1.68, 180]] },
      { w: 1.1, d: 1.8, front: 0, parts: [["table-round", 0, 0.9], ["chair-visitor", 0, 0.28], ["chair-visitor", 0, 1.52, 180]] },
      { w: 0.8, d: 1.55, front: 0, parts: [["table-round", 0, 0.78, 0, { w: 0.7, d: 0.7 }], ["chair-visitor", 0, 0.27], ["chair-visitor", 0, 1.28, 180]] },
    ],
    score: (c, x) => -Math.abs(x.dist(c, x.entrance) - 3) * 0.8,
  },
  {
    id: "waiting",
    label: "Waiting seats",
    variants: [
      { w: 1.55, d: 0.82, front: 0.55, parts: [["sofa", 0, 0.41]] },
      { w: 1.1, d: 0.55, front: 0.5, parts: [["chair-visitor", -0.28, 0.27], ["chair-visitor", 0.28, 0.27]] },
    ],
    score: (c, x) => -x.dist(c, x.entrance),
  },
  {
    id: "photo",
    label: "Product photo corner",
    variants: [
      { w: 1.9, d: 1.5, front: 0.7, tall: true, parts: [["backdrop", 0, 0.68], ["product-table", 0, 0.75], ["softbox", -0.68, 1.15, 145], ["softbox", 0.68, 1.15, -145]] },
      { w: 1.35, d: 1.15, front: 0.6, tall: true, parts: [["backdrop", 0, 0.5, 0, { w: 1.1, d: 0.95 }], ["product-table", -0.1, 0.55, 0, { w: 0.65 }], ["softbox", 0.5, 0.85, -140, { w: 0.42, d: 0.42 }]] },
    ],
    // Daylight spoils product shots: keep away from windows.
    score: (c, x) => x.nearWindow(c) + x.dist(c, x.entrance) * 0.3,
  },
  {
    id: "signage",
    label: "Signage samples",
    variants: [
      { w: 1.5, d: 0.4, front: 0.6, tall: true, parts: [["sample-board", 0, 0.03, 0, { y: 1.15 }], ["plinth", -0.48, 0.22, 0, { h: 0.6 }], ["marquee-letter", -0.48, 0.22, 0, { w: 0.36, h: 0.45, text: "Y" }], ["plinth", 0.48, 0.22, 0, { h: 0.6 }], ["marquee-letter", 0.48, 0.22, 0, { w: 0.36, h: 0.45, text: "D", color: "#f4f5f7" }]] },
      { w: 0.9, d: 0.12, front: 0.4, tall: true, parts: [["lightbox", 0, 0.07]] },
    ],
    score: (c, x) => -x.dist(c, x.entrance) * 0.8,
  },
  {
    id: "station-3",
    label: "Workstation 3",
    variants: [{ w: 1.25, d: 1.15, front: 0.4, parts: station("monitor", 1.2) }],
    score: (c, x) => -x.nearWindow(c) * 0.7 + x.dist(c, x.entrance) * 0.3,
  },
];

export interface AutoResult {
  objects: PlacedObject[];
  placed: string[];
  /** Zones that could not be placed. */
  missing: string[];
  /** Zones placed in a smaller variant. */
  reduced: string[];
}

export function autoLayout(base: Layout, opts: { stations: 2 | 3 }): AutoResult {
  const layout: Layout = { ...base, objects: [] };
  const walls = buildWalls(layout);
  const doors = doorZones(walls);
  const exterior = doors.filter((d) => d.exterior);
  // Prefer a shopfront as the entrance, then any exterior door.
  const front = walls.flatMap((w) => w.holes.filter((h) => h.own && h.opening.kind === "storefront").map((h) => ({ w, h })))[0];
  const entrance = front
    ? { x: front.w.a.x + (front.w.dir.x * (front.h.from + front.h.to)) / 2, z: front.w.a.z + (front.w.dir.z * (front.h.from + front.h.to)) / 2 }
    : (exterior[0]?.mid ?? doors[0]?.mid ?? null);
  const windows = walls.flatMap((w) =>
    w.holes.filter((h) => h.opening.kind === "window" && h.own).map((h) => ({ x: w.a.x + (w.dir.x * (h.from + h.to)) / 2, z: w.a.z + (w.dir.z * (h.from + h.to)) / 2 })),
  );
  const mainRoom = layout.rooms.find((r) => exterior.some((d) => d.room.id === r.id)) ?? layout.rooms[0];
  const d2 = (c: Candidate, p: Pt | null) => (p ? Math.hypot(c.x - p.x, c.z - p.z) : 0);
  const ctx: Ctx = { entrance, windows, dist: d2, nearWindow: (c) => (windows.length ? Math.min(...windows.map((p) => d2(c, p)), 6) : 0), mainRoom };

  const doorQuads = doors.map((d) => d.quad);
  const bodies: Pt[][] = [];
  const fronts: Pt[][] = [];
  const objects: PlacedObject[] = [];
  const result: AutoResult = { objects, placed: [], missing: [], reduced: [] };
  const wanted = MODULES.filter((m) => m.id !== "station-3" || opts.stations === 3);
  // The third desk matters more than the photo corner when the user asked for it.
  if (opts.stations === 3) wanted.splice(4, 0, wanted.pop()!);

  const mustReach: Candidate[] = [];
  for (const m of wanted) {
    let done = false;
    for (let vi = 0; vi < m.variants.length && !done; vi++) {
      const v = m.variants[vi];
      const cands = (m.free ? gridCandidates(layout.rooms, v) : wallCandidates(walls, v))
        .filter((c) => fits(c, v, doorQuads, bodies, fronts))
        .map((c) => ({ c, s: m.score(c, ctx) }))
        .sort((a, b) => b.s - a.s);
      // Reachability is the expensive test: run it on the best few, spread out.
      const tried: Candidate[] = [];
      for (const { c } of cands) {
        if (tried.length >= 14) break;
        if (tried.some((t) => Math.hypot(t.x - c.x, t.z - c.z) < 0.35 && t.rot === c.rot)) continue;
        tried.push(c);
        const objs = instantiate(v, c);
        const test: Layout = { ...layout, objects: [...objects, ...objs] };
        const reach = reachability(test, walls);
        const spots = [...mustReach, frontOf(c, v)];
        if (reach.hasDoor && !spots.every((p) => reach.reached({ x: p.x, z: p.z }, 0.5))) continue;
        objects.push(...objs);
        mustReach.push(frontOf(c, v));
        bodies.push(quadOf(c, v, 0, v.d));
        if (v.front) fronts.push(quadOf(c, v, v.d, v.d + v.front));
        result.placed.push(m.label);
        if (vi > 0) result.reduced.push(m.label);
        done = true;
        break;
      }
    }
    if (!done) result.missing.push(m.label);
  }

  addComfort(layout, walls, objects, [...doorQuads, ...bodies, ...fronts]);
  // The programme is the point: never hand back a layout that fails the app's own checks.
  const bad = new Set(findIssues({ ...layout, objects }, walls).filter((i) => i.kind !== "reach").flatMap((i) => i.ids.slice(-1)));
  result.objects = objects.filter((o) => !bad.has(o.id));
  return result;
}

const frontOf = (c: Candidate, v: Variant): Candidate => {
  const f = rotate(0, v.d + (v.front ? 0.3 : 0.25), c.rot);
  return { ...c, x: c.x + f.x, z: c.z + f.z };
};
/** Rectangle covering z0..z1 of the module, in plan coordinates. */
function quadOf(c: Candidate, v: Variant, z0: number, z1: number) {
  const o = rotate(0, (z0 + z1) / 2, c.rot);
  return footprint({ x: c.x + o.x, z: c.z + o.z, rot: c.rot, w: v.w, d: z1 - z0 });
}

function wallCandidates(walls: WallInfo[], v: Variant): Candidate[] {
  const out: Candidate[] = [];
  for (const w of walls) {
    const rot = Math.atan2(w.n.x, w.n.z);
    const gap = 0.02;
    for (let s = v.w / 2 + 0.03; s <= w.len - v.w / 2 - 0.02; s += 0.15) {
      const hits = w.holes.filter((h) => h.from < s + v.w / 2 && h.to > s - v.w / 2);
      if (hits.some((h) => h.bottom < 0.05 || (v.tall && h.bottom < 1.6))) continue;
      out.push({ x: w.a.x + w.dir.x * s + w.n.x * gap, z: w.a.z + w.dir.z * s + w.n.z * gap, rot, room: w.room, wall: w });
    }
  }
  return out;
}
function gridCandidates(rooms: Room[], v: Variant): Candidate[] {
  const out: Candidate[] = [];
  for (const room of rooms) {
    const b = bounds(room.points);
    for (const rot of [0, Math.PI / 2])
      for (let x = b.minX + 0.4; x < b.maxX; x += 0.25)
        for (let z = b.minZ + 0.4; z < b.maxZ; z += 0.25) {
          // Candidates are given by their back edge; the grid walks over module centres.
          const o = rotate(0, v.d / 2, rot);
          out.push({ x: x - o.x, z: z - o.z, rot, room });
        }
  }
  return out;
}
function fits(c: Candidate, v: Variant, doorQuads: Pt[][], bodies: Pt[][], fronts: Pt[][]) {
  const body = quadOf(c, v, 0, v.d);
  if (!quadInPoly(body, c.room.points)) return false;
  if ([...doorQuads, ...bodies, ...fronts].some((t) => overlap(body, t) > 0.03)) return false;
  if (!v.front) return true;
  // Free floor in front may be shared with a door or another zone's front, never with furniture.
  const front = quadOf(c, v, v.d, v.d + v.front);
  return quadInPoly(front, c.room.points, 0.05) && !bodies.some((t) => overlap(front, t) > 0.05);
}

function instantiate(v: Variant, c: Candidate): PlacedObject[] {
  const objs: PlacedObject[] = [];
  for (const [item, x, z, deg = 0, extra] of v.parts) {
    const it = CATALOG[item];
    const o = rotate(x, z, c.rot);
    const [w, h, d] = it.size;
    const obj: PlacedObject = { id: uid("o"), item, x: c.x + o.x, z: c.z + o.z, y: it.mount === "wall" ? (it.base ?? 1.4) : 0, rot: c.rot + (deg * Math.PI) / 180, w, h, d, ...(it.text ? { text: it.text } : {}), ...extra };
    if (it.mount === "wall") {
      // Hang flush on the wall behind the module.
      const back = rotate(0, z - obj.d / 2 + 0.015, c.rot);
      obj.x -= back.x;
      obj.z -= back.z;
      obj.y = Math.min(obj.y, c.room.height - obj.h - 0.1);
    }
    if (it.mount === "surface") {
      const under = objs.find((u) => CATALOG[u.item].surface && inPoly({ x: obj.x, z: obj.z }, footprint(u)));
      obj.y = under ? under.y + under.h : 0;
    }
    objs.push(obj);
  }
  return objs;
}

function addComfort(layout: Layout, walls: WallInfo[], objects: PlacedObject[], taken: Pt[][]) {
  const main = [...layout.rooms].sort((a, b) => bounds(b.points).w * bounds(b.points).d - bounds(a.points).w * bounds(a.points).d)[0];
  for (const room of layout.rooms) {
    const b = bounds(room.points);
    const nx = Math.max(1, Math.round(b.w / 2.6));
    const nz = Math.max(1, Math.round(b.d / 2.6));
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const p = { x: b.minX + (b.w * (i + 0.5)) / nx, z: b.minZ + (b.d * (j + 0.5)) / nz };
        if (inPoly(p, room.points)) objects.push(make("led-panel", p, 0, room.height - 0.04));
      }
  }
  // One AC on the main room's longest free wall stretch.
  const spots = walls
    .filter((w) => w.room.id === main.id && w.len > 1.2)
    .flatMap((w) => {
      const out: { w: WallInfo; s: number }[] = [];
      for (let s = 0.6; s <= w.len - 0.6; s += 0.3) if (!w.holes.some((h) => h.from < s + 0.5 && h.to > s - 0.5 && h.top > main.height - 0.6)) out.push({ w, s });
      return out;
    })
    .sort((a, b) => b.w.len - a.w.len || Math.abs(a.s - a.w.len / 2) - Math.abs(b.s - b.w.len / 2));
  for (const { w, s } of spots) {
    const y = main.height - 0.45;
    const o = make("ac", { x: w.a.x + w.dir.x * s + w.n.x * 0.115, z: w.a.z + w.dir.z * s + w.n.z * 0.115 }, Math.atan2(w.n.x, w.n.z), y);
    if (objects.some((p) => p.y + p.h > y && CATALOG[p.item].mount !== "ceiling" && overlap(footprint(p), footprint(o)) > 0)) continue;
    objects.push(o);
    break;
  }
  // Plants go into corners nothing else needs.
  let plants = 0;
  for (const room of layout.rooms)
    for (const p of room.points) {
      if (plants >= 2) return;
      const c = { x: bounds(room.points).cx, z: bounds(room.points).cz };
      const l = Math.hypot(c.x - p.x, c.z - p.z);
      const q = { x: p.x + Math.sign(c.x - p.x) * 0.32, z: p.z + Math.sign(c.z - p.z) * 0.32 };
      if (l < 0.6) continue;
      const o = make("plant", q, 0, 0, { w: 0.5, d: 0.5 });
      const f = footprint(o, 0.02);
      if (!quadInPoly(f, room.points) || taken.some((t) => overlap(f, t) > 0) || objects.some((x) => x.y < 1.5 && overlap(f, footprint(x)) > 0)) continue;
      const reach = reachability({ ...layout, objects: [...objects, o] }, walls);
      const ok = objects.filter((x) => CATALOG[x.item].front).every((x) => !reach.hasDoor || reach.canReach(x));
      if (!ok) continue;
      objects.push(o);
      plants++;
    }
}
function make(item: string, p: Pt, rot: number, y: number, extra: Partial<PlacedObject> = {}): PlacedObject {
  const [w, h, d] = CATALOG[item].size;
  return { id: uid("o"), item, x: p.x, z: p.z, y, rot, w, h, d, ...extra };
}
