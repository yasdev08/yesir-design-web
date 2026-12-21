import * as THREE from "three";
import { mitredOuter, type WallInfo } from "../core/geometry";
import type { Pt, Room } from "../core/types";

/** Plan point, height, u. */
type V = [Pt, number, number];

/**
 * A wall is built as solid pieces around its openings: under, over and between them.
 * Ends are mitred. UVs are in metres so materials keep their real scale.
 */
export function wallGeometry(walls: WallInfo[], i: number, maxY = Infinity): THREE.BufferGeometry {
  const w = walls[i];
  const [oa, ob] = mitredOuter(walls, i);
  const H = w.room.height;
  const pos: number[] = [];
  const uv: number[] = [];
  const caps: [V, V, V, V][] = [];

  const inner = (s: number): Pt => ({ x: w.a.x + w.dir.x * s, z: w.a.z + w.dir.z * s });
  const outer = (s: number): Pt => (s <= 0 ? oa : s >= w.len ? ob : { x: w.a.x + w.dir.x * s - w.n.x * w.thickness, z: w.a.z + w.dir.z * s - w.n.z * w.thickness });

  const quad = (a: V, b: V, c: V, d: V) => {
    for (const [p, y, u] of [a, c, b, a, d, c]) {
      pos.push(p.x, y, p.z);
      uv.push(u, y);
    }
  };
  const piece = (s0: number, s1: number, y0: number, top: number) => {
    const y1 = Math.min(top, maxY);
    if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3) return;
    const [i0, i1, o0, o1] = [inner(s0), inner(s1), outer(s0), outer(s1)];
    const t = w.thickness;
    quad([i1, y0, s1], [i0, y0, s0], [i0, y1, s0], [i1, y1, s1]); // inside face
    quad([o0, y0, s0], [o1, y0, s1], [o1, y1, s1], [o0, y1, s0]); // outside face
    quad([i0, y0, 0], [o0, y0, t], [o0, y1, t], [i0, y1, 0]); // start
    quad([o1, y0, 0], [i1, y0, t], [i1, y1, t], [o1, y1, 0]); // end
    caps.push([[i1, y1, s1], [i0, y1, s0], [o0, y1, s0], [o1, y1, s1]]);
    if (y0 > 0) quad([i0, y0, s0], [i1, y0, s1], [o1, y0, s1], [o0, y0, s0]); // underside
  };

  let s = 0;
  for (const h of w.holes) {
    const from = Math.max(s, h.from);
    const to = Math.max(from, h.to);
    piece(s, from, 0, H);
    piece(from, to, 0, h.bottom);
    piece(from, to, Math.min(h.top, H), H);
    s = to;
  }
  piece(s, w.len, 0, H);

  // Tops are a second group, drawn darker so the outline of the plan stays readable.
  const body = pos.length / 3;
  for (const c of caps) quad(...c);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.addGroup(0, body, 0);
  g.addGroup(body, pos.length / 3 - body, 1);
  g.computeVertexNormals();
  return g;
}

export function floorGeometry(room: Room, y: number, up: boolean) {
  const pts = room.points.map((p) => new THREE.Vector2(p.x, p.z));
  const tris = THREE.ShapeUtils.triangulateShape(pts, []);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(room.points.flatMap((p) => [p.x, y, p.z]), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(room.points.flatMap((p) => [p.x, p.z]), 2));
  g.setIndex(tris.flatMap((t) => faces(t, room.points, up)));
  g.computeVertexNormals();
  return g;
}
function faces([a, b, c]: number[], p: Pt[], up: boolean) {
  const cross = (p[b].x - p[a].x) * (p[c].z - p[a].z) - (p[b].z - p[a].z) * (p[c].x - p[a].x);
  // In x/z a positive cross product means the triangle faces down.
  return cross < 0 === up ? [a, b, c] : [a, c, b];
}
