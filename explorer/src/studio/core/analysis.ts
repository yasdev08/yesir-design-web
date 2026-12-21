import { CATALOG, type Role } from "./catalog";
import { buildWalls, distToSegment, edges, footprint, inPoly, overlap, quadInPoly, polyArea, rotate, usableArea, type WallInfo } from "./geometry";
import type { Layout, PlacedObject, Pt, Room } from "./types";

export interface Issue {
  kind: "overlap" | "outside" | "door" | "reach";
  ids: string[];
  text: string;
}

/** Height above which an object no longer gets in anybody's way. */
const HEAD = 2;
const isBlocking = (o: PlacedObject) => {
  const it = CATALOG[o.item];
  return !!it && !it.flat && it.mount === "floor" && o.y < HEAD;
};

export function findIssues(layout: Layout, walls = buildWalls(layout)): Issue[] {
  const issues: Issue[] = [];
  const objs = layout.objects.filter((o) => CATALOG[o.item]);
  const quads = new Map(objs.map((o) => [o.id, footprint(o)]));
  const name = (o: PlacedObject) => CATALOG[o.item].name;

  for (const o of objs) {
    const mount = CATALOG[o.item].mount;
    if (mount === "wall") continue;
    const q = quads.get(o.id)!;
    if (!layout.rooms.some((r) => quadInPoly(q, r.points)))
      issues.push({ kind: "outside", ids: [o.id], text: `${name(o)} crosses a wall or sits outside the rooms` });
  }
  for (let i = 0; i < objs.length; i++)
    for (let j = i + 1; j < objs.length; j++) {
      const [a, b] = [objs[i], objs[j]];
      if (CATALOG[a.item].flat || CATALOG[b.item].flat) continue;
      if (Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) < 0.02) continue;
      // Chairs are meant to slide under tables and desks.
      const slot = Math.min(a.w, a.d, b.w, b.d);
      const tolerance = isChair(a) !== isChair(b) ? slot * 0.75 : 0.03;
      if (overlap(quads.get(a.id)!, quads.get(b.id)!) > tolerance)
        issues.push({ kind: "overlap", ids: [a.id, b.id], text: `${name(a)} and ${name(b)} overlap` });
    }
  for (const zone of doorZones(walls))
    for (const o of objs)
      if (isBlocking(o) && overlap(quads.get(o.id)!, zone.quad) > 0.04)
        issues.push({ kind: "door", ids: [o.id], text: `${name(o)} blocks a door` });

  const reach = reachability(layout, walls);
  for (const o of objs) {
    const it = CATALOG[o.item];
    if (it.mount === "floor" && it.front && reach.hasDoor && !reach.canReach(o))
      issues.push({ kind: "reach", ids: [o.id], text: `No ${Math.round(PATH * 100)} cm path to ${name(o).toLowerCase()}` });
  }
  return issues;
}
const isChair = (o: PlacedObject) => ["chair-task", "chair-visitor", "stool"].includes(o.item);

/** Floor area that has to stay free in front of every door, on both sides of shared walls. */
export function doorZones(walls: WallInfo[]) {
  return walls.flatMap((w) =>
    w.holes
      .filter((h) => h.bottom < 0.05)
      .map((h) => {
        const reach = h.opening.kind === "storefront" ? 0.7 : Math.min(0.9, h.to - h.from);
        const mid = (h.from + h.to) / 2;
        return {
          room: w.room,
          exterior: !w.shared,
          mid: { x: w.a.x + w.dir.x * mid, z: w.a.z + w.dir.z * mid },
          n: w.n,
          quad: footprint({
            x: w.a.x + w.dir.x * mid + w.n.x * (reach / 2),
            z: w.a.z + w.dir.z * mid + w.n.z * (reach / 2),
            rot: Math.atan2(w.n.x, w.n.z),
            w: h.to - h.from,
            d: reach,
          }),
        };
      }),
  );
}

/* ---------- Can you actually walk there? ---------- */

const CELL = 0.1;
/** Narrowest acceptable passage. */
export const PATH = 0.55;

export function reachability(layout: Layout, walls = buildWalls(layout), extraBlocks: Pt[][] = []) {
  const all = layout.rooms.flatMap((r) => r.points);
  const minX = Math.min(...all.map((p) => p.x)) - 0.5;
  const minZ = Math.min(...all.map((p) => p.z)) - 0.5;
  const nx = Math.ceil((Math.max(...all.map((p) => p.x)) + 0.5 - minX) / CELL) || 1;
  const nz = Math.ceil((Math.max(...all.map((p) => p.z)) + 0.5 - minZ) / CELL) || 1;
  const free = new Uint8Array(nx * nz);
  const at = (i: number, j: number): Pt => ({ x: minX + (i + 0.5) * CELL, z: minZ + (j + 0.5) * CELL });
  const r = PATH / 2;

  const solid = solidSegments(walls, false);
  // Chairs move out of the way, so they never block a path.
  const blocks = [
    ...layout.objects.filter((o) => isBlocking(o) && !isChair(o)).map((o) => footprint(o)),
    ...extraBlocks,
  ].map((quad) => ({ quad, e: edges(quad), c: { x: (quad[0].x + quad[2].x) / 2, z: (quad[0].z + quad[2].z) / 2 }, rad: Math.hypot(quad[0].x - quad[2].x, quad[0].z - quad[2].z) / 2 + r }));
  const passages = walls.flatMap((w) =>
    w.shared
      ? w.holes.filter((h) => h.bottom < 0.05).map((h) => {
          const m = (h.from + h.to) / 2;
          return footprint({
            x: w.a.x + w.dir.x * m - w.n.x * w.thickness,
            z: w.a.z + w.dir.z * m - w.n.z * w.thickness,
            rot: Math.atan2(w.n.x, w.n.z),
            w: h.to - h.from,
            d: w.thickness * 2 + 0.3,
          });
        })
      : [],
  );

  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const p = at(i, j);
      if (!layout.rooms.some((room) => inPoly(p, room.points)) && !passages.some((q) => inPoly(p, q))) continue;
      if (solid.some((s) => distToSegment(p, s.a, s.b) < r - CELL / 2)) continue;
      if (blocks.some((b) => Math.hypot(p.x - b.c.x, p.z - b.c.z) < b.rad && (inPoly(p, b.quad) || b.e.some((e) => distToSegment(p, e.a, e.b) < r - CELL / 2)))) continue;
      free[j * nx + i] = 1;
    }

  const seen = new Uint8Array(nx * nz);
  const doors = doorZones(walls);
  const exterior = doors.filter((d) => d.exterior);
  // Without an exterior door, start from any door; without any door there is nothing to test.
  const starts = exterior.length ? exterior : doors;
  const stack: number[] = [];
  const push = (i: number, j: number) => {
    if (i < 0 || j < 0 || i >= nx || j >= nz) return;
    const k = j * nx + i;
    if (free[k] && !seen[k]) {
      seen[k] = 1;
      stack.push(k);
    }
  };
  for (const d of starts)
    for (let s = 0.25; s <= 0.65; s += CELL)
      push(Math.floor((d.mid.x + d.n.x * s - minX) / CELL), Math.floor((d.mid.z + d.n.z * s - minZ) / CELL));
  while (stack.length) {
    const k = stack.pop()!;
    const i = k % nx;
    const j = (k - i) / nx;
    push(i + 1, j);
    push(i - 1, j);
    push(i, j + 1);
    push(i, j - 1);
  }
  const reached = (p: Pt, radius: number) => {
    const n = Math.ceil(radius / CELL);
    const ci = Math.floor((p.x - minX) / CELL);
    const cj = Math.floor((p.z - minZ) / CELL);
    for (let j = cj - n; j <= cj + n; j++)
      for (let i = ci - n; i <= ci + n; i++) {
        if (i < 0 || j < 0 || i >= nx || j >= nz || !seen[j * nx + i]) continue;
        const q = at(i, j);
        if (Math.hypot(q.x - p.x, q.z - p.z) <= radius) return true;
      }
    return false;
  };
  return {
    hasDoor: starts.length > 0,
    reached,
    /** Is there walkable floor just in front of (or, for desks, beside) the object? */
    canReach: (o: Pick<PlacedObject, "x" | "z" | "rot" | "w" | "d">) =>
      [rotate(0, o.d / 2 + 0.45, o.rot), rotate(o.w / 2 + 0.4, 0.2, o.rot), rotate(-o.w / 2 - 0.4, 0.2, o.rot)].some((v) =>
        reached({ x: o.x + v.x, z: o.z + v.z }, 0.3),
      ),
  };
}

/** Wall stretches that stop a person. Doors are gaps; an exterior door can be kept shut. */
export function solidSegments(walls: WallInfo[], exteriorShut: boolean) {
  return walls.flatMap((w) => {
    const gaps = w.holes.filter((h) => h.bottom < 0.05 && (w.shared || !exteriorShut));
    const out: { a: Pt; b: Pt }[] = [];
    let s = 0;
    const pt = (t: number) => ({ x: w.a.x + w.dir.x * t, z: w.a.z + w.dir.z * t });
    for (const g of gaps) {
      if (g.from - s > 0.01) out.push({ a: pt(s), b: pt(g.from) });
      s = Math.max(s, g.to);
    }
    if (w.len - s > 0.01) out.push({ a: pt(s), b: pt(w.len) });
    return out;
  });
}

/* ---------- YESIR DESIGN STUDIO programme ---------- */

export interface ZoneCheck {
  id: string;
  label: string;
  done: boolean;
  detail: string;
  /** Core zones decide whether the space works; the others are nice to have. */
  core: boolean;
}

const n = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

export function checkProgramme(layout: Layout, wantedStations: number): ZoneCheck[] {
  const count = (role: Role) => layout.objects.filter((o) => CATALOG[o.item]?.roles?.includes(role)).length;
  const desks = count("desk");
  const equipped = Math.min(desks, count("task-chair"), count("screen"));
  const design = count("design-desk");
  const seats = count("seat");
  const comfort = [count("ac") > 0 && "AC", count("light") > 0 && "lighting", count("plant") > 0 && "plants"].filter(Boolean);
  return [
    { id: "reception", label: "Reception & customers", core: true, done: count("reception") > 0 && count("waiting") > 0, detail: `${n(count("reception"), "desk")}, ${n(count("waiting"), "waiting seat")}` },
    { id: "stations", label: `${wantedStations} computer workstations`, core: true, done: equipped >= wantedStations, detail: `${equipped} with desk, chair and screen` },
    { id: "design", label: "Graphic design station", core: true, done: design > 0, detail: design ? "Wide desk placed" : "Needs a wide design desk" },
    { id: "meeting", label: "Small meeting table", core: true, done: count("meeting-table") > 0 && seats >= 2, detail: `${count("meeting-table")} table, ${seats} seats` },
    { id: "storage", label: "Materials & sample storage", core: true, done: count("storage") > 0, detail: `${n(count("storage") + count("sample-storage"), "unit")}` },
    { id: "photo", label: "Product photo corner", core: false, done: count("backdrop") > 0 && count("product-table") > 0, detail: count("photo-light") ? `${n(count("photo-light"), "photo light")}` : "Needs backdrop, table and light" },
    { id: "signage", label: "Signage & illuminated letters", core: false, done: count("signage") > 0, detail: `${n(count("signage"), "sample")} on display` },
    { id: "comfort", label: "Comfort", core: false, done: comfort.length === 3, detail: comfort.length ? comfort.join(", ") : "No AC, lighting or plants yet" },
  ];
}

export interface LayoutStats {
  area: number;
  furnished: number;
  /** Share of the floor covered by furniture, 0 to 1. */
  density: number;
  volume: number;
  glazing: number;
}
export function layoutStats(layout: Layout): LayoutStats {
  const area = usableArea(layout.rooms);
  const furnished = layout.objects.reduce((s, o) => s + (isBlocking(o) ? o.w * o.d : 0), 0);
  return {
    area,
    furnished,
    density: area ? furnished / area : 0,
    volume: layout.rooms.reduce((s, r: Room) => s + polyArea(r.points) * r.height, 0),
    glazing: layout.openings.reduce((s, o) => s + (o.kind === "window" || o.kind === "storefront" ? o.width * o.height : 0), 0),
  };
}
