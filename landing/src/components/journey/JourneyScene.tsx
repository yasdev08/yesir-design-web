"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { createContext, useContext, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { backOut, easeOut, seg } from "./stages";
import { bubbleTexture, glowTexture, phoneScreenTexture, qrTexture, signTexture, vendTexture } from "./textures";

export type ProgressRef = MutableRefObject<number>;
export type CameraKey = [number, [number, number, number], [number, number, number]];

/**
 * Render mode (video ads): time comes from timeRef instead of the clock, no scroll damping,
 * optional custom camera path and a vertical "lift" that pushes the subject down the frame.
 */
export interface RenderMode {
  timeRef: MutableRefObject<number>;
  keys?: CameraKey[];
  lift?: number;
}
const RenderCtx = createContext<RenderMode | null>(null);
const useSceneTime = () => {
  const r = useContext(RenderCtx);
  return (clockTime: number) => (r ? r.timeRef.current : clockTime);
};

/* Camera path: [progress, position, lookAt] */
const KEYS: CameraKey[] = [
  [0.0, [0, 2.2, 14.5], [0, 2.6, 0]],
  [0.2, [-1.2, 2.4, 10.5], [0, 3.0, 0]],
  [0.36, [-2.4, 2.9, 7.6], [0, 3.3, 0]],
  [0.52, [0.6, 1.9, 6.9], [0.3, 1.7, 2.6]],
  [0.7, [1.8, 2.1, 6.4], [0.1, 2.0, 2.6]],
  [0.86, [0.2, 1.9, 7.4], [0.3, 1.8, 2.6]],
  [1.0, [0.2, 2.0, 7.9], [0.3, 1.8, 2.6]],
];

const _p = new THREE.Vector3();
const _l = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

function sampleCamera(p: number, keys: CameraKey[] = KEYS) {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1][0]) i++;
  const [p0, pos0, look0] = keys[i];
  const [p1, pos1, look1] = keys[i + 1];
  const t = THREE.MathUtils.smootherstep(p, p0, p1);
  _p.lerpVectors(_a.fromArray(pos0), _b.fromArray(pos1), t);
  _l.lerpVectors(_a.fromArray(look0), _b.fromArray(look1), t);
}

function CameraRig({ progressRef, smoothRef }: { progressRef: ProgressRef; smoothRef: MutableRefObject<number> }) {
  const render = useContext(RenderCtx);
  useFrame(({ camera, size, scene }, dt) => {
    if (render || smoothRef.current < 0) smoothRef.current = progressRef.current;
    // damp the scroll value so the camera glides
    else smoothRef.current = THREE.MathUtils.damp(smoothRef.current, progressRef.current, 4.5, Math.min(dt, 0.05));
    const p = smoothRef.current;
    sampleCamera(p, render?.keys);
    const aspect = size.width / size.height;
    if (render?.lift) {
      _p.y += render.lift;
      _l.y += render.lift;
    }
    if (render?.keys) {
      // custom paths are framed for their own aspect ratio
    } else if (aspect < 1) {
      // portrait: pull back along the view axis so the subject fits the narrow width
      const kMax = Math.max(1, 0.92 / aspect);
      const k = 1 + (kMax - 1) * THREE.MathUtils.lerp(0.25, 1, seg(p, 0.15, 0.45));
      _a.subVectors(_p, _l).multiplyScalar(k);
      _p.copy(_l).add(_a);
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.near = 13 * k;
        scene.fog.far = 32 * k;
      }
    } else if (aspect > 1.2) {
      // landscape: slide the subject to the right, captions live on the left
      const shift = 0.95 * seg(p, 0.36, 0.52);
      _p.x -= shift;
      _l.x -= shift;
    }
    camera.position.copy(_p);
    camera.lookAt(_l);
  });
  return null;
}

const windowsLayout: [number, number, boolean][] = [
  [-1.9, 4.9, false], [0, 4.9, true], [1.9, 4.9, false],
  [-1.9, 6.4, true], [0, 6.4, false], [1.9, 6.4, false],
];

function Storefront({ smoothRef }: { smoothRef: MutableRefObject<number> }) {
  const signTex = useMemo(() => signTexture(), []);
  const glowTex = useMemo(() => glowTexture("#6b8bff"), []);
  const warmGlow = useMemo(() => glowTexture("#ffb35c"), []);
  const qrTex = useMemo(() => qrTexture(), []);
  const signMat = useRef<THREE.MeshStandardMaterial>(null);
  const ledMat = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const shopMat = useRef<THREE.MeshStandardMaterial>(null);
  const shopGlow = useRef<THREE.MeshBasicMaterial>(null);
  const signLight = useRef<THREE.PointLight>(null);
  const winMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);

  const sceneTime = useSceneTime();
  useFrame(({ clock }) => {
    const elapsed = sceneTime(clock.elapsedTime);
    const p = smoothRef.current;
    // sign turns on between 0.18 and 0.30, with a neon flicker
    const on = seg(p, 0.18, 0.3);
    const flicker = on > 0 && on < 1 ? (Math.sin(elapsed * 60) > 0.2 ? 1 : 0.25) : 1;
    const level = on * flicker;
    if (signMat.current) signMat.current.emissiveIntensity = 0.04 + level * 2.6;
    if (ledMat.current) ledMat.current.opacity = 0.15 + level * 0.85;
    if (glowMat.current) glowMat.current.opacity = level * 0.9;
    if (signLight.current) signLight.current.intensity = level * 30;
    const shop = seg(p, 0.24, 0.4);
    if (shopMat.current) shopMat.current.emissiveIntensity = 0.05 + shop * 0.9;
    if (shopGlow.current) shopGlow.current.opacity = shop * 0.35;
    winMats.current.forEach((m, i) => {
      if (!m) return;
      const base = windowsLayout[i][2] ? 0.38 : 0;
      m.emissiveIntensity = base + seg(p, 0.26 + i * 0.02, 0.34 + i * 0.02) * (base ? 0 : 0.32);
    });
  });

  return (
    <group>
      {/* main building */}
      <mesh position={[0, 3.75, -0.5]}>
        <boxGeometry args={[6.4, 7.5, 1]} />
        <meshStandardMaterial color="#1a1a21" roughness={0.85} />
      </mesh>
      {/* cornice */}
      <mesh position={[0, 7.55, -0.35]}>
        <boxGeometry args={[6.8, 0.25, 1.3]} />
        <meshStandardMaterial color="#121217" roughness={0.8} />
      </mesh>
      {/* upper windows */}
      {windowsLayout.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.02]}>
          <boxGeometry args={[1.0, 1.15, 0.05]} />
          <meshStandardMaterial
            ref={(m) => {
              winMats.current[i] = m;
            }}
            color="#0c0c11"
            emissive="#ffb35c"
            emissiveIntensity={0}
            roughness={0.3}
          />
        </mesh>
      ))}
      {/* shop window */}
      <mesh position={[-0.7, 1.3, 0.03]}>
        <boxGeometry args={[3.4, 2.1, 0.05]} />
        <meshStandardMaterial ref={shopMat} color="#0b0b10" emissive="#ffae55" emissiveIntensity={0.05} roughness={0.15} metalness={0.2} />
      </mesh>
      <mesh position={[-0.7, 1.3, 0.3]}>
        <planeGeometry args={[5, 3.2]} />
        <meshBasicMaterial ref={shopGlow} map={warmGlow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* window frame */}
      {[
        [-0.7, 2.38, 3.6, 0.08],
        [-0.7, 0.22, 3.6, 0.08],
        [-2.44, 1.3, 0.08, 2.2],
        [1.04, 1.3, 0.08, 2.2],
      ].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.07]}>
          <boxGeometry args={[w, h, 0.06]} />
          <meshStandardMaterial color="#2c2c34" metalness={0.6} roughness={0.4} />
        </mesh>
      ))}
      {/* QR plate on the window */}
      <mesh position={[-1.9, 1.2, 0.08]}>
        <planeGeometry args={[0.55, 0.55]} />
        <meshBasicMaterial map={qrTex} toneMapped={false} />
      </mesh>
      {/* door */}
      <mesh position={[2.0, 1.2, 0.04]}>
        <boxGeometry args={[1.1, 2.4, 0.06]} />
        <meshStandardMaterial color="#202028" roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[1.62, 1.2, 0.1]}>
        <boxGeometry args={[0.05, 0.5, 0.05]} />
        <meshStandardMaterial color="#c9cbd3" metalness={1} roughness={0.25} />
      </mesh>
      {/* sign box */}
      <group position={[0, 3.25, 0.12]}>
        <mesh>
          <boxGeometry args={[4.8, 0.95, 0.24]} />
          <meshStandardMaterial color="#111116" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.125]}>
          <planeGeometry args={[4.6, 0.86]} />
          <meshStandardMaterial
            ref={signMat}
            map={signTex}
            emissiveMap={signTex}
            emissive="#ffffff"
            emissiveIntensity={0.04}
            toneMapped={false}
          />
        </mesh>
        {/* blue LED strip under the sign */}
        <mesh position={[0, -0.52, 0.1]}>
          <boxGeometry args={[4.8, 0.05, 0.05]} />
          <meshBasicMaterial ref={ledMat} color="#3d5cff" transparent opacity={0.15} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.3]}>
          <planeGeometry args={[9, 3.6]} />
          <meshBasicMaterial ref={glowMat} map={glowTex} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <pointLight ref={signLight} position={[0, -0.6, 1.6]} color="#a9b8ff" intensity={0} distance={9} decay={1.6} />
      </group>
      {/* awning */}
      <mesh position={[-0.7, 2.62, 0.45]} rotation={[0.32, 0, 0]}>
        <boxGeometry args={[3.9, 0.06, 0.95]} />
        <meshStandardMaterial color="#0f0f13" roughness={0.7} />
      </mesh>
    </group>
  );
}

function Street() {
  const lampGlow = useMemo(() => glowTexture("#ffcf8a"), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]}>
        <planeGeometry args={[60, 30]} />
        <meshStandardMaterial color="#0d0d11" roughness={0.95} />
      </mesh>
      {/* sidewalk */}
      <mesh position={[0, 0.06, 1.6]}>
        <boxGeometry args={[30, 0.12, 3.2]} />
        <meshStandardMaterial color="#17171c" roughness={0.9} />
      </mesh>
      {/* neighbours */}
      <mesh position={[-6.9, 4.6, -0.8]}>
        <boxGeometry args={[7, 9.2, 1]} />
        <meshStandardMaterial color="#111116" roughness={0.9} />
      </mesh>
      <mesh position={[6.8, 3.2, -0.8]}>
        <boxGeometry args={[6.6, 6.4, 1]} />
        <meshStandardMaterial color="#121218" roughness={0.9} />
      </mesh>
      {[
        [-5.4, 6.8], [-7.8, 3.6], [5.6, 4.4], [7.9, 2.0],
      ].map(([x, y], i) => (
        <mesh key={i} position={[x, y, -0.28]}>
          <boxGeometry args={[0.9, 1.0, 0.05]} />
          <meshStandardMaterial color="#0c0c11" emissive="#ffb35c" emissiveIntensity={i % 2 ? 0.12 : 0.24} />
        </mesh>
      ))}
      {/* street lamp */}
      <group position={[-4.3, 0, 2.6]}>
        <mesh position={[0, 2.2, 0]}>
          <cylinderGeometry args={[0.05, 0.07, 4.4, 8]} />
          <meshStandardMaterial color="#222228" metalness={0.6} roughness={0.5} />
        </mesh>
        <mesh position={[0, 4.45, 0]}>
          <sphereGeometry args={[0.16, 12, 12]} />
          <meshBasicMaterial color="#ffd9a0" toneMapped={false} />
        </mesh>
        <mesh position={[0, 4.45, 0.05]}>
          <planeGeometry args={[2.4, 2.4]} />
          <meshBasicMaterial map={lampGlow} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <pointLight position={[0, 4.2, 0]} color="#ffc98a" intensity={14} distance={9} decay={1.6} />
      </group>
    </group>
  );
}

function PhoneAndSale({ smoothRef }: { smoothRef: MutableRefObject<number> }) {
  const screenTex = useMemo(() => phoneScreenTexture(), []);
  const bubbleTex = useMemo(() => bubbleTexture(), []);
  const vendTex = useMemo(() => vendTexture(), []);
  const ringGlowTex = useMemo(() => glowTexture("#2a4dff"), []);
  const phone = useRef<THREE.Group>(null);
  const screenMat = useRef<THREE.MeshBasicMaterial>(null);
  const bubble = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Group>(null);
  const ringInner = useRef<THREE.Mesh>(null);
  const ringGlow = useRef<THREE.MeshBasicMaterial>(null);
  const ringLight = useRef<THREE.PointLight>(null);
  const stamp = useRef<THREE.Mesh>(null);
  const scan = useRef<THREE.Mesh>(null);

  const sceneTime = useSceneTime();
  useFrame(({ clock }) => {
    const p = smoothRef.current;
    const t = sceneTime(clock.elapsedTime);
    // phone rises 0.38 → 0.52
    const rise = easeOut(seg(p, 0.38, 0.52));
    if (phone.current) {
      phone.current.position.y = THREE.MathUtils.lerp(-2.4, 1.75, rise) + Math.sin(t * 1.4) * 0.03 * rise;
      phone.current.rotation.y = THREE.MathUtils.lerp(-0.9, -0.16, rise) + Math.sin(t * 0.8) * 0.03;
      phone.current.rotation.x = THREE.MathUtils.lerp(0.5, -0.04, rise);
      phone.current.visible = rise > 0.001;
    }
    if (screenMat.current) screenMat.current.color.setScalar(0.25 + 0.75 * seg(p, 0.46, 0.53));
    // scan line sweeps the screen once the phone is up
    if (scan.current) {
      const s = seg(p, 0.5, 0.58);
      scan.current.visible = s > 0 && s < 1;
      scan.current.position.y = THREE.MathUtils.lerp(0.95, -0.95, s);
    }
    // WhatsApp bubble pops 0.63 → 0.69
    if (bubble.current) {
      const b = backOut(seg(p, 0.63, 0.69));
      bubble.current.scale.setScalar(Math.max(0.0001, b));
      bubble.current.visible = b > 0.001;
      bubble.current.position.y = 2.95 + Math.sin(t * 1.6) * 0.03;
    }
    // chrome ring + "Vendu." 0.8 → 0.9
    const v = seg(p, 0.8, 0.9);
    if (ring.current) {
      ring.current.scale.setScalar(Math.max(0.0001, backOut(v)));
      ring.current.visible = v > 0.001;
    }
    if (ringInner.current) {
      // halo that keeps turning: wobble on x/y so the chrome reflections sweep
      ringInner.current.rotation.x = Math.sin(t * 0.9) * 0.42;
      ringInner.current.rotation.y = Math.cos(t * 0.7) * 0.5;
      ringInner.current.rotation.z = t * 0.6;
    }
    if (ringGlow.current) ringGlow.current.opacity = v * (0.75 + Math.sin(t * 2) * 0.1);
    if (ringLight.current) ringLight.current.intensity = v * 18;
    if (stamp.current) {
      const s = backOut(seg(p, 0.86, 0.92));
      stamp.current.scale.setScalar(Math.max(0.0001, s));
      stamp.current.visible = s > 0.001;
    }
  });

  return (
    <group position={[0.3, 0, 2.6]}>
      {/* ring + glow sit behind the phone */}
      <group ref={ring} position={[0, 1.75, -0.7]}>
        <mesh position={[0, 0, -0.4]}>
          <planeGeometry args={[6.5, 6.5]} />
          <meshBasicMaterial ref={ringGlow} map={ringGlowTex} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
        <mesh ref={ringInner}>
          <torusGeometry args={[1.62, 0.1, 32, 160]} />
          <meshStandardMaterial color="#ffffff" metalness={1} roughness={0.08} envMapIntensity={2.2} />
        </mesh>
        <pointLight ref={ringLight} color="#2a4dff" intensity={0} distance={6} decay={1.4} position={[0, 0, 0.6]} />
      </group>

      <group ref={phone} position={[0, -2.4, 0]}>
        <RoundedBox args={[1.08, 2.2, 0.1]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color="#0e0e12" metalness={0.8} roughness={0.25} />
        </RoundedBox>
        <mesh position={[0, 0, 0.052]}>
          <planeGeometry args={[0.98, 2.08]} />
          <meshBasicMaterial ref={screenMat} map={screenTex} toneMapped={false} />
        </mesh>
        <mesh ref={scan} position={[0, 0, 0.056]}>
          <planeGeometry args={[0.98, 0.03]} />
          <meshBasicMaterial color="#6b8bff" transparent opacity={0.9} toneMapped={false} />
        </mesh>
      </group>

      <group ref={bubble} position={[-0.55, 2.95, 0.35]}>
        <mesh position={[-0.2, 0, 0]}>
          <planeGeometry args={[1.85, 0.53]} />
          <meshBasicMaterial map={bubbleTex} transparent toneMapped={false} />
        </mesh>
      </group>

      <mesh ref={stamp} position={[0.85, 0.95, 0.5]} rotation={[0, 0, -0.14]}>
        <planeGeometry args={[1.5, 0.56]} />
        <meshBasicMaterial map={vendTex} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function Scene({ progressRef }: { progressRef: ProgressRef }) {
  const smoothRef = useRef(-1); // -1 = snap to the scroll position on the first frame
  return (
    <>
      <color attach="background" args={["#0b0b0d"]} />
      <fog attach="fog" args={["#0b0b0d", 13, 32]} />
      <ambientLight intensity={0.35} color="#8090c0" />
      <directionalLight position={[-6, 9, 8]} intensity={0.35} color="#9aa8ff" />
      {/* Procedural studio env (no HDR download) for the chrome ring reflections */}
      <Environment resolution={128} frames={1}>
        <Lightformer intensity={3} color="#ffffff" position={[0, 4, 4]} scale={[8, 1.2, 1]} />
        <Lightformer intensity={2.2} color="#2a4dff" position={[-5, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer intensity={1.4} color="#ffffff" position={[5, -1, 3]} scale={[2, 4, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 0, 6]} scale={3} />
        <Lightformer intensity={1.2} color="#6b8bff" position={[0, -4, 1]} rotation-x={Math.PI / 2} scale={[10, 3, 1]} />
      </Environment>
      <CameraRig progressRef={progressRef} smoothRef={smoothRef} />
      <Street />
      <Storefront smoothRef={smoothRef} />
      <PhoneAndSale smoothRef={smoothRef} />
    </>
  );
}

/** Mounted only when the section is near the viewport (see JourneySection). */
export default function JourneyScene({
  progressRef,
  active,
  onReady,
  render,
}: {
  progressRef: ProgressRef;
  active: boolean;
  onReady?: () => void;
  render?: RenderMode;
}) {
  useEffect(() => {
    // make sure brand fonts are ready before the canvas textures are drawn
    void document.fonts?.ready;
  }, []);
  return (
    <Canvas
      dpr={render ? 1 : [1, 1.5]}
      frameloop={render ? "never" : active ? "always" : "never"}
      gl={{ antialias: true, powerPreference: "high-performance", alpha: false, preserveDrawingBuffer: Boolean(render) }}
      camera={{ fov: 42, near: 0.1, far: 60, position: [0, 2.2, 14.5] }}
      onCreated={() => onReady?.()}
    >
      <RenderCtx.Provider value={render ?? null}>
        <Scene progressRef={progressRef} />
      </RenderCtx.Provider>
    </Canvas>
  );
}
