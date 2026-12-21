import { clamp } from "@/lib/utils";
import type { Layout, Opening, PlacedObject, Pt, Room } from "./types";

export const signedArea = (pts: Pt[]) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    a += p.x * q.z - q.x * p.z;
  }
  return a / 2;
};
export const polyArea = (pts: Pt[]) => Math.abs(signedArea(pts));
/** Rooms keep positive winding so every wall's inward normal is (-dz, dx). */
export const orient = (pts: Pt[]) => (signedArea(pts) < 0 ? [...pts].reverse() : pts);

export function bounds(pts: Pt[]) {
  const xs = pts.map((p) => p.x);
  const zs = pts.map((p) => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  return { minX, maxX, minZ, maxZ, w: maxX - minX, d: maxZ - minZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2 };
}
export const layoutBounds = (rooms: Room[]) =>
  bounds(rooms.length ? rooms.flatMap((r) => r.points) : [{ x: 0, z: 0 }, { x: 4, z: 4 }]);

export function centroid(pts: Pt[]): Pt {
  let x = 0;
  let z = 0;
  const a = signedArea(pts);
  if (Math.abs(a) < 1e-6) return { x: bounds(pts).cx, z: bounds(pts).cz };
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    const k = p.x * q.z - q.x * p.z;
    x += (p.x + q.x) * k;
    z += (p.z + q.z) * k;
  }
  return { x: x / (6 * a), z: z / (6 * a) };
}

export function inPoly(p: Pt, pts: Pt[]) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i];
    const b = pts[j];
    if (a.z > p.z !== b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** A point inside the room, even when the centroid of a concave outline falls outside it. */
export function interiorPoint(pts: Pt[]): Pt {
  const c = centroid(pts);
  if (inPoly(c, pts)) return c;
  const b = bounds(pts);
  let best = c;
  let bestD = -1;
  for (let i = 1; i < 12; i++)
    for (let j = 1; j < 12; j++) {
      const p = { x: b.minX + (b.w * i) / 12, z: b.minZ + (b.d * j) / 12 };
      if (!inPoly(p, pts)) continue;
      const d = Math.min(...edges(pts).map((e) => distToSegment(p, e.a, e.b)));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
  return best;
}

export interface Edge {
  a: Pt;
  b: Pt;
  len: number;
  /** Unit direction a → b. */
  dir: Pt;
  /** Unit normal pointing into the room. */
  n: Pt;
}
export function edges(pts: Pt[]): Edge[] {
  return pts.map((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1e-6;
    const dir = { x: dx / len, z: dz / len };
    return { a, b, len, dir, n: { x: -dir.z, z: dir.x } };
  });
}

export function projectOnSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1e-9;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / l2, 0, 1);
  return { x: a.x + dx * t, z: a.z + dz * t, t };
}
export function distToSegment(p: Pt, a: Pt, b: Pt) {
  const q = projectOnSegment(p, a, b);
  return Math.hypot(p.x - q.x, p.z - q.z);
}

/** Do two segments properly cross? Used to reject self-intersecting outlines. */
function cross(a: Pt, b: Pt, c: Pt, d: Pt) {
  const o = (p: Pt, q: Pt, r: Pt) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return o(a, b, c) * o(a, b, d) < -1e-9 && o(c, d, a) * o(c, d, b) < -1e-9;
}
export function isSimple(pts: Pt[]) {
  if (pts.length < 3 || polyArea(pts) < 0.5) return false;
  const e = edges(pts);
  for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) if (cross(e[i].a, e[i].b, e[j].a, e[j].b)) return false;
  return true;
}

/* ---------- Walls ---------- */

export interface Hole {
  /** Distances along the wall. */
  from: number;
  to: number;
  bottom: number;
  top: number;
  opening: Opening;
  /** false when the hole belongs to the neighbouring room and only pierces this wall. */
  own: boolean;
}
export interface WallInfo extends Edge {
  room: Room;
  index: number;
  /** True when another room's wall is built back to back with this one. */
  shared: boolean;
  thickness: number;
  holes: Hole[];
}

/** Clamp an opening to the wall it sits on, so shrinking a room can never leave a hole outside it. */
export function fitOpening(o: Opening, len: number, height: number) {
  const width = clamp(o.width, 0.3, Math.max(0.3, len - 0.1));
  const offset = clamp(o.offset, width / 2 + 0.05, Math.max(width / 2 + 0.05, len - width / 2 - 0.05));
  const sill = clamp(o.sill, 0, Math.max(0, height - 0.4));
  const h = clamp(o.height, 0.3, height - sill - 0.02);
  return { width, offset, sill, height: h };
}

export function buildWalls(layout: Pick<Layout, "rooms" | "openings">): WallInfo[] {
  const walls: WallInfo[] = layout.rooms.flatMap((room) =>
    edges(room.points).map((e, index) => ({ ...e, room, index, shared: false, thickness: room.wallThickness, holes: [] })),
  );
  // Two walls are back to back when they are antiparallel, a wall's thickness apart, and overlap.
  for (const w of walls)
    for (const v of walls) {
      if (v.room.id === w.room.id) continue;
      if (backToBack(w, v)) w.shared = true;
    }
  for (const w of walls) if (w.shared) w.thickness = w.room.wallThickness / 2;

  for (const o of layout.openings) {
    const w = walls.find((x) => x.room.id === o.roomId && x.index === o.wall);
    if (!w) continue;
    const f = fitOpening(o, w.len, w.room.height);
    const hole = { bottom: f.sill, top: f.sill + f.height, opening: o };
    w.holes.push({ from: f.offset - f.width / 2, to: f.offset + f.width / 2, own: true, ...hole });
    if (!w.shared) continue;
    const mid = { x: w.a.x + w.dir.x * f.offset, z: w.a.z + w.dir.z * f.offset };
    for (const v of walls) {
      if (v.room.id === w.room.id || !backToBack(w, v)) continue;
      const along = (mid.x - v.a.x) * v.dir.x + (mid.z - v.a.z) * v.dir.z;
      const from = Math.max(0, along - f.width / 2);
      const to = Math.min(v.len, along + f.width / 2);
      if (to - from > 0.05) v.holes.push({ from, to, own: false, ...hole });
    }
  }
  for (const w of walls) w.holes.sort((p, q) => p.from - q.from);
  return walls;
}

function backToBack(w: WallInfo, v: WallInfo) {
  if (w.dir.x * v.dir.x + w.dir.z * v.dir.z > -0.995) return false;
  // Signed distance from w outwards to v.
  const gap = -((v.a.x - w.a.x) * w.n.x + (v.a.z - w.a.z) * w.n.z);
  if (gap < -0.02 || gap > Math.max(w.room.wallThickness, v.room.wallThickness) + 0.06) return false;
  const s = (p: Pt) => (p.x - w.a.x) * w.dir.x + (p.z - w.a.z) * w.dir.z;
  const [s0, s1] = [s(v.b), s(v.a)];
  return Math.min(w.len, Math.max(s0, s1)) - Math.max(0, Math.min(s0, s1)) > 0.1;
}

/** Outer corners with mitred joints, so walls meet cleanly at any angle. */
export function mitredOuter(walls: WallInfo[], i: number): [Pt, Pt] {
  const n = walls.length;
  const w = walls[i];
  const at = (p: WallInfo, q: WallInfo, corner: Pt): Pt => {
    const det = p.dir.x * q.dir.z - p.dir.z * q.dir.x;
    const p0 = { x: p.a.x - p.n.x * p.thickness, z: p.a.z - p.n.z * p.thickness };
    const q0 = { x: q.a.x - q.n.x * q.thickness, z: q.a.z - q.n.z * q.thickness };
    if (Math.abs(det) < 0.05) return { x: corner.x - w.n.x * w.thickness, z: corner.z - w.n.z * w.thickness };
    const t = ((q0.x - p0.x) * q.dir.z - (q0.z - p0.z) * q.dir.x) / det;
    return { x: p0.x + p.dir.x * t, z: p0.z + p.dir.z * t };
  };
  return [at(walls[(i - 1 + n) % n], w, w.a), at(w, walls[(i + 1) % n], w.b)];
}

/* ---------- Objects ---------- */

/** Footprint corners of a rotated box. */
export function footprint(o: { x: number; z: number; rot: number; w: number; d: number }, grow = 0): Pt[] {
  const c = Math.cos(o.rot);
  const s = Math.sin(o.rot);
  const hw = o.w / 2 + grow;
  const hd = o.d / 2 + grow;
  return [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ].map(([lx, lz]) => ({ x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c }));
}
/** Local offset (dx, dz) of an object rotated by rot, in plan coordinates. */
export const rotate = (dx: number, dz: number, rot: number): Pt => ({
  x: dx * Math.cos(rot) + dz * Math.sin(rot),
  z: -dx * Math.sin(rot) + dz * Math.cos(rot),
});

/** Separating-axis overlap depth of two convex quads; 0 when apart. */
export function overlap(a: Pt[], b: Pt[]) {
  let depth = Infinity;
  for (const poly of [a, b])
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i];
      const q = poly[(i + 1) % poly.length];
      const l = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      const ax = -(q.z - p.z) / l;
      const az = (q.x - p.x) / l;
      const pa = a.map((v) => v.x * ax + v.z * az);
      const pb = b.map((v) => v.x * ax + v.z * az);
      const o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb));
      if (o <= 0) return 0;
      depth = Math.min(depth, o);
    }
  return depth;
}

/** Is a footprint fully inside the outline (with a tolerance for objects pushed against a wall)? */
export function quadInPoly(quad: Pt[], pts: Pt[], tol = 0.02) {
  const c = { x: (quad[0].x + quad[2].x) / 2, z: (quad[0].z + quad[2].z) / 2 };
  const shrink = (p: Pt) => {
    const l = Math.hypot(c.x - p.x, c.z - p.z) || 1;
    const k = Math.min(1, (tol * 1.5) / l);
    return { x: p.x + (c.x - p.x) * k, z: p.z + (c.z - p.z) * k };
  };
  const q = quad.map(shrink);
  if (!q.every((p) => inPoly(p, pts))) return false;
  const qe = edges(q);
  return !edges(pts).some((e) => qe.some((f) => cross(e.a, e.b, f.a, f.b)));
}

export const roomAt = (rooms: Room[], p: Pt) => rooms.find((r) => inPoly(p, r.points));

/** Nearest point on any room's wall. */
export function nearestWall(walls: WallInfo[], p: Pt) {
  let best: { wall: WallInfo; along: number; dist: number } | null = null;
  for (const w of walls) {
    const q = projectOnSegment(p, w.a, w.b);
    const dist = Math.hypot(p.x - q.x, p.z - q.z);
    if (!best || dist < best.dist) best = { wall: w, along: q.t * w.len, dist };
  }
  return best;
}

/** Free distance from each side of an object to the first wall, along its own axes. */
export function clearances(o: PlacedObject, walls: WallInfo[]) {
  const dirs = [rotate(0, -1, o.rot), rotate(1, 0, o.rot), rotate(0, 1, o.rot), rotate(-1, 0, o.rot)];
  return dirs.flatMap((dir, i) => {
    const half = i % 2 ? o.w / 2 : o.d / 2;
    const from = { x: o.x + dir.x * half, z: o.z + dir.z * half };
    let best = Infinity;
    for (const w of walls) {
      const det = dir.x * w.dir.z - dir.z * w.dir.x;
      if (Math.abs(det) < 1e-6) continue;
      // Measured from the object's centre so a side touching the wall reads 0.
      const ex = w.a.x - o.x;
      const ez = w.a.z - o.z;
      const t = (ex * w.dir.z - ez * w.dir.x) / det;
      const s = (ex * dir.z - ez * dir.x) / det;
      if (t > 0 && s >= -1e-6 && s <= w.len + 1e-6) best = Math.min(best, t);
    }
    if (!Number.isFinite(best)) return [];
    const dist = best - half;
    return [{ from, to: { x: from.x + dir.x * dist, z: from.z + dir.z * dist }, dist }];
  });
}

/* ---------- Building rooms ---------- */

export const rect = (x: number, z: number, w: number, d: number): Pt[] => [
  { x, z },
  { x: x + w, z },
  { x: x + w, z: z + d },
  { x, z: z + d },
];
/** L-shape: the bounding box minus its bottom-right corner. */
export const lShape = (w: number, d: number, cutW: number, cutD: number): Pt[] => [
  { x: 0, z: 0 },
  { x: w, z: 0 },
  { x: w, z: d - cutD },
  { x: w - cutW, z: d - cutD },
  { x: w - cutW, z: d },
  { x: 0, z: d },
];

export const usableArea = (rooms: Room[]) => rooms.reduce((s, r) => s + polyArea(r.points), 0);
