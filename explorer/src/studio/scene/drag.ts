import { clamp, round } from "@/lib/utils";
import { CATALOG } from "../core/catalog";
import { projectOnSegment, type WallInfo } from "../core/geometry";
import type { PlacedObject } from "../core/types";
import { snapToGrid } from "../editor-store";
import type { WallHit } from "./bridge";

/** Slide an object flush against walls it comes close to, at any angle. Handles corners. */
export function snapToWalls(o: Pick<PlacedObject, "x" | "z" | "rot" | "w" | "d">, walls: WallInfo[], reach = 0.14) {
  let { x, z } = o;
  for (const w of walls) {
    const local = Math.atan2(w.n.x, w.n.z) - o.rot;
    const half = Math.abs(Math.sin(local)) * (o.w / 2) + Math.abs(Math.cos(local)) * (o.d / 2);
    const dist = (x - w.a.x) * w.n.x + (z - w.a.z) * w.n.z;
    if (dist < -0.05 || Math.abs(dist - half) > reach) continue;
    const q = projectOnSegment({ x, z }, w.a, w.b);
    if (q.t <= 0 || q.t >= 1) continue;
    const push = half + 0.01 - dist;
    x += w.n.x * push;
    z += w.n.z * push;
  }
  return { x: round(x, 0.001), z: round(z, 0.001) };
}

export function placeOnWall(hit: WallHit, size: { w: number; h: number; d: number }, snap: boolean, y?: number) {
  const { wall } = hit;
  const s = clamp(snapToGrid(hit.along, snap), Math.min(size.w / 2, wall.len / 2), Math.max(wall.len / 2, wall.len - size.w / 2));
  const top = Math.max(0, wall.room.height - size.h - 0.02);
  return {
    x: wall.a.x + wall.dir.x * s + wall.n.x * (size.d / 2 + 0.005),
    z: wall.a.z + wall.dir.z * s + wall.n.z * (size.d / 2 + 0.005),
    y: clamp(y ?? snapToGrid(hit.y - size.h / 2, snap), 0, top),
    rot: Math.atan2(wall.n.x, wall.n.z),
  };
}

export const isWallItem = (item: string) => CATALOG[item]?.mount === "wall";
