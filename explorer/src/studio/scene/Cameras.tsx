"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitImpl } from "three-stdlib";
import { clamp } from "@/lib/utils";
import { doorZones, solidSegments } from "../core/analysis";
import { CATALOG } from "../core/catalog";
import { distToSegment, footprint, inPoly, interiorPoint, layoutBounds, type WallInfo } from "../core/geometry";
import { useEditor } from "../editor-store";
import { pad } from "./bridge";

export function Cameras({ walls }: { walls: WallInfo[] }) {
  const mode = useEditor((s) => s.camera);
  return mode === "walk" ? <Walk walls={walls} /> : <Orbit top={mode === "top"} />;
}

function Orbit({ top }: { top: boolean }) {
  const ref = useRef<OrbitImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const tick = useEditor((s) => s.frameTick);
  const property = useEditor((s) => s.propertyId);

  // Frame the whole space when it opens, when asked to, and when the view mode changes.
  const aspect = size.width / Math.max(1, size.height);
  const latestAspect = useRef(aspect);
  useEffect(() => {
    latestAspect.current = aspect;
  }, [aspect]);
  useEffect(() => {
    const b = layoutBounds(useEditor.getState().layout.rooms);
    // From above, a long lens keeps the walls from splaying over the floor.
    const fov = top ? 14 : 38;
    const half = Math.tan((fov * Math.PI) / 360);
    const a = Math.max(0.4, latestAspect.current);
    const target = new THREE.Vector3(b.cx, top ? 0 : 0.6, b.cz);
    if (top) {
      const dist = Math.max((b.d + 2.2) / 2 / half, (b.w + 2.2) / 2 / half / a) + 3;
      camera.position.set(b.cx, dist, b.cz + 0.001);
    } else {
      const r = Math.hypot(b.w, b.d) / 2 + 0.9;
      const dist = (r / half / Math.min(1.15, a));
      camera.position.copy(target).add(new THREE.Vector3(0.52, 0.72, 0.78).normalize().multiplyScalar(dist));
    }
    camera.fov = fov;
    camera.near = 0.1;
    camera.updateProjectionMatrix();
    camera.lookAt(target);
    if (ref.current) {
      ref.current.target.copy(target);
      ref.current.update();
    }
    invalidate();
  }, [tick, property, top, camera, invalidate]);

  return (
    <OrbitControls
      ref={ref}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      enableRotate={!top}
      screenSpacePanning={top}
      minDistance={1}
      maxDistance={top ? 220 : 60}
      maxPolarAngle={top ? 0.001 : Math.PI / 2 - 0.03}
      mouseButtons={{ LEFT: top ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }}
      touches={{ ONE: top ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
    />
  );
}

export const EYE = 1.65;
const BODY = 0.2;
/** Physical key positions, so WASD on QWERTY is ZQSD on AZERTY without any setting. */
const KEYS: Record<string, [number, number]> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
const TURN: Record<string, number> = { ArrowLeft: 1, ArrowRight: -1 };

function Walk({ walls }: { walls: WallInfo[] }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const el = useThree((s) => s.gl.domElement);
  const objects = useEditor((s) => s.layout.objects);
  const furnished = useEditor((s) => s.furnished);
  const solid = useMemo(() => solidSegments(walls, true), [walls]);
  const furniture = useMemo(
    () => (furnished ? objects.filter((o) => CATALOG[o.item]?.mount === "floor" && !CATALOG[o.item].flat && !o.item.startsWith("chair")).map((o) => footprint(o, 0.12)) : []),
    [objects, furnished],
  );
  const look = useRef({ yaw: 0, pitch: 0 });
  const down = useRef(new Set<string>());

  useEffect(() => {
    const { rooms } = useEditor.getState().layout;
    const zones = doorZones(walls);
    const door = zones.find((d) => d.exterior) ?? zones[0];
    const start = door ? { x: door.mid.x + door.n.x * 0.5, z: door.mid.z + door.n.z * 0.5 } : rooms[0] ? interiorPoint(rooms[0].points) : { x: 0, z: 0 };
    const goal = rooms[0] ? interiorPoint((door?.room ?? rooms[0]).points) : { x: 0, z: -1 };
    look.current = { yaw: Math.atan2(-(goal.x - start.x), -(goal.z - start.z)), pitch: -0.06 };
    camera.position.set(start.x, EYE, start.z);
    camera.fov = 68;
    camera.near = 0.04;
    camera.updateProjectionMatrix();
    // Only on entering walk mode: edits made while walking must not teleport the visitor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  useEffect(() => {
    const keys = down.current;
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.("input,textarea,select,[role=slider],[role=dialog]");
    const kd = (e: KeyboardEvent) => {
      if (typing(e) || e.ctrlKey || e.metaKey) return;
      if (KEYS[e.code] || TURN[e.code]) {
        keys.add(e.code);
        e.preventDefault();
      }
    };
    const ku = (e: KeyboardEvent) => keys.delete(e.code);
    const blur = () => keys.clear();
    let last: { x: number; y: number } | null = null;
    const pd = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      el.setPointerCapture(e.pointerId);
    };
    const pm = (e: PointerEvent) => {
      if (!last) return;
      look.current.yaw += (e.clientX - last.x) * 0.0042;
      look.current.pitch = clamp(look.current.pitch + (e.clientY - last.y) * 0.0036, -1.3, 1.3);
      last = { x: e.clientX, y: e.clientY };
    };
    const pu = () => (last = null);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", blur);
    el.addEventListener("pointerdown", pd);
    el.addEventListener("pointermove", pm);
    el.addEventListener("pointerup", pu);
    el.addEventListener("pointercancel", pu);
    return () => {
      keys.clear();
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
      window.removeEventListener("blur", blur);
      el.removeEventListener("pointerdown", pd);
      el.removeEventListener("pointermove", pm);
      el.removeEventListener("pointerup", pu);
      el.removeEventListener("pointercancel", pu);
    };
  }, [el]);

  useFrame(({ camera: cam }, delta) => {
    const dt = Math.min(delta, 0.05);
    let [mx, my] = [pad.x, pad.y];
    for (const k of down.current) {
      if (KEYS[k]) {
        mx += KEYS[k][0];
        my += KEYS[k][1];
      }
      if (TURN[k]) look.current.yaw += TURN[k] * dt * 1.7;
    }
    const { yaw, pitch } = look.current;
    const l = Math.hypot(mx, my);
    if (l > 0.05) {
      const v = (1.7 * dt) / Math.max(1, l);
      const dx = (Math.cos(yaw) * mx - Math.sin(yaw) * my) * v;
      const dz = (-Math.sin(yaw) * mx - Math.cos(yaw) * my) * v;
      const p = cam.position;
      const ok = (x: number, z: number) =>
        solid.every((s) => distToSegment({ x, z }, s.a, s.b) > BODY || distToSegment({ x, z }, s.a, s.b) > distToSegment(p, s.a, s.b)) &&
        furniture.every((q) => !inPoly({ x, z }, q) || inPoly(p, q));
      // Slide along whatever is in the way.
      if (ok(p.x + dx, p.z)) p.x += dx;
      if (ok(p.x, p.z + dz)) p.z += dz;
    }
    cam.rotation.set(pitch, yaw, 0, "YXZ");
  });
  return null;
}
