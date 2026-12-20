// Renders the 3 vertical ads to ads/out/*.mp4 (1080×1920, 30 fps, H.264, no audio).
// 1) cd landing && npm run dev     2) npm run ads            (or: node ads/render.mjs a)
// Needs ffmpeg on the PATH and Playwright's Chromium. Free tools only.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.env.ADS_URL ?? "http://localhost:3000";
const FPS = 30;
const ADS = { a: 14, b: 13, c: 13 };
const NAMES = { a: "ad-a-enseigne", b: "ad-b-menu-qr", c: "ad-c-kinetic" };
const only = process.argv.slice(2);
mkdirSync(new URL("./out/", import.meta.url), { recursive: true });

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [id, seconds] of Object.entries(ADS)) {
  if (only.length && !only.includes(id)) continue;
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error(id, e.message));
  await page.goto(`${BASE}/ads-render/${id}`, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForFunction(() => window.__adReady === true, null, { timeout: 120000 });
  const out = new URL(`./out/${NAMES[id]}.mp4`, import.meta.url).pathname;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "slow", "-crf", "20", "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const frames = seconds * FPS;
  const started = Date.now();
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.__setFrame(t), f / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % 60 === 0) process.stdout.write(`${id}: ${f}/${frames} (${Math.round((Date.now() - started) / 1000)}s)\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  console.log(`✓ ${out}`);
  await page.close();
}
await browser.close();
