// Renders the 5 fallback stills (public/journey/stage-N.webp) from the live 3D scene.
// Usage: npm run dev, then: node scripts/stills.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const url = process.argv[2] ?? "http://localhost:3000/?3d=1";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 800, height: 1000 }, deviceScaleFactor: 1 });
await page.goto(url, { waitUntil: "networkidle" });
const { top, height } = await page.evaluate(() => {
  const r = document.getElementById("parcours").getBoundingClientRect();
  return { top: r.top + scrollY, height: r.height };
});
const span = height - 1000;
// hide captions, bar and gradient so only the 3D is captured
await page.addStyleTag({ content: "#parcours .sticky > :not(:has(canvas)) { visibility: hidden !important; } nextjs-portal { display: none !important; }" });
const at = [0.06, 0.3, 0.52, 0.72, 0.95];
for (let i = 0; i < at.length; i++) {
  await page.evaluate((y) => window.scrollTo(0, y), top + span * at[i]);
  await page.waitForTimeout(i === 0 ? 6000 : 2500);
  const canvas = page.locator("#parcours canvas");
  await canvas.screenshot({ path: `public/journey/stage-${i + 1}.png` });
}
await browser.close();
