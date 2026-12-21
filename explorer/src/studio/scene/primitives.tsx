"use client";
import { memo, useMemo, type ReactNode } from "react";
import * as THREE from "three";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import fontData from "../fonts/helvetiker-bold.json";

type V3 = [number, number, number];

/* One geometry and one material per look, shared by every object in the scene. */
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 28);
const unitCone = new THREE.CylinderGeometry(0.72, 1, 1, 28);
const unitSphere = new THREE.SphereGeometry(1, 20, 14);
const rounded = new Map<string, THREE.BufferGeometry>();
const mats = new Map<string, THREE.Material>();

interface Look {
  rough?: number;
  metal?: number;
  glow?: number;
  opacity?: number;
}
export function mat(color: string, { rough = 0.6, metal = 0, glow = 0, opacity = 1 }: Look = {}) {
  const k = `${color}|${rough}|${metal}|${glow}|${opacity}`;
  let m = mats.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal,
      ...(glow ? { emissive: new THREE.Color(color), emissiveIntensity: glow } : {}),
      ...(opacity < 1 ? { transparent: true, opacity, depthWrite: false } : {}),
    });
    mats.set(k, m);
  }
  return m;
}
export const METAL = mat("#b9bdc6", { rough: 0.35, metal: 0.8 });
export const DARK = mat("#17181c", { rough: 0.5 });
export const DARK_METAL = mat("#24262c", { rough: 0.4, metal: 0.5 });
export const GLASS = mat("#a9c8dc", { rough: 0.05, metal: 0.1, opacity: 0.22 });

interface P {
  p: V3;
  s: V3;
  m: THREE.Material;
  r?: V3;
  /** Corner radius in metres. */
  round?: number;
  cast?: boolean;
}
export function Box({ p, s, m, r, round, cast = true }: P) {
  if (round) return <mesh position={p} rotation={r} geometry={roundedBox(s, round)} material={m} castShadow={cast} receiveShadow />;
  return <mesh position={p} rotation={r} scale={s} geometry={unitBox} material={m} castShadow={cast} receiveShadow />;
}
/** s = [radiusX, height, radiusZ] */
export function Cyl({ p, s, m, r, cone, cast = true }: P & { cone?: boolean }) {
  return <mesh position={p} rotation={r} scale={s} geometry={cone ? unitCone : unitCyl} material={m} castShadow={cast} receiveShadow />;
}
export function Ball({ p, s, m, r }: P) {
  return <mesh position={p} rotation={r} scale={s} geometry={unitSphere} material={m} castShadow receiveShadow />;
}
function roundedBox(s: V3, radius: number) {
  const k = `${s.map((v) => v.toFixed(3)).join()}|${radius}`;
  let g = rounded.get(k);
  if (!g) {
    // Resizing makes many one-off sizes; don't keep them all.
    if (rounded.size > 400) rounded.clear();
    g = new RoundedBoxGeometry(s[0], s[1], s[2], 3, Math.min(radius, Math.min(...s) / 2.05));
    rounded.set(k, g);
  }
  return g;
}

let font: Font | null = null;
/** Extruded text, centred, scaled to fit w × h. This is what illuminated letters look like. */
export const Letters = memo(function Letters({ text, w, h, depth, face, side, p }: { text: string; w: number; h: number; depth: number; face: THREE.Material; side: THREE.Material; p: V3 }) {
  const { geo, k } = useMemo(() => {
    font ??= new Font(fontData as unknown as ConstructorParameters<typeof Font>[0]);
    const geo = new TextGeometry(text.trim() || " ", { font, size: 1, depth: 1, curveSegments: 5, bevelEnabled: false });
    geo.computeBoundingBox();
    const b = geo.boundingBox!;
    const [gw, gh] = [b.max.x - b.min.x || 1, b.max.y - b.min.y || 1];
    geo.translate(-(b.min.x + gw / 2), -(b.min.y + gh / 2), 0);
    return { geo, k: { gw, gh } };
  }, [text]);
  const s = Math.min(w / k.gw, h / k.gh);
  return <mesh position={p} geometry={geo} scale={[s, s, depth]} material={[face, side]} castShadow />;
});

export function G({ p, r, children }: { p?: V3; r?: V3; children: ReactNode }) {
  return <group position={p} rotation={r}>{children}</group>;
}
