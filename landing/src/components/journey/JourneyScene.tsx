"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { createContext, useContext, useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import { backOut, easeOut, seg } from "./stages";
import {
  bubbleTexture,
  glowTexture,
  phoneScreenTexture,
  qrTexture,
  signTexture,
  typingTexture,
  vendTexture,
  windowTexture,
} from "./textures";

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

/** Deterministic RNG so particles look the same on every load (and in the ad renders). */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}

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
  const sceneTime = useSceneTime();
  useFrame(({ camera, size, scene, clock }, dt) => {
    const t = sceneTime(clock.elapsedTime);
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
    // slow handheld drift so the frame never feels frozen
    _p.x += Math.sin(t * 0.37) * 0.06;
    _p.y += Math.sin(t * 0.53) * 0.04;
    // short shake when "Vendu." lands
    const hit = seg(p, 0.9, 0.95);
    if (hit > 0 && hit < 1) {
      const amp = (1 - hit) * 0.05;
      _p.x += Math.sin(hit * 60) * amp;
      _p.y += Math.cos(hit * 47) * amp;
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
  const winTex = useMemo(() => windowsLayout.map((_, i) => windowTexture(i, true)), []);
  const darkWinTex = useMemo(() => windowTexture(0, false), []);
  const ping = useRef<THREE.Mesh>(null);
  const pingMat = useRef<THREE.MeshBasicMaterial>(null);
  const qrFrame = useRef<THREE.MeshBasicMaterial>(null);
  const puddleBlue = useRef<THREE.MeshBasicMaterial>(null);
  const puddleWarm = useRef<THREE.MeshBasicMaterial>(null);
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
      const alwaysOn = windowsLayout[i][2];
      const on = alwaysOn ? 1 : seg(p, 0.26 + i * 0.03, 0.32 + i * 0.03);
      // dark panes switch to the warm texture as the neighbours turn their lights on
      const tex = on > 0.02 ? winTex[i] : darkWinTex;
      if (m.map !== tex) {
        m.map = tex;
        m.emissiveMap = tex;
        m.needsUpdate = true;
      }
      m.emissiveIntensity = on > 0.02 ? (alwaysOn ? 0.75 : 0.55 * on) : 0.25 + Math.sin(elapsed * 7 + i) * 0.04;
    });
    // wet pavement picks up the sign and the shop window
    if (puddleBlue.current) puddleBlue.current.opacity = level * 0.5;
    if (puddleWarm.current) puddleWarm.current.opacity = shop * 0.35;
    // QR plate pings twice before the scan (0.36 → 0.46)
    const q = seg(p, 0.36, 0.46);
    const phase = (q * 2) % 1;
    if (ping.current) {
      ping.current.visible = q > 0 && q < 1;
      ping.current.scale.setScalar(1 + phase * 1.6);
    }
    if (pingMat.current) pingMat.current.opacity = (1 - phase) * 0.9;
    if (qrFrame.current) qrFrame.current.opacity = Math.max(seg(p, 0.34, 0.38) - seg(p, 0.56, 0.62), 0) * 0.9;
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
            map={darkWinTex}
            emissiveMap={darkWinTex}
            color="#3a3a44"
            emissive="#ffffff"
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
      {/* blue frame + ping rings around the QR while it is being scanned */}
      <mesh position={[-1.9, 1.2, 0.085]}>
        <ringGeometry args={[0.36, 0.39, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial ref={qrFrame} color="#6b8bff" transparent opacity={0} toneMapped={false} />
      </mesh>
      <mesh ref={ping} position={[-1.9, 1.2, 0.09]} visible={false}>
        <ringGeometry args={[0.36, 0.38, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial ref={pingMat} color="#6b8bff" transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
      {/* reflections on the wet pavement */}
      <mesh position={[0, 0.125, 1.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7, 2.8]} />
        <meshBasicMaterial ref={puddleBlue} map={glowTex} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh position={[-0.7, 0.13, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[4.5, 1.8]} />
        <meshBasicMaterial ref={puddleWarm} map={warmGlow} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} />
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
  const nTex = useMemo(() => [windowTexture(1, true), windowTexture(2, true), windowTexture(0, false)], []);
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
        [-5.4, 6.8, 0], [-7.8, 3.6, 1], [-5.4, 3.6, 2], [-7.8, 6.8, 2], [5.6, 4.4, 1], [7.9, 2.0, 0], [7.9, 4.4, 2],
      ].map(([x, y, k], i) => (
        <mesh key={i} position={[x, y, -0.28]}>
          <boxGeometry args={[0.9, 1.04, 0.05]} />
          <meshStandardMaterial map={nTex[k]} emissiveMap={nTex[k]} color="#2a2a33" emissive="#ffffff" emissiveIntensity={k === 2 ? 0.2 : 0.45} />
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
        <mesh position={[0, 0.13, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.4, 3.4]} />
          <meshBasicMaterial map={lampGlow} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Dust in the air, lit by the sign. Cheap: one Points draw call. */
function Dust({ smoothRef }: { smoothRef: MutableRefObject<number> }) {
  const COUNT = 160;
  const tex = useMemo(() => glowTexture("#c9d3ff"), []);
  const base = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: COUNT }, () => [(r() - 0.5) * 9, r() * 6.5, r() * 6 - 0.2, r() * Math.PI * 2, 0.15 + r() * 0.25]);
  }, []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    return g;
  }, []);
  const mat = useRef<THREE.PointsMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const sceneTime = useSceneTime();
  useFrame(({ clock }) => {
    const t = sceneTime(clock.elapsedTime);
    if (!pts.current) return;
    const pos = pts.current.geometry.attributes.position as THREE.BufferAttribute;
    base.forEach(([x, y, z, ph, sp], i) => {
      pos.setXYZ(i, x + Math.sin(t * sp + ph) * 0.25, (y + t * sp * 0.25) % 6.5, z + Math.cos(t * sp * 0.8 + ph) * 0.2);
    });
    pos.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.15 + seg(smoothRef.current, 0.18, 0.32) * 0.55;
  });
  return (
    <points ref={pts} geometry={geo}>
      <pointsMaterial
        ref={mat}
        map={tex}
        size={0.07}
        sizeAttenuation
        transparent
        opacity={0.15}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        toneMapped={false}
      />
    </points>
  );
}

// QR plate, in PhoneAndSale's local space (group sits at [0.3, 0, 2.6])
const QR_LOCAL = new THREE.Vector3(-2.2, 1.2, -2.5);
const _up = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _ph = new THREE.Vector3();

function PhoneAndSale({ smoothRef }: { smoothRef: MutableRefObject<number> }) {
  const screenTex = useMemo(() => {
    const t = phoneScreenTexture();
    t.repeat.set(1, 0.8); // show 80% of the page, scroll the rest into view
    t.offset.set(0, 0.2);
    return t;
  }, []);
  const bubbleTex = useMemo(() => bubbleTexture(undefined, false), []);
  const bubbleReadTex = useMemo(() => bubbleTexture(undefined, true), []);
  const typingTex = useMemo(() => typingTexture(), []);
  const vendTex = useMemo(() => vendTexture(), []);
  const ringGlowTex = useMemo(() => glowTexture("#2a4dff"), []);
  const sparkTex = useMemo(() => glowTexture("#dfe5ff"), []);
  const phone = useRef<THREE.Group>(null);
  const screenMat = useRef<THREE.MeshBasicMaterial>(null);
  const beam = useRef<THREE.Mesh>(null);
  const beamMat = useRef<THREE.MeshBasicMaterial>(null);
  const packet = useRef<THREE.Mesh>(null);
  const tap = useRef<THREE.Mesh>(null);
  const tapMat = useRef<THREE.MeshBasicMaterial>(null);
  const typing = useRef<THREE.Group>(null);
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  const bubble = useRef<THREE.Group>(null);
  const bubbleMat = useRef<THREE.MeshBasicMaterial>(null);
  const ring = useRef<THREE.Group>(null);
  const ringInner = useRef<THREE.Mesh>(null);
  const ringGlow = useRef<THREE.MeshBasicMaterial>(null);
  const ringLight = useRef<THREE.PointLight>(null);
  const stamp = useRef<THREE.Mesh>(null);
  const burstMat = useRef<THREE.PointsMaterial>(null);
  const burstPts = useRef<THREE.Points>(null);

  // "Vendu." burst: fixed directions, position = progress along them (scroll-reversible)
  const BURST = 70;
  const burstDirs = useMemo(() => {
    const r = rng(29);
    return Array.from({ length: BURST }, () => {
      const a = r() * Math.PI * 2;
      const d = 1.2 + r() * 1.6;
      return [Math.cos(a) * d, Math.sin(a) * d, (r() - 0.3) * 0.8];
    });
  }, []);
  const burstGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(BURST * 3), 3));
    return g;
  }, []);

  const sceneTime = useSceneTime();
  useFrame(({ clock, size }) => {
    const portrait = size.width < size.height;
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
    if (screenMat.current) {
      screenMat.current.color.setScalar(0.25 + 0.75 * seg(p, 0.46, 0.53));
      // the menu scrolls down to the "Réserver" button
      if (screenMat.current.map) screenMat.current.map.offset.y = 0.2 * (1 - easeOut(seg(p, 0.53, 0.6)));
    }

    // scan beam QR → phone (0.42 → 0.54), with a data packet travelling along it
    const bm = seg(p, 0.42, 0.46) * (1 - seg(p, 0.52, 0.55));
    if (beam.current && phone.current) {
      _ph.copy(phone.current.position);
      _dir.subVectors(_ph, QR_LOCAL);
      const len = _dir.length();
      beam.current.position.copy(QR_LOCAL).addScaledVector(_dir, 0.5);
      beam.current.quaternion.setFromUnitVectors(_up, _dir.normalize());
      beam.current.scale.set(1, len, 1);
      beam.current.visible = bm > 0.001;
      if (packet.current) {
        const f = (t * 1.2) % 1;
        packet.current.position.copy(QR_LOCAL).lerp(_ph, f);
        packet.current.visible = bm > 0.001;
      }
    }
    if (beamMat.current) beamMat.current.opacity = bm * (0.55 + Math.sin(t * 14) * 0.1);

    // finger tap on "Réserver une table" (0.6 → 0.64)
    const tp = seg(p, 0.6, 0.64);
    if (tap.current) {
      tap.current.visible = tp > 0 && tp < 1;
      tap.current.scale.setScalar(0.15 + easeOut(tp) * 0.85);
    }
    if (tapMat.current) tapMat.current.opacity = (1 - tp) * 0.8;

    // typing… (0.62 → 0.67), then the message pops (0.66 → 0.71)
    const ty = seg(p, 0.615, 0.635) * (1 - seg(p, 0.65, 0.66));
    if (typing.current) {
      typing.current.position.set(portrait ? -0.35 : -0.6, portrait ? 2.55 : 2.35, 0.35);
      typing.current.scale.setScalar(Math.max(0.0001, backOut(ty)));
      typing.current.visible = ty > 0.001;
    }
    dots.current.forEach((d, i) => {
      if (d) d.position.y = Math.max(0, Math.sin(t * 9 - i * 0.9)) * 0.05;
    });
    // bubble flies into the phone as the ring arrives (0.8 → 0.86)
    const out = easeOut(seg(p, 0.79, 0.86));
    if (bubble.current) {
      const b = (portrait ? 1 : 1.3) * backOut(seg(p, 0.66, 0.71)) * (1 - out);
      bubble.current.scale.setScalar(Math.max(0.0001, b));
      bubble.current.visible = b > 0.001;
      bubble.current.position.set(
        // portrait: overlap the phone's corner like a notification, so it stays in the narrow frame
        THREE.MathUtils.lerp(portrait ? -0.8 : -1.55, 0, out),
        THREE.MathUtils.lerp(portrait ? 2.55 : 2.35, 1.75, out) + Math.sin(t * 1.6) * 0.03,
        0.35,
      );
    }
    if (bubbleMat.current) {
      const read = p > 0.74 ? bubbleReadTex : bubbleTex; // ticks turn blue once read
      if (bubbleMat.current.map !== read) {
        bubbleMat.current.map = read;
        bubbleMat.current.needsUpdate = true;
      }
    }

    // chrome ring + "Vendu." 0.82 → 0.92
    const v = seg(p, 0.82, 0.9);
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
      // slams in from large and tilted
      const s = easeOut(seg(p, 0.88, 0.92));
      stamp.current.scale.setScalar(s > 0 ? THREE.MathUtils.lerp(2.6, 1, s) : 0.0001);
      stamp.current.rotation.z = THREE.MathUtils.lerp(-0.5, -0.14, s);
      stamp.current.visible = s > 0.001;
      const m = stamp.current.material as THREE.MeshBasicMaterial;
      m.opacity = s;
    }
    // sparks burst out of the ring when the stamp lands
    const bu = seg(p, 0.9, 0.99);
    if (burstPts.current) {
      const pos = burstPts.current.geometry.attributes.position as THREE.BufferAttribute;
      const e = easeOut(bu);
      burstDirs.forEach(([x, y, z], i) => pos.setXYZ(i, x * e, 1.75 + y * e - bu * bu * 0.6, -0.4 + z * e));
      pos.needsUpdate = true;
    }
    if (burstMat.current) burstMat.current.opacity = bu > 0 ? 1 - bu : 0;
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

      <points ref={burstPts} geometry={burstGeo}>
        <pointsMaterial
          ref={burstMat}
          map={sparkTex}
          size={0.22}
          sizeAttenuation
          transparent
          opacity={0}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </points>

      {/* scan beam (unit cylinder stretched between the QR plate and the phone) */}
      <mesh ref={beam} visible={false}>
        <cylinderGeometry args={[0.09, 0.02, 1, 16, 1, true]} />
        <meshBasicMaterial ref={beamMat} color="#6b8bff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={packet} visible={false}>
        <planeGeometry args={[0.6, 0.6]} />
        <meshBasicMaterial map={sparkTex} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>

      <group ref={phone} position={[0, -2.4, 0]}>
        <RoundedBox args={[1.08, 2.2, 0.1]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color="#0e0e12" metalness={0.8} roughness={0.25} />
        </RoundedBox>
        <mesh position={[0, 0, 0.052]}>
          <planeGeometry args={[0.98, 2.08]} />
          <meshBasicMaterial ref={screenMat} map={screenTex} toneMapped={false} />
        </mesh>
        {/* tap ripple on the CTA */}
        <mesh ref={tap} position={[0.1, -0.8, 0.058]} visible={false}>
          <ringGeometry args={[0.1, 0.16, 40]} />
          <meshBasicMaterial ref={tapMat} color="#ffffff" transparent opacity={0} toneMapped={false} depthWrite={false} />
        </mesh>
      </group>

      {/* typing indicator */}
      <group ref={typing} position={[-0.6, 2.35, 0.35]} visible={false}>
        <mesh>
          <planeGeometry args={[0.6, 0.3]} />
          <meshBasicMaterial map={typingTex} transparent toneMapped={false} />
        </mesh>
        {[-0.13, 0, 0.13].map((x, i) => (
          <mesh
            key={x}
            position={[x, 0, 0.01]}
            ref={(m) => {
              dots.current[i] = m;
            }}
          >
            <circleGeometry args={[0.035, 16]} />
            <meshBasicMaterial color="#8a8a94" toneMapped={false} />
          </mesh>
        ))}
      </group>

      <group ref={bubble} position={[-1.35, 2.35, 0.35]} visible={false}>
        <mesh>
          <planeGeometry args={[1.85, 0.53]} />
          <meshBasicMaterial ref={bubbleMat} map={bubbleTex} transparent toneMapped={false} />
        </mesh>
      </group>

      <mesh ref={stamp} position={[0.85, 0.95, 0.5]} rotation={[0, 0, -0.14]} visible={false}>
        <planeGeometry args={[1.5, 0.56]} />
        <meshBasicMaterial map={vendTex} transparent opacity={0} toneMapped={false} />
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
      <Dust smoothRef={smoothRef} />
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
