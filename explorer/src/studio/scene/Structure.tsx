"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { Hole, WallInfo } from "../core/geometry";
import type { Room } from "../core/types";
import { useEditor } from "../editor-store";
import { Box, DARK, DARK_METAL, GLASS, mat, METAL } from "./primitives";
import { floorMaterial, wallMaterial } from "./textures";
import { floorGeometry, wallGeometry } from "./wall-geometry";

/** Casts shadows without being drawn, so a hidden wall or roof still blocks the sun. */
const caster = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const ceilingMat = new THREE.MeshStandardMaterial({ color: "#f6f6f4", roughness: 1 });
const capMat = new THREE.MeshBasicMaterial({ color: "#3c4763" });
const LOW = 1.05;
/** Raycasts also hit undrawn meshes; a wall that is cut away must not swallow clicks. */
const drawn = (o: THREE.Object3D | null): boolean => !o || (o.visible && drawn(o.parent));
const block = (e: ThreeEvent<PointerEvent>) => drawn(e.eventObject) && !e.intersections.some((i) => i.eventObject.userData.handle) && e.stopPropagation();

export function Structure({ walls, rooms }: { walls: WallInfo[]; rooms: Room[] }) {
  return rooms.map((r) => <RoomMesh key={r.id} room={r} walls={walls.filter((w) => w.room.id === r.id)} />);
}

function RoomMesh({ room, walls }: { room: Room; walls: WallInfo[] }) {
  const camera = useEditor((s) => s.camera);
  const ceiling = useEditor((s) => s.ceiling);
  const floor = useMemo(() => floorGeometry(room, 0, true), [room]);
  const roof = useMemo(() => floorGeometry(room, room.height, false), [room]);
  useDispose(floor);
  useDispose(roof);
  const pick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || useEditor.getState().camera === "walk" || !drawn(e.eventObject)) return;
    e.stopPropagation();
    useEditor.getState().ui({ selection: { type: "room", id: room.id }, panel: "space" });
  };
  return (
    <group>
      <mesh geometry={floor} material={floorMaterial(room.floor)} receiveShadow onClick={pick} />
      <mesh geometry={roof} material={caster} castShadow />
      {(camera === "walk" || ceiling) && <mesh geometry={roof} material={ceilingMat} />}
      {walls.map((w, i) => (
        <Wall key={i} walls={walls} index={i} onClick={pick} />
      ))}
    </group>
  );
}

function Wall({ walls, index, onClick }: { walls: WallInfo[]; index: number; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const w = walls[index];
  const mode = useEditor((s) => (s.camera === "walk" || s.ceiling ? "full" : s.walls));
  const full = useMemo(() => wallGeometry(walls, index), [walls, index]);
  const low = useMemo(() => (mode === "low" ? wallGeometry(walls, index, LOW) : null), [mode, walls, index]);
  useDispose(full);
  useDispose(low);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ camera }) => {
    if (!ref.current) return;
    // Outer walls between the camera and the room get out of the way.
    const facing = (camera.position.x - w.a.x) * w.n.x + (camera.position.z - w.a.z) * w.n.z;
    ref.current.visible = mode !== "auto" || w.shared || facing > 0;
  });
  const paint = wallMaterial(w.room.accents?.[w.index] ?? w.room.walls);
  const material = useMemo(() => [paint, capMat], [paint]);
  return (
    <>
      <mesh geometry={full} material={caster} castShadow />
      <group ref={ref}>
        <mesh geometry={low ?? full} material={material} receiveShadow onClick={onClick} onPointerDown={block} />
        {mode !== "low" && w.holes.filter((h) => h.own).map((h) => <OpeningMesh key={h.opening.id} wall={w} hole={h} />)}
      </group>
    </>
  );
}

const white = mat("#f1f2f4", { rough: 0.45 });
const leaf = mat("#e7e8ea", { rough: 0.55 });
const sill = mat("#d9dade", { rough: 0.5 });

function OpeningMesh({ wall: w, hole }: { wall: WallInfo; hole: Hole }) {
  const { opening } = hole;
  const selected = useEditor((s) => s.selection?.type === "opening" && s.selection.id === opening.id);
  const t = w.shared ? w.thickness * 2 : w.thickness;
  const mid = (hole.from + hole.to) / 2;
  const width = hole.to - hole.from;
  const h = hole.top - hole.bottom;
  const x = w.a.x + w.dir.x * mid - (w.n.x * t) / 2;
  const z = w.a.z + w.dir.z * mid - (w.n.z * t) / 2;
  const click = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 4 || useEditor.getState().camera === "walk" || !drawn(e.eventObject)) return;
    e.stopPropagation();
    useEditor.getState().ui({ selection: { type: "opening", id: opening.id }, panel: "space" });
  };
  const F = 0.05;
  const frame = opening.kind === "storefront" ? DARK_METAL : white;
  return (
    <group position={[x, hole.bottom, z]} rotation={[0, Math.atan2(w.n.x, w.n.z), 0]} onClick={click}>
      {opening.kind !== "passage" && (
        <>
          {[-1, 1].map((k) => <Box key={k} p={[k * (width / 2 - F / 2), h / 2, 0]} s={[F, h, Math.min(t, 0.12)]} m={frame} />)}
          <Box p={[0, h - F / 2, 0]} s={[width, F, Math.min(t, 0.12)]} m={frame} />
        </>
      )}
      {opening.kind === "window" && (
        <>
          <Box p={[0, F / 2, 0]} s={[width, F, 0.08]} m={white} />
          <Box p={[0, h / 2, 0]} s={[F, h, 0.06]} m={white} />
          <Box p={[0, h / 2, 0]} s={[width - F, h - F, 0.008]} m={GLASS} cast={false} />
          <Box p={[0, -0.012, t / 2 + 0.03]} s={[width + 0.1, 0.025, 0.12]} m={sill} />
        </>
      )}
      {opening.kind === "storefront" && (
        <>
          <Box p={[0, F / 2, 0]} s={[width, F, 0.1]} m={frame} />
          <Box p={[0, h / 2, 0]} s={[width - F, h - F, 0.01]} m={GLASS} cast={false} />
          {width > 1.6 && <Box p={[width / 2 - 1, h / 2, 0]} s={[F, h, 0.07]} m={frame} />}
          <Box p={[width / 2 - 0.9, 1.05, 0.05]} s={[0.025, 0.4, 0.04]} m={METAL} />
        </>
      )}
      {opening.kind === "door" && (
        // Hinged on the left jamb and standing open into the room.
        <group position={[-width / 2 + F, 0, t / 2]} rotation={[0, -1.25, 0]}>
          <Box p={[(width - 2 * F) / 2, (h - F) / 2, 0]} s={[width - 2 * F, h - F, 0.04]} m={leaf} />
          <Box p={[width - 2 * F - 0.08, 1, 0.035]} s={[0.12, 0.02, 0.03]} m={DARK} />
          <Box p={[width - 2 * F - 0.08, 1, -0.035]} s={[0.12, 0.02, 0.03]} m={DARK} />
        </group>
      )}
      {/* Easy click target, highlighted when selected. */}
      <mesh position={[0, h / 2, 0]} visible={selected}>
        <boxGeometry args={[width + 0.04, h + 0.04, t + 0.04]} />
        <meshBasicMaterial color="#2a4dff" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </group>
  );
}

function useDispose(g: THREE.BufferGeometry | null) {
  useEffect(() => () => g?.dispose(), [g]);
}
