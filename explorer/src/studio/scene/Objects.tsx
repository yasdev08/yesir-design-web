"use client";
import { memo, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { round } from "@/lib/utils";
import { CATALOG } from "../core/catalog";
import { clearances, type WallInfo } from "../core/geometry";
import type { PlacedObject } from "../core/types";
import { snapToGrid, useEditor } from "../editor-store";
import { bridge } from "./bridge";
import { isWallItem, placeOnWall, snapToWalls } from "./drag";
import { Model } from "./models";
import { contactMaterial } from "./textures";

type Controls = { enabled: boolean } | null;

/** Follow the pointer until release, one update per frame, even outside the canvas. */
function track(controls: Controls, move: (e: PointerEvent) => void) {
  if (controls) controls.enabled = false;
  useEditor.getState().ui({ busy: true });
  let last: PointerEvent | null = null;
  let raf = 0;
  const onMove = (e: PointerEvent) => {
    last = e;
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      if (last) move(last);
    });
  };
  const end = () => {
    cancelAnimationFrame(raf);
    if (raf && last) move(last);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    if (controls) controls.enabled = true;
    useEditor.getState().ui({ busy: false });
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}

export function Objects({ objects, walls, flagged }: { objects: PlacedObject[]; walls: WallInfo[]; flagged: Set<string> }) {
  const lit = useEditor((s) => s.layout.env.lamps > 0.05);
  return objects.map((o) => <Placed key={o.id} o={o} lit={lit} walls={walls} flagged={flagged.has(o.id)} />);
}

const Placed = memo(
  function Placed({ o, lit, walls, flagged }: { o: PlacedObject; lit: boolean; walls: WallInfo[]; flagged: boolean }) {
    const selected = useEditor((s) => s.selection?.type === "object" && s.selection.id === o.id);
    const get = useThree((s) => s.get);
    const body = useRef<THREE.Group>(null);
    const ghost = useRef<THREE.LineSegments>(null);
    const host = useMemo(() => (isWallItem(o.item) ? hostWall(o, walls) : undefined), [o, walls]);
    const mount = CATALOG[o.item]?.mount;

    // What hangs on a cut-away wall or ceiling is reduced to an outline, so it never hides the room.
    useFrame(({ camera }) => {
      if (!body.current || mount === "floor" || mount === "surface") return;
      const { camera: mode, ceiling, walls: cut } = useEditor.getState();
      let shown = selected || mode === "walk" || ceiling;
      if (!shown && host) shown = cut === "full" || host.shared || (cut === "low" ? o.y < 1 : (camera.position.x - host.a.x) * host.n.x + (camera.position.z - host.a.z) * host.n.z > 0);
      else if (!shown) shown = camera.position.y < o.y;
      body.current.visible = shown;
      if (ghost.current) ghost.current.visible = !shown;
    });

    const down = (e: ThreeEvent<PointerEvent>) => {
      const ed = useEditor.getState();
      if (e.button !== 0 || ed.camera === "walk" || ed.dragItem) return;
      // The rotation handle is drawn on top, so it also wins the pointer.
      if (e.intersections.some((i) => i.eventObject.userData.handle)) return;
      // An outline never takes the click from a real piece behind it.
      if (body.current?.visible === false && e.intersections.some((i) => i.eventObject.userData.solid?.())) return;
      e.stopPropagation();
      ed.ui({ selection: { type: "object", id: o.id } });
      if (o.locked) return;
      const controls = get().controls as unknown as Controls;
      const wallItem = isWallItem(o.item);
      const h = e.point.y;
      const start = bridge.ground?.(e.clientX, e.clientY, h);
      if (!start && !wallItem) return;
      const [gx, gz] = [start ? o.x - start.x : 0, start ? o.z - start.z : 0];
      const [sx, sy] = [e.clientX, e.clientY];
      const grabY = h - (o.y + o.h / 2);
      let moved = false;
      track(controls, (ev) => {
        if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return;
        const st = useEditor.getState();
        if (!moved) {
          moved = true;
          st.begin();
        }
        if (wallItem) {
          const hit = bridge.wall?.(ev.clientX, ev.clientY);
          if (hit) st.moveObject(o.id, placeOnWall({ ...hit, y: hit.y - grabY }, o, st.snap), false);
          return;
        }
        const p = bridge.ground?.(ev.clientX, ev.clientY, h);
        if (!p) return;
        let to = { x: snapToGrid(p.x + gx, st.snap), z: snapToGrid(p.z + gz, st.snap) };
        const cur = st.layout.objects.find((x) => x.id === o.id);
        if (cur && st.snap && CATALOG[o.item]?.mount === "floor") to = snapToWalls({ ...cur, ...to }, walls);
        st.moveObject(o.id, to, false);
      });
    };

    return (
      <group position={[o.x, o.y, o.z]} rotation={[0, o.rot, 0]} userData={{ solid: () => body.current?.visible !== false }} onPointerDown={down} onClick={(e) => useEditor.getState().camera !== "walk" && e.stopPropagation()}>
        <group ref={body}>
          <Model item={o.item} w={o.w} h={o.h} d={o.d} color={o.color} text={o.text} lit={lit} />
        </group>
        {(mount === "wall" || mount === "ceiling") && (
          <lineSegments ref={ghost} visible={false} geometry={boxEdges} position={[0, o.h / 2, 0]} scale={[o.w, o.h, o.d]}>
            <lineBasicMaterial color="#7f8cab" transparent opacity={0.45} depthWrite={false} />
          </lineSegments>
        )}
        {mount === "floor" && !CATALOG[o.item].flat && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} scale={[o.w + 0.34, o.d + 0.34, 1]} geometry={unitPlane} material={contactMaterial()} raycast={() => null} />
        )}
        {/* Thin or spindly pieces need a generous grab area. */}
        <mesh position={[0, o.h / 2, 0]} visible={false}>
          <boxGeometry args={[Math.max(o.w, 0.16), Math.max(o.h, 0.08), Math.max(o.d, 0.16)]} />
        </mesh>
        {(selected || flagged) && <Outline o={o} color={flagged ? "#ff4d4f" : "#2a4dff"} />}
      </group>
    );
  },
  (a, b) => a.o === b.o && a.lit === b.lit && a.flagged === b.flagged && a.walls === b.walls,
);

const unitPlane = new THREE.PlaneGeometry(1, 1);
const hostWall = (o: PlacedObject, walls: WallInfo[]) => {
  const off = (w: WallInfo) => {
    const along = (o.x - w.a.x) * w.dir.x + (o.z - w.a.z) * w.dir.z;
    const facing = Math.sin(o.rot) * w.n.x + Math.cos(o.rot) * w.n.z;
    return along < -0.1 || along > w.len + 0.1 || facing < 0.7 ? Infinity : Math.abs((o.x - w.a.x) * w.n.x + (o.z - w.a.z) * w.n.z);
  };
  return walls.reduce<WallInfo | undefined>((best, w) => (off(w) < (best ? off(best) : 1) ? w : best), undefined);
};
const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
function Outline({ o, color }: { o: PlacedObject; color: string }) {
  return (
    <lineSegments geometry={boxEdges} position={[0, o.h / 2, 0]} scale={[o.w + 0.02, o.h + 0.02, o.d + 0.02]} renderOrder={5}>
      <lineBasicMaterial color={color} depthTest={false} transparent />
    </lineSegments>
  );
}

/** Rotation ring and live distances to the walls. */
export function SelectionTools({ walls }: { walls: WallInfo[] }) {
  const o = useEditor((s) => (s.selection?.type === "object" ? s.layout.objects.find((x) => x.id === s.selection!.id) : undefined));
  const measures = useEditor((s) => s.measures);
  const camera = useEditor((s) => s.camera);
  const furnished = useEditor((s) => s.furnished);
  const get = useThree((s) => s.get);
  const gaps = useMemo(() => (o && measures && CATALOG[o.item]?.mount === "floor" ? clearances(o, walls).filter((c) => c.dist > 0.03) : []), [o, measures, walls]);
  if (!o || camera === "walk" || !furnished) return null;
  const onWall = isWallItem(o.item);
  const R = Math.hypot(o.w, o.d) / 2 + 0.16;

  const rotate = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const y = o.y + 0.02;
    const at = (cx: number, cy: number) => {
      const p = bridge.ground?.(cx, cy, y);
      return p ? Math.atan2(p.x - o.x, p.z - o.z) : null;
    };
    const a0 = at(e.clientX, e.clientY);
    if (a0 === null) return;
    useEditor.getState().begin();
    track(get().controls as unknown as Controls, (ev) => {
      const a = at(ev.clientX, ev.clientY);
      if (a === null) return;
      const step = ev.shiftKey || !useEditor.getState().snap ? Math.PI / 180 : Math.PI / 12;
      useEditor.getState().moveObject(o.id, { rot: norm(Math.round((o.rot + a - a0) / step) * step) }, false);
    });
  };

  return (
    <>
      {!onWall && !o.locked && (
        <group position={[o.x, o.y + 0.02, o.z]} rotation={[0, o.rot, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={6}>
            <ringGeometry args={[R - 0.012, R + 0.012, 64]} />
            <meshBasicMaterial color="#2a4dff" depthTest={false} transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0, R]} renderOrder={7} userData={{ handle: true }} onPointerDown={rotate} onClick={(e) => e.stopPropagation()}>
            <sphereGeometry args={[0.075, 16, 12]} />
            <meshBasicMaterial color="#ffffff" depthTest={false} transparent />
          </mesh>
          <mesh position={[0, 0, R]} renderOrder={8}>
            <sphereGeometry args={[0.05, 16, 12]} />
            <meshBasicMaterial color="#2a4dff" depthTest={false} transparent />
          </mesh>
        </group>
      )}
      {gaps.map((g, i) => (
        <group key={i}>
          <Line points={[[g.from.x, 0.03, g.from.z], [g.to.x, 0.03, g.to.z]]} color="#2a4dff" lineWidth={1.5} dashed dashSize={0.07} gapSize={0.05} depthTest={false} />
          <Html position={[(g.from.x + g.to.x) / 2, 0.03, (g.from.z + g.to.z) / 2]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <span className="dim-tag">{round(g.dist).toFixed(2)}</span>
          </Html>
        </group>
      ))}
    </>
  );
}
const norm = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Wall lengths of the selected room, written on the floor plan's edges. */
export function RoomDims({ walls }: { walls: WallInfo[] }) {
  const id = useEditor((s) => (s.selection?.type === "room" && s.measures && s.camera !== "walk" ? s.selection.id : null));
  if (!id) return null;
  return walls
    .filter((w) => w.room.id === id && w.len > 0.4)
    .map((w) => (
      <Html key={w.index} position={[(w.a.x + w.b.x) / 2 + w.n.x * 0.16, 0.02, (w.a.z + w.b.z) / 2 + w.n.z * 0.16]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span className="dim-tag">{w.len.toFixed(2)} m</span>
      </Html>
    ));
}
