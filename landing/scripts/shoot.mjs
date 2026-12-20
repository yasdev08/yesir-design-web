// Screenshots the hero + journey stages. Usage: node scripts/shoot.mjs <outDir> [url]
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const out = process.argv[2] ?? "shots";
const url = process.argv[3] ?? "http://localhost:3000/?3d=1";
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const [name, vp] of [["mobile", { width: 390, height: 844 }], ["desktop", { width: 1440, height: 900 }]]) {
  const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 1 });
  page.on("console", (m) => m.type() === "error" && console.log(name, "console:", m.text()));
  page.on("pageerror", (e) => console.log(name, "pageerror:", e.message));
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${name}-hero.png` });
  const { top, height } = await page.evaluate(() => {
    const r = document.getElementById("parcours").getBoundingClientRect();
    return { top: r.top + scrollY, height: r.height };
  });
  const span = height - vp.height;
  for (const p of [0.06, 0.3, 0.52, 0.72, 0.95]) {
    await page.evaluate((y) => window.scrollTo(0, y), top + span * p);
    await page.waitForTimeout(p === 0.06 ? 6000 : 2500);
    await page.screenshot({ path: `${out}/${name}-journey-${String(p).replace(".", "")}.png` });
  }
  await page.close();
}
await browser.close();
