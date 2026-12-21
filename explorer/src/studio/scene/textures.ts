import * as THREE from "three";
import type { FloorMaterial, WallMaterial } from "../core/types";
import { WALL_COLOR } from "./labels";

/** Every texture is drawn on a canvas: nothing to download, nothing to license. */
type Draw = (c: CanvasRenderingContext2D, s: number, rnd: () => number) => void;

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) % 4294967296;
    return a / 4294967296;
  };
}
function make(size: number, metres: number, draw: Draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size, seeded(size + Math.round(metres * 100)));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // Geometry UVs are in metres, so the texture covers `metres` of real surface.
  t.repeat.set(1 / metres, 1 / metres);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const shade = (hex: string, k: number) => `#${new THREE.Color(hex).multiplyScalar(k).getHexString()}`;

const tiles = (base: string, grout: string, n: number, speck = 0): Draw => (c, s, r) => {
  c.fillStyle = grout;
  c.fillRect(0, 0, s, s);
  const t = s / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      c.fillStyle = shade(base, 0.96 + r() * 0.05);
      c.fillRect(i * t + 1.5, j * t + 1.5, t - 3, t - 3);
    }
  for (let k = 0; k < speck; k++) {
    c.fillStyle = ["#77736c", "#a79d90", "#e9e4da", "#5b5a5c", "#c4b7a4"][Math.floor(r() * 5)];
    c.beginPath();
    c.ellipse(r() * s, r() * s, 1 + r() * 3.4, 1 + r() * 2.4, r() * 3, 0, 7);
    c.fill();
  }
  if (speck) {
    c.strokeStyle = "rgba(60,58,55,.35)";
    c.lineWidth = 1.5;
    for (let i = 0; i <= n; i++) {
      c.strokeRect(i * t, -2, 0.01, s + 4);
      c.strokeRect(-2, i * t, s + 4, 0.01);
    }
  }
};
const planks: Draw = (c, s, r) => {
  const rows = 8;
  const h = s / rows;
  for (let i = 0; i < rows; i++) {
    const off = r() * s;
    for (let k = -1; k < 2; k++) {
      const x = off + k * s;
      const g = 0.86 + r() * 0.2;
      c.fillStyle = shade("#b98d5e", g);
      c.fillRect(x, i * h, s, h);
      c.strokeStyle = "rgba(70,40,15,.5)";
      c.strokeRect(x, i * h, s, h);
    }
    for (let k = 0; k < 26; k++) {
      c.strokeStyle = `rgba(80,48,20,${0.05 + r() * 0.1})`;
      const y = i * h + r() * h;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(s * 0.3, y + r() * 5 - 2, s * 0.6, y + r() * 5 - 2, s, y);
      c.stroke();
    }
  }
};
const noise = (base: string, amount: number, n = 9000): Draw => (c, s, r) => {
  c.fillStyle = base;
  c.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    c.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * amount})` : `rgba(0,0,0,${r() * amount})`;
    const k = 1 + r() * 3;
    c.fillRect(r() * s, r() * s, k, k);
  }
};
const bricks: Draw = (c, s, r) => {
  c.fillStyle = "#cfc6bb";
  c.fillRect(0, 0, s, s);
  const rows = 14;
  const cols = 4;
  const [bw, bh] = [s / cols, s / rows];
  for (let j = 0; j < rows; j++)
    for (let i = -1; i < cols; i++) {
      c.fillStyle = shade("#a85a42", 0.8 + r() * 0.35);
      c.fillRect(i * bw + (j % 2 ? bw / 2 : 0) + 2, j * bh + 2, bw - 4, bh - 4);
    }
};
const slats: Draw = (c, s, r) => {
  const n = 20;
  for (let i = 0; i < n; i++) {
    const g = c.createLinearGradient((i * s) / n, 0, ((i + 1) * s) / n, 0);
    const b = 0.88 + r() * 0.15;
    g.addColorStop(0, "#1c1511");
    g.addColorStop(0.28, "#241a13");
    g.addColorStop(0.32, shade("#a87a4d", b * 1.05));
    g.addColorStop(1, shade("#a87a4d", b * 0.9));
    c.fillStyle = g;
    c.fillRect((i * s) / n, 0, s / n + 1, s);
  }
};

const FLOORS: Record<FloorMaterial, { size: number; m: number; draw: Draw; rough: number }> = {
  "tile-light": { size: 512, m: 1.2, draw: tiles("#e6e4df", "#bdb9b1", 2), rough: 0.35 },
  "tile-grey": { size: 512, m: 1.2, draw: tiles("#9a9ca0", "#7a7c80", 2), rough: 0.5 },
  granito: { size: 1024, m: 1.2, draw: tiles("#cfc8bc", "#b0a89b", 4, 5200), rough: 0.3 },
  wood: { size: 1024, m: 1.6, draw: planks, rough: 0.55 },
  concrete: { size: 512, m: 2.4, draw: noise("#a3a4a5", 0.05), rough: 0.8 },
  "carpet-navy": { size: 512, m: 0.8, draw: noise("#1b2a4e", 0.12, 22000), rough: 1 },
};


const cache = new Map<string, THREE.MeshStandardMaterial>();
export function floorMaterial(k: FloorMaterial) {
  let m = cache.get(`f-${k}`);
  if (!m) {
    const f = FLOORS[k] ?? FLOORS["tile-light"];
    m = new THREE.MeshStandardMaterial({ map: make(f.size, f.m, f.draw), roughness: f.rough, metalness: 0 });
    cache.set(`f-${k}`, m);
  }
  return m;
}
export function wallMaterial(k: WallMaterial) {
  let m = cache.get(`w-${k}`);
  if (!m) {
    const map = k === "brick" ? make(512, 1, bricks) : k === "slats" ? make(512, 1, slats) : null;
    m = new THREE.MeshStandardMaterial({ color: WALL_COLOR[k] ?? WALL_COLOR.white, map, roughness: 0.92, metalness: 0 });
    cache.set(`w-${k}`, m);
  }
  return m;
}

let contact: THREE.MeshBasicMaterial | null = null;
/** Soft darkening where furniture meets the floor: cheap ambient occlusion. */
export function contactMaterial() {
  if (contact) return contact;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.filter = "blur(11px)";
  g.fillStyle = "#1a1c24";
  g.fillRect(24, 24, 80, 80);
  contact = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.42, depthWrite: false });
  return contact;
}
