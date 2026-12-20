import * as THREE from "three";

import { fonts } from "./fonts";

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  return { c, ctx };
}

function toTexture(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** Shop sign face: white letters on transparent (used as map + emissive map). */
export function signTexture(label = "RESTAURANT") {
  const { c, ctx } = makeCanvas(1024, 210);
  const f = fonts();
  ctx.fillStyle = "#0d0d12";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 128px ${f.display}`;
  ctx.fillText(label, c.width / 2, c.height / 2 + 6, c.width - 80);
  return toTexture(c);
}

/** Radial glow for additive "bloom" planes (cheaper than post-processing). */
export function glowTexture(color = "#6b8bff") {
  const { c, ctx } = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color + "88");
  g.addColorStop(1, color + "00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return toTexture(c);
}

/** Phone screen: the restaurant's site / QR menu. Illustrative UI, no real prices or names. */
export function phoneScreenTexture() {
  const W = 540;
  const H = 1150;
  const { c, ctx } = makeCanvas(W, H);
  const f = fonts();
  ctx.fillStyle = "#0b0b0d";
  ctx.fillRect(0, 0, W, H);

  // status bar
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 24px ${f.sans}`;
  ctx.fillText("21:04", 40, 52);
  roundRect(ctx, W / 2 - 70, 24, 140, 36, 18);
  ctx.fillStyle = "#000";
  ctx.fill();

  // header image block
  const grd = ctx.createLinearGradient(0, 90, W, 420);
  grd.addColorStop(0, "#1b1b22");
  grd.addColorStop(1, "#2b2b35");
  roundRect(ctx, 28, 90, W - 56, 300, 28);
  ctx.fillStyle = grd;
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 58px ${f.display}`;
  ctx.fillText("Votre", 60, 300);
  ctx.fillText("restaurant", 60, 360);
  ctx.font = `500 20px ${f.mono}`;
  ctx.fillStyle = "#b9b9c4";
  ctx.fillText("MENU · ORAN", 60, 150);

  // tabs
  const tabs = ["Entrées", "Plats", "Desserts"];
  let x = 28;
  ctx.font = `600 24px ${f.sans}`;
  tabs.forEach((t, i) => {
    const w = ctx.measureText(t).width + 48;
    roundRect(ctx, x, 420, w, 56, 28);
    ctx.fillStyle = i === 1 ? "#ffffff" : "#1c1c22";
    ctx.fill();
    ctx.fillStyle = i === 1 ? "#0b0b0d" : "#d6d6de";
    ctx.fillText(t, x + 24, 457);
    x += w + 12;
  });

  // items: thumbnails + bars (no fake dish names or prices)
  for (let i = 0; i < 4; i++) {
    const y = 510 + i * 128;
    roundRect(ctx, 28, y, 104, 104, 20);
    ctx.fillStyle = ["#3a2a22", "#2a3324", "#3b3322", "#2d2633"][i];
    ctx.fill();
    roundRect(ctx, 152, y + 18, 250 - i * 18, 22, 11);
    ctx.fillStyle = "#e8e8ee";
    ctx.fill();
    roundRect(ctx, 152, y + 56, 320, 16, 8);
    ctx.fillStyle = "#3a3a44";
    ctx.fill();
    roundRect(ctx, 152, y + 80, 200, 16, 8);
    ctx.fill();
  }

  // CTA (the one blue thing on this screen)
  roundRect(ctx, 28, H - 150, W - 56, 96, 48);
  ctx.fillStyle = "#2a4dff";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = `600 32px ${f.sans}`;
  ctx.textAlign = "center";
  ctx.fillText("Réserver une table", W / 2, H - 90);
  return toTexture(c);
}

/** WhatsApp-style message bubble. */
export function bubbleTexture(text = "Bonjour, je voudrais réserver", read = true) {
  const W = 900;
  const H = 260;
  const { c, ctx } = makeCanvas(W, H);
  const f = fonts();
  // bubble
  roundRect(ctx, 10, 10, W - 40, H - 40, 44);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  // tail
  ctx.beginPath();
  ctx.moveTo(W - 70, H - 30);
  ctx.lineTo(W - 4, H - 6);
  ctx.lineTo(W - 110, H - 60);
  ctx.fill();
  ctx.fillStyle = "#0b0b0d";
  ctx.font = `600 54px ${f.sans}`;
  ctx.fillText(text, 54, 118, W - 120);
  ctx.font = `500 30px ${f.mono}`;
  ctx.fillStyle = "#6f6f78";
  ctx.fillText("21:04", W - 230, 190);
  // ticks: grey when sent, blue once read
  ctx.strokeStyle = read ? "#2a4dff" : "#a3a3ad";
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(W - 128, 178); ctx.lineTo(W - 116, 192); ctx.lineTo(W - 92, 166);
  ctx.moveTo(W - 106, 186); ctx.lineTo(W - 100, 192); ctx.lineTo(W - 76, 166);
  ctx.stroke();
  return toTexture(c);
}

/** "VENDU" stamp. */
export function vendTexture() {
  const W = 640;
  const H = 240;
  const { c, ctx } = makeCanvas(W, H);
  const f = fonts();
  roundRect(ctx, 8, 8, W - 16, H - 16, 120);
  ctx.fillStyle = "#2a4dff";
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 150px ${f.display}`;
  ctx.fillText("Vendu.", W / 2, H / 2 + 8);
  return toTexture(c);
}

/** Illustrative QR plate (pattern is decorative, not a real code). */
export function qrTexture() {
  const N = 25;
  const S = 12;
  const pad = 24;
  const size = N * S + pad * 2;
  const { c, ctx } = makeCanvas(size, size);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#0b0b0d";
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const finder = (gx: number, gy: number) => {
    ctx.fillRect(pad + gx * S, pad + gy * S, 7 * S, 7 * S);
    ctx.fillStyle = "#fff";
    ctx.fillRect(pad + (gx + 1) * S, pad + (gy + 1) * S, 5 * S, 5 * S);
    ctx.fillStyle = "#0b0b0d";
    ctx.fillRect(pad + (gx + 2) * S, pad + (gy + 2) * S, 3 * S, 3 * S);
  };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const inFinder = (x < 8 && y < 8) || (x > N - 9 && y < 8) || (x < 8 && y > N - 9);
      if (!inFinder && rnd() > 0.52) ctx.fillRect(pad + x * S, pad + y * S, S, S);
    }
  finder(0, 0);
  finder(N - 7, 0);
  finder(0, N - 7);
  return toTexture(c);
}

/** Lit apartment window: warm gradient, curtains and a cross frame. `lit=false` → dark pane with a cold TV glow. */
export function windowTexture(variant = 0, lit = true) {
  const W = 128;
  const H = 148;
  const { c, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (lit) {
    g.addColorStop(0, ["#ffd79a", "#ffc680", "#ffe0b0"][variant % 3]);
    g.addColorStop(1, ["#c4682c", "#a95320", "#d0823e"][variant % 3]);
  } else {
    g.addColorStop(0, "#1b2140");
    g.addColorStop(1, "#0a0c16");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (lit) {
    // curtains
    ctx.fillStyle = "rgba(90,35,12,0.55)";
    const cw = 18 + (variant % 3) * 8;
    ctx.fillRect(0, 0, cw, H);
    ctx.fillRect(W - cw + 6, 0, cw, H);
    // a lamp shade / plant silhouette
    ctx.fillStyle = "rgba(40,16,6,0.6)";
    if (variant % 2) {
      ctx.beginPath();
      ctx.ellipse(W * 0.62, H * 0.86, 16, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(W * 0.4, H * 0.3);
      ctx.lineTo(W * 0.6, H * 0.3);
      ctx.lineTo(W * 0.66, H * 0.44);
      ctx.lineTo(W * 0.34, H * 0.44);
      ctx.fill();
    }
  }
  // frame cross + border
  ctx.fillStyle = "#14141a";
  ctx.fillRect(W / 2 - 4, 0, 8, H);
  ctx.fillRect(0, H * 0.42, W, 7);
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#14141a";
  ctx.strokeRect(0, 0, W, H);
  return toTexture(c);
}

/** WhatsApp "typing…" bubble (three dots, animated in the scene). */
export function typingTexture() {
  const W = 300;
  const H = 150;
  const { c, ctx } = makeCanvas(W, H);
  roundRect(ctx, 8, 8, W - 16, H - 16, 64);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  return toTexture(c);
}
