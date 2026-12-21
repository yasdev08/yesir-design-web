import { uid } from "@/lib/utils";
import { bounds, buildWalls, edges, interiorPoint, lShape, nearestWall, rect } from "./geometry";
import type { Environment, FloorMaterial, Layout, Opening, OpeningKind, Pt, Room, WallMaterial } from "./types";

export const DEFAULT_ENV: Environment = { hour: 11, season: "equinox", bearing: 0, lamps: 0.8 };

export const OPENING_DEFAULTS: Record<OpeningKind, { width: number; height: number; sill: number; label: string }> = {
  door: { width: 0.9, height: 2.1, sill: 0, label: "Door" },
  window: { width: 1.2, height: 1.2, sill: 0.95, label: "Window" },
  storefront: { width: 2.4, height: 2.3, sill: 0, label: "Shopfront" },
  passage: { width: 1.2, height: 2.2, sill: 0, label: "Open passage" },
};

export function makeRoom(name: string, points: Pt[], o: Partial<Room> = {}): Room {
  return { id: uid("r"), name, points, height: 2.9, wallThickness: 0.2, floor: "tile-light", walls: "white", ...o };
}
export function makeOpening(room: Room, wall: number, kind: OpeningKind, o: Partial<Opening> = {}): Opening {
  const d = OPENING_DEFAULTS[kind];
  return { id: uid("w"), roomId: room.id, wall, kind, offset: edges(room.points)[wall].len / 2, width: d.width, height: d.height, sill: d.sill, ...o };
}

export interface NewSpace {
  shape: "rect" | "l";
  length: number;
  width: number;
  height: number;
  wallThickness: number;
  cutW?: number;
  cutD?: number;
  shopfront?: boolean;
  floor?: FloorMaterial;
  walls?: WallMaterial;
}
/** First guess from a few measurements: entrance on the bottom wall, a window on the top one. */
export function newLayout(s: NewSpace): Layout {
  const pts = s.shape === "l" ? lShape(s.width, s.length, s.cutW ?? s.width * 0.4, s.cutD ?? s.length * 0.4) : rect(0, 0, s.width, s.length);
  const room = makeRoom("Main room", pts, { height: s.height, wallThickness: s.wallThickness, floor: s.floor ?? "tile-light", walls: s.walls ?? "white" });
  const es = edges(room.points);
  const bottom = es.reduce((b, e, i) => (e.n.z < -0.9 && e.a.z >= es[b].a.z - 1e-6 && (es[b].n.z > -0.9 || e.a.z > es[b].a.z) ? i : b), 0);
  const openings: Opening[] = [];
  const len = es[bottom].len;
  if (s.shopfront) openings.push(makeOpening(room, bottom, "storefront", { width: Math.min(len - 0.6, 3.2) }));
  else openings.push(makeOpening(room, bottom, "door", { offset: Math.max(0.75, len - 1) }));
  openings.push(makeOpening(room, 0, "window", { width: Math.min(1.4, s.width - 0.6) }));
  return { rooms: [room], openings, objects: [], env: { ...DEFAULT_ENV } };
}

/** Rectangle whose area matches the advert, as a starting point until real measurements exist. */
export function guessFromArea(area: number) {
  const width = Math.round(Math.sqrt(area / 1.5) * 10) / 10;
  return { width, length: Math.round((area / width) * 10) / 10 };
}

/** Build a new room against an existing wall and join them with a door. */
export function attachRoom(layout: Layout, roomId: string, wall: number, w: number, d: number, name: string, kind: OpeningKind = "door"): Layout | null {
  const parent = layout.rooms.find((r) => r.id === roomId);
  if (!parent) return null;
  const e = edges(parent.points)[wall];
  if (!e) return null;
  const t = parent.wallThickness;
  const width = Math.min(w, 50);
  const start = Math.max(0, (e.len - width) / 2);
  const p = (along: number, out: number): Pt => ({ x: e.a.x + e.dir.x * along - e.n.x * out, z: e.a.z + e.dir.z * along - e.n.z * out });
  // Runs against the parent's direction along the shared wall, which keeps the winding positive.
  const pts = [p(start + width, t), p(start, t), p(start, t + d), p(start + width, t + d)];
  const room = makeRoom(name, pts, { height: parent.height, wallThickness: t, floor: parent.floor, walls: parent.walls });
  if (layout.rooms.some((r) => overlapsRoom(r, room))) return null;
  const mid = start + Math.min(width, e.len) / 2;
  return {
    ...layout,
    rooms: [...layout.rooms, room],
    openings: [...layout.openings, makeOpening(parent, wall, kind, { offset: Math.min(e.len - 0.55, Math.max(0.55, mid)) })],
  };
}
function overlapsRoom(a: Room, b: Room) {
  const [p, q] = [bounds(a.points), bounds(b.points)];
  if (Math.min(p.maxX, q.maxX) - Math.max(p.minX, q.minX) < 0.05 || Math.min(p.maxZ, q.maxZ) - Math.max(p.minZ, q.minZ) < 0.05) return false;
  // Bounding boxes meet; look for a shared interior point.
  const inside = (r: Room, x: number, z: number) => {
    let c = false;
    for (let i = 0, j = r.points.length - 1; i < r.points.length; j = i++) {
      const [u, v] = [r.points[i], r.points[j]];
      if (u.z > z !== v.z > z && x < ((v.x - u.x) * (z - u.z)) / (v.z - u.z) + u.x) c = !c;
    }
    return c;
  };
  for (let i = 1; i < 20; i++)
    for (let j = 1; j < 20; j++) {
      const x = q.minX + (q.w * i) / 20;
      const z = q.minZ + (q.d * j) / 20;
      if (inside(a, x, z) && inside(b, x, z)) return true;
    }
  return false;
}

/**
 * Resize a room to a new bounding width/depth. Rooms beyond the moving side shift with it, so
 * connected rooms stay connected, and their furniture goes with them.
 */
export function resizeRoom(layout: Layout, roomId: string, width: number, depth: number): Layout {
  const room = layout.rooms.find((r) => r.id === roomId);
  if (!room) return layout;
  const b = bounds(room.points);
  const dx = width - b.w;
  const dz = depth - b.d;
  const [sx, sz] = [width / b.w, depth / b.d];
  const shiftFor = (r: Room) => {
    const c = bounds(r.points);
    return { x: c.minX >= b.maxX - 0.01 ? dx : 0, z: c.minZ >= b.maxZ - 0.01 ? dz : 0 };
  };
  const shifts = new Map(layout.rooms.map((r) => [r.id, r.id === roomId ? { x: 0, z: 0 } : shiftFor(r)]));
  const rooms = layout.rooms.map((r) =>
    r.id === roomId
      ? { ...r, points: r.points.map((p) => ({ x: b.minX + (p.x - b.minX) * sx, z: b.minZ + (p.z - b.minZ) * sz })) }
      : { ...r, points: r.points.map((p) => ({ x: p.x + shifts.get(r.id)!.x, z: p.z + shifts.get(r.id)!.z })) },
  );
  // Openings keep their relative place along walls that stretch.
  const before = edges(room.points);
  const after = edges(rooms.find((r) => r.id === roomId)!.points);
  const openings = layout.openings.map((o) => (o.roomId === roomId ? { ...o, offset: (o.offset / before[o.wall].len) * after[o.wall].len } : o));
  const walls = buildWalls({ rooms: layout.rooms, openings: [] });
  const objects = layout.objects.map((o) => {
    const w = nearestWall(walls, o);
    const home = layout.rooms.find((r) => {
      const c = bounds(r.points);
      return o.x >= c.minX - 0.05 && o.x <= c.maxX + 0.05 && o.z >= c.minZ - 0.05 && o.z <= c.maxZ + 0.05;
    }) ?? w?.wall.room;
    if (!home) return o;
    if (home.id !== roomId) {
      const s = shifts.get(home.id)!;
      return s.x || s.z ? { ...o, x: o.x + s.x, z: o.z + s.z } : o;
    }
    // Pieces on the far half follow the wall that moved; the others stay put.
    const nx = o.x > b.cx ? Math.max(b.minX + o.w / 2, o.x + dx) : o.x;
    const nz = o.z > b.cz ? Math.max(b.minZ + o.d / 2, o.z + dz) : o.z;
    return nx === o.x && nz === o.z ? o : { ...o, x: nx, z: nz };
  });
  return { ...layout, rooms, openings, objects };
}

export const dropPoint = (layout: Layout, roomId?: string | null): Pt => {
  const r = layout.rooms.find((x) => x.id === roomId) ?? layout.rooms[0];
  return r ? interiorPoint(r.points) : { x: 0, z: 0 };
};
