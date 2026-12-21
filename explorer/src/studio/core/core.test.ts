import { describe, expect, it } from "vitest";
import { demoWorkspace } from "@/domain/demo";
import { evaluate } from "@/domain/evaluate";
import { computeCosts, DEFAULT_FINANCE } from "@/domain/finance";
import { checkProgramme, findIssues } from "./analysis";
import { autoLayout } from "./autolayout";
import { attachRoom, newLayout, resizeRoom } from "./build";
import { buildWalls, clearances, edges, inPoly, isSimple, lShape, polyArea, rect, signedArea } from "./geometry";

const box = (w: number, d: number) => newLayout({ shape: "rect", width: w, length: d, height: 2.8, wallThickness: 0.2 });

describe("geometry", () => {
  it("normals point inwards on concave outlines", () => {
    const pts = lShape(6, 5, 2, 2);
    expect(signedArea(pts)).toBeGreaterThan(0);
    expect(polyArea(pts)).toBe(26);
    for (const e of edges(pts)) expect(inPoly({ x: (e.a.x + e.b.x) / 2 + e.n.x * 0.1, z: (e.a.z + e.b.z) / 2 + e.n.z * 0.1 }, pts)).toBe(true);
  });
  it("rejects bow-ties", () => expect(isSimple([{ x: 0, z: 0 }, { x: 4, z: 4 }, { x: 4, z: 0 }, { x: 0, z: 4 }])).toBe(false));
  it("measures clearances from each side", () => {
    const l = box(4, 6);
    const c = clearances({ id: "a", item: "desk", x: 1, z: 2, y: 0, rot: 0, w: 1, h: 1, d: 1 }, buildWalls(l)).map((x) => +x.dist.toFixed(2));
    expect(c).toEqual([1.5, 2.5, 3.5, 0.5]);
  });
});

describe("connected rooms", () => {
  it.each([0, 1, 2, 3])("attaches through wall %i and pierces both walls", (wall) => {
    const base = box(4, 5);
    base.openings = [];
    const l = attachRoom(base, base.rooms[0].id, wall, 3, 3, "B")!;
    expect(signedArea(l.rooms[1].points)).toBeGreaterThan(0);
    const holes = buildWalls(l).flatMap((w) => w.holes);
    expect(holes.map((h) => h.own).sort()).toEqual([false, true]);
  });
  it("stay connected when the first room grows", () => {
    const base = box(4, 5);
    const l = attachRoom(base, base.rooms[0].id, 1, 3, 3, "B")!;
    const r = resizeRoom(l, l.rooms[0].id, 6, 5);
    expect(buildWalls(r).filter((w) => w.shared)).toHaveLength(2);
    expect(Math.min(...r.rooms[1].points.map((p) => p.x))).toBeCloseTo(6.2);
  });
  it("refuses to build on top of another room", () => {
    const base = box(4, 5);
    const l = attachRoom(base, base.rooms[0].id, 1, 3, 3, "B")!;
    expect(attachRoom(l, base.rooms[0].id, 1, 3, 3, "C")).toBeNull();
  });
});

describe("autoLayout", () => {
  it.each([[4, 5], [4, 6.5], [5, 7], [3, 9], [7, 8], [2.6, 4]])("never produces a layout with issues in %i x %i m", (w, d) => {
    const l = box(w, d);
    const r = autoLayout(l, { stations: 2 });
    expect(findIssues({ ...l, objects: r.objects })).toEqual([]);
    expect(r.placed.length + r.missing.length).toBe(9);
  });
  it("fits everything in a generous room, and admits what a tiny one can't hold", () => {
    expect(autoLayout(box(7, 9), { stations: 3 }).missing).toEqual([]);
    expect(autoLayout(box(2.6, 4), { stations: 2 }).missing.length).toBeGreaterThan(3);
  });
  it("works on an L-shape", () => {
    const l = { ...box(6, 7) };
    l.rooms = [{ ...l.rooms[0], points: lShape(7, 8, 3, 3) }];
    const r = autoLayout(l, { stations: 2 });
    expect(findIssues({ ...l, objects: r.objects })).toEqual([]);
    expect(checkProgramme({ ...l, objects: r.objects }, 2).filter((z) => z.core && !z.done)).toEqual([]);
  });
});

it("demo workspace is coherent", () => {
  const d = demoWorkspace();
  for (const p of d.properties) {
    const l = d.layouts[p.id];
    const e = evaluate(p, l, computeCosts(p, l, {}), { maxMonthly: 70000, maxInitial: 1800000, minArea: 30, workstations: 2, defaults: DEFAULT_FINANCE });
    console.log(p.id, p.area, l.objects.length, e.score, e.verdict, e.zones.filter((z) => !z.done).map((z) => z.id), e.issues.map((i) => i.text), computeCosts(p, l, {}).cashToOpen);
    expect(e.issues.filter((i) => i.kind !== "reach")).toEqual([]);
  }
  expect(rect(0, 0, 1, 1)).toHaveLength(4);
});
