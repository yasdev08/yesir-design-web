"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useMediaUrl } from "@/store/media";
import { CATALOG } from "../core/catalog";
import { buildWalls, layoutBounds, roomAt, type WallInfo } from "../core/geometry";
import { sunPosition } from "../core/sun";
import type { Layout, PlanImage } from "../core/types";
import { useEditor } from "../editor-store";
import { bridge } from "./bridge";
import { Cameras } from "./Cameras";
import { Objects, RoomDims, SelectionTools } from "./Objects";
import { Structure } from "./Structure";

export default function Scene({ flagged, dark }: { flagged: Set<string>; dark: boolean }) {
  const layout = useEditor((s) => s.layout);
  const furnished = useEditor((s) => s.furnished);
  const walking = useEditor((s) => s.camera === "walk");
  const { rooms, openings } = layout;
  const walls = useMemo(() => buildWalls({ rooms, openings }), [rooms, openings]);
  return (
    <Canvas
      shadows={{ type: THREE.PCFShadowMap }}
      frameloop={walking ? "always" : "demand"}
      dpr={[1, 1.75]}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 38, near: 0.1, far: 400, position: [8, 9, 10] }}
      onPointerMissed={(e) => e.type === "click" && !useEditor.getState().dragItem && useEditor.getState().ui({ selection: null })}
      aria-label="3D view of the space"
    >
      <Lighting layout={layout} dark={dark} furnished={furnished} />
      <Bridge walls={walls} />
      <Cameras walls={walls} />
      <Structure walls={walls} rooms={rooms} />
      {furnished && <Objects objects={layout.objects} walls={walls} flagged={flagged} />}
      <SelectionTools walls={walls} />
      <RoomDims walls={walls} />
      {layout.plan?.visible && !walking && <PlanUnderlay plan={layout.plan} />}
    </Canvas>
  );
}

function Lighting({ layout, dark, furnished }: { layout: Layout; dark: boolean; furnished: boolean }) {
  const { env, rooms, objects } = layout;
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const walking = useEditor((s) => s.camera === "walk");

  // Soft studio reflections, generated locally rather than downloaded.
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);

  const sun = sunPosition(env);
  const day = Math.max(0, Math.min(1, (Math.sin(sun.altitude) + 0.05) * 3));
  const b = layoutBounds(rooms);
  const R = Math.hypot(b.w, b.d) / 2 + 2.5;
  const warm = new THREE.Color("#ffb46b").lerp(new THREE.Color("#fff6e8"), Math.min(1, Math.max(0, sun.altitude * 2)));
  // Outside, seen through windows on a visit, or the calm backdrop of the model view.
  const sky = walking
    ? new THREE.Color("#0b1326").lerp(new THREE.Color(sun.altitude < 0.2 ? "#e9c6a4" : "#bcd6ee"), day)
    : new THREE.Color(dark ? "#0a0f1c" : "#d3dae7");

  useFrame(() => {
    scene.environmentIntensity = 0.22 + day * 0.24;
  });

  const lamps = useMemo(() => pickLamps(layout, furnished), [layout, furnished]);
  return (
    <>
      <color attach="background" args={[sky]} />
      <hemisphereLight args={["#eef3ff", "#b9ab98", 0.3 + day * 0.45]} />
      <SunLight dir={sun.dir} center={[b.cx, b.cz]} radius={R} color={warm} intensity={day * 4.2} />
      {lamps.map((l, i) => (
        <pointLight key={i} position={l} intensity={env.lamps * (furnished && objects.length ? 5.2 : 4)} distance={9} decay={1.7} color="#fff1dc" />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.03, b.cz]} receiveShadow>
        <circleGeometry args={[Math.max(R * 3, 14), 64]} />
        <meshStandardMaterial color={walking ? "#8f9196" : dark ? "#0e1526" : "#c3ccdc"} roughness={1} />
      </mesh>
    </>
  );
}

function SunLight({ dir, center, radius, color, intensity }: { dir: { x: number; y: number; z: number }; center: [number, number]; radius: number; color: THREE.Color; intensity: number }) {
  const ref = useRef<THREE.DirectionalLight>(null);
  const [target] = useState(() => new THREE.Object3D());
  const r = Math.max(4, radius);
  useEffect(() => {
    const cam = ref.current?.shadow.camera;
    if (!cam) return;
    Object.assign(cam, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 6 });
    cam.updateProjectionMatrix();
  }, [r]);
  return (
    <>
      <primitive object={target} position={[center[0], 0, center[1]]} />
      <directionalLight
        ref={ref}
        target={target}
        position={[center[0] + dir.x * r * 3, Math.max(0.4, dir.y * r * 3), center[1] + dir.z * r * 3]}
        color={color}
        intensity={intensity}
        castShadow={intensity > 0.01}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
    </>
  );
}

/** Real-time lights are expensive: at most six, spread over the lamps that exist. */
function pickLamps(layout: Layout, furnished: boolean): [number, number, number][] {
  const lamps = furnished ? layout.objects.filter((o) => ["led-panel", "led-linear", "pendant", "floor-lamp"].includes(o.item)) : [];
  if (!lamps.length) {
    return layout.rooms.slice(0, 6).map((r) => {
      const b = layoutBounds([r]);
      return [b.cx, r.height - 0.35, b.cz];
    });
  }
  const step = Math.max(1, lamps.length / 6);
  const out: [number, number, number][] = [];
  for (let i = 0; i < lamps.length && out.length < 6; i += step) {
    const o = lamps[Math.floor(i)];
    const ceiling = CATALOG[o.item].mount === "ceiling";
    out.push([o.x, ceiling ? Math.max(1.6, Math.min(o.y - 0.15, (roomAt(layout.rooms, o)?.height ?? 2.8) - 0.3)) : o.h - 0.1, o.z]);
  }
  return out;
}

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const plane = new THREE.Plane();
const v = new THREE.Vector3();

function Bridge({ walls }: { walls: WallInfo[] }) {
  const { camera, gl, scene } = useThree();
  useEffect(() => {
    const aim = (cx: number, cy: number) => {
      const r = gl.domElement.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
    };
    bridge.ground = (cx, cy, height = 0) => {
      aim(cx, cy);
      plane.set(v.set(0, 1, 0), -height);
      const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
      return hit && hit.distanceTo(camera.position) < 120 ? { x: hit.x, z: hit.z } : null;
    };
    bridge.wall = (cx, cy) => {
      aim(cx, cy);
      let best: { d: number; wall: WallInfo; along: number; y: number } | null = null;
      for (const w of walls) {
        v.set(w.n.x, 0, w.n.z);
        // Only the inside face of a wall that faces us, which is also the only one drawn.
        if (ray.ray.direction.dot(v) >= -0.01) continue;
        plane.setFromNormalAndCoplanarPoint(v, new THREE.Vector3(w.a.x, 0, w.a.z));
        const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
        if (!hit) continue;
        const along = (hit.x - w.a.x) * w.dir.x + (hit.z - w.a.z) * w.dir.z;
        if (along < 0 || along > w.len || hit.y < 0 || hit.y > w.room.height) continue;
        const d = hit.distanceTo(camera.position);
        if (!best || d < best.d) best = { d, wall: w, along, y: hit.y };
      }
      return best;
    };
    bridge.capture = () => {
      // Read back in the same task as the render: no need for a preserved drawing buffer.
      gl.render(scene, camera);
      return gl.domElement.toDataURL("image/png");
    };
    return () => {
      bridge.ground = bridge.wall = bridge.capture = null;
    };
  }, [camera, gl, scene, walls]);
  return null;
}

function PlanUnderlay({ plan }: { plan: PlanImage }) {
  const url = useMediaUrl(plan.mediaId);
  const invalidate = useThree((s) => s.invalidate);
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) return;
    let live = true;
    new THREE.TextureLoader().load(url, (t) => {
      if (!live) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      setTex(t);
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [url, invalidate]);
  useEffect(() => () => tex?.dispose(), [tex]);
  if (!tex?.image) return null;
  const img = tex.image as HTMLImageElement;
  const [w, d] = [img.width * plan.scale, img.height * plan.scale];
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[plan.x + w / 2, 0.012, plan.z + d / 2]}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={tex} transparent opacity={plan.opacity} depthWrite={false} />
    </mesh>
  );
}
