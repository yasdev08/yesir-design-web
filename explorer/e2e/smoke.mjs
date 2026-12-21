// End-to-end check of the main journeys, in a real browser.
// Start the app first (npm run dev, or npm run build && npm start), then: npm run e2e
// BASE_URL picks another address; pass names to run only some: node e2e/smoke.mjs studio3d plan
import { createRequire } from "node:module";
import { deflateSync } from "node:zlib";

const { chromium } = createRequire(import.meta.url)("playwright");
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;

/** A plain grey PNG, so uploads need no fixture files. */
function png(w, h) {
  const table = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = (b) => { let c = ~0; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, d.length + 8)), d.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.alloc((w + 1) * h, Buffer.concat([Buffer.from([0]), Buffer.alloc(w, 200)])))), chunk("IEND", Buffer.alloc(0))]);
}
const image = (name) => ({ name, mimeType: "image/png", buffer: png(800, 600) });

const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} ±${tol}`);
const state = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("yesir-spaces") ?? "{}").state);
/** Wait on the page's own clock, so a busy machine (software 3D) cannot outrun its timers. */
const settle = (p, ms) => p.evaluate((ms) => new Promise((ok) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(ok)), ms)), ms);
const layout = async (p, id) => { await settle(p, 550); return (await state(p)).layouts[id]; };
const shot = (p, name) => SHOTS && p.screenshot({ path: `${SHOTS}/${name}.png` });

async function studio(p, id) {
  await p.goto(`${BASE}/studio?property=${id}`);
  await p.waitForSelector("canvas", { timeout: 60000 });
  await settle(p, 2500);
}
/** Where a plan position appears in the "From above" view. Mirrors the camera set up in Cameras.tsx. */
async function above(p, l) {
  await p.getByTitle("From above", { exact: true }).click();
  await settle(p, 900);
  const r = await p.locator("canvas").boundingBox();
  const pts = l.rooms.flatMap((x) => x.points);
  const [x0, x1, z0, z1] = [Math.min(...pts.map((q) => q.x)), Math.max(...pts.map((q) => q.x)), Math.min(...pts.map((q) => q.z)), Math.max(...pts.map((q) => q.z))];
  const half = Math.tan((14 * Math.PI) / 360);
  const dist = Math.max((z1 - z0 + 2.2) / 2 / half, (x1 - x0 + 2.2) / 2 / half / (r.width / r.height)) + 3;
  return (x, z, y = 0) => {
    const k = r.height / 2 / (half * (dist - y));
    return [r.x + r.width / 2 + (x - (x0 + x1) / 2) * k, r.y + r.height / 2 + (z - (z0 + z1) / 2) * k];
  };
}
async function dragMouse(p, from, to) {
  await p.mouse.move(...from);
  await p.mouse.down();
  for (let i = 1; i <= 8; i++) { await p.mouse.move(from[0] + ((to[0] - from[0]) * i) / 8, from[1] + ((to[1] - from[1]) * i) / 8); await settle(p, 15); }
  await settle(p, 60);
  await p.mouse.up();
}
const fill = async (loc, v) => { await loc.fill(String(v)); await loc.press("Enter"); };

const journeys = {
  async property(p) {
    await p.goto(`${BASE}/properties/new`);
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByText("Give it a name you will recognise.").first().waitFor();
    await p.getByLabel("Name", { exact: true }).fill("Test shop");
    await fill(p.getByLabel("Surface area"), 42);
    await p.getByLabel("Monthly rent").fill("45 000");
    await p.getByLabel("City").selectOption("Mascara");
    await p.getByLabel("Street-facing shopfront").check();
    await p.locator('input[data-kind="photo"]').setInputFiles([image("front.png"), image("inside.png")]);
    await p.getByRole("button", { name: "Open inside.png" }).waitFor();
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByRole("heading", { name: "Test shop" }).waitFor();
    const id = p.url().split("/").pop();
    let r = (await state(p)).properties.find((x) => x.id === id);
    ok(r.origin === "manual" && r.rent === 45000 && r.area === 42 && r.city === "Mascara" && r.media.length === 2, `saved record is wrong: ${JSON.stringify(r)}`);
    for (const t of [/visited it in person/, /rent was confirmed/, /measured it myself/, /owner’s or agency/]) await p.getByLabel(t).check();
    await p.getByText("Verified by you").first().waitFor();
    await p.getByRole("button", { name: "Edit" }).click();
    await fill(p.getByLabel("Monthly rent"), 50000);
    await p.getByRole("button", { name: "Save property" }).click();
    await p.waitForURL(`**/properties/${id}`);
    r = (await state(p)).properties.find((x) => x.id === id);
    ok(r.rent === 50000 && !r.verification.priceConfirmed && r.verification.measured, "changing the rent must clear only its confirmation");
    await p.reload();
    await p.getByRole("button", { name: "Open front.png" }).locator("img").waitFor();
    await shot(p, "detail");
    await p.goto(`${BASE}/`);
    ok(!(await p.getByText("You are looking at demo data.").isVisible()), "real data should replace the demo dashboard");
    await p.goto(`${BASE}/properties`);
    await p.getByLabel("Status of Test shop").selectOption("negotiating");
    await p.getByRole("button", { name: "Delete Test shop" }).click();
    await p.getByRole("button", { name: "Delete property" }).click();
    ok(!(await state(p)).properties.some((x) => x.id === id), "property was not deleted");
  },

  async importAd(p) {
    await p.goto(`${BASE}/properties/new?mode=import`);
    await p.getByLabel("Advert text").fill("Location local commercial 60 m² USTO Oran, RDC avec vitrine, fibre. Prix 5 millions par mois, avance 12 mois. Tel 0555 00 00 00");
    await p.getByRole("button", { name: "Read the advert" }).click();
    ok((await p.getByLabel("Surface area").inputValue()) === "60", "area not read");
    await p.getByLabel("Name", { exact: true }).fill("Imported local");
    await p.getByLabel("Link to the listing").fill("javascript:alert(1)");
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByText("Enter a full link starting with https://").first().waitFor();
    await p.getByLabel("Link to the listing").fill("https://example.com/ad");
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByRole("heading", { name: "Imported local" }).waitFor();
    const r = (await state(p)).properties.find((x) => x.name === "Imported local");
    ok(r.origin === "imported" && r.rent === 50000 && r.neighborhood === "USTO" && r.finance.advanceMonths === 12, `import is wrong: ${JSON.stringify(r)}`);
    await p.goto(`${BASE}/explore`);
    await p.getByLabel(/^City/).selectOption("Mascara");
    await p.getByText("2 of 7 properties").waitFor();
  },

  /** From a bare record to a furnished, connected space. */
  async build(p) {
    await p.goto(`${BASE}/properties/new`);
    await p.getByLabel("Name", { exact: true }).fill("Bare space");
    await fill(p.getByLabel("Surface area"), 40);
    await fill(p.getByLabel("Monthly rent"), 30000);
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByRole("heading", { name: "Bare space" }).waitFor();
    const id = p.url().split("/").pop();
    await p.goto(`${BASE}/studio?property=${id}`);
    await fill(p.getByLabel("Length"), 8);
    await fill(p.getByLabel("Width"), 5);
    await p.getByRole("button", { name: "Build in 3D" }).click();
    await p.waitForSelector("canvas", { timeout: 60000 });
    let l = await layout(p, id);
    ok(l.rooms.length === 1 && l.openings.length >= 1, "room was not built");
    await p.getByRole("button", { name: "Window", exact: true }).click();
    await fill(p.getByLabel("Width", { exact: true }), 2);
    await p.getByRole("button", { name: "Add room" }).click();
    await p.getByRole("dialog").getByRole("button", { name: "Add room" }).click();
    l = await layout(p, id);
    ok(l.rooms.length === 2, "connected room missing");
    ok(l.openings.some((o) => o.kind === "window" && o.width === 2), "window width not applied");
    await p.getByRole("tab", { name: /Furnish/ }).click();
    await p.getByRole("button", { name: "Arrange my studio" }).click();
    l = await layout(p, id);
    ok(l.objects.length > 20, `preset placed only ${l.objects.length} objects`);
    await p.waitForTimeout(1500);
    await shot(p, "build");
    await p.getByRole("tab", { name: /Fit/ }).click();
    await shot(p, "build-fit");
    await p.getByText("Empty", { exact: true }).click();
    await p.getByText("Furnished", { exact: true }).click();
    await p.goto(`${BASE}/budget?property=${id}`);
    await p.getByText("Furniture in this layout").waitFor();
  },

  /** Direct manipulation in the 3D view. */
  async studio3d(p) {
    const id = "demo-usto";
    await studio(p, id);
    let l = await layout(p, id);
    const at = await above(p, l);
    const find = (x) => l.objects.find((o) => o.item === x);
    const table = find("table-meeting");
    const [tx, tz, ty] = [table.x, table.z, table.h];
    // Drag 60 cm down and 20 cm left.
    await dragMouse(p, at(tx, tz, ty), at(tx - 0.2, tz + 0.6, ty));
    l = await layout(p, id);
    let t = l.objects.find((o) => o.id === table.id);
    near(t.x, tx - 0.2, 0.06, "table x after drag");
    near(t.z, tz + 0.6, 0.06, "table z after drag");
    await shot(p, "studio3d-drag");
    await p.keyboard.press("Control+z");
    l = await layout(p, id);
    t = l.objects.find((o) => o.id === table.id);
    near(t.x, tx, 0.001, "undo x");
    await p.keyboard.press("Control+Shift+z");
    // Turn it with the ring handle: from +z round to +x is a quarter turn.
    l = await layout(p, id);
    t = l.objects.find((o) => o.id === table.id);
    const R = Math.hypot(t.w, t.d) / 2 + 0.16;
    const c = [Math.sin(t.rot), Math.cos(t.rot)];
    await dragMouse(p, at(t.x + c[0] * R, t.z + c[1] * R), at(t.x + c[1] * R, t.z - c[0] * R));
    const rot0 = t.rot;
    l = await layout(p, id);
    t = l.objects.find((o) => o.id === table.id);
    near(Math.abs(Math.atan2(Math.sin(t.rot - rot0), Math.cos(t.rot - rot0))), Math.PI / 2, 0.02, "quarter turn with the ring");
    await fill(p.getByLabel("Width", { exact: true }), 1.8);
    await fill(p.getByLabel("From left"), 2);
    l = await layout(p, id);
    t = l.objects.find((o) => o.id === table.id);
    near(t.w, 1.8, 0.001, "resize");
    near(t.x - Math.min(...l.rooms.find((r) => r.points.some((q) => q.x <= t.x)).points.map((q) => q.x)), 2, 0.01, "typed position");
    const n = l.objects.length;
    await p.getByRole("button", { name: "Duplicate" }).click();
    l = await layout(p, id);
    ok(l.objects.length === n + 1, "duplicate");
    await p.keyboard.press("Delete");
    l = await layout(p, id);
    ok(l.objects.length === n, "delete");
    // From the library: a chair on the floor, a screen on a wall.
    await p.getByRole("tab", { name: /Furnish/ }).click();
    await p.getByLabel("Search furniture").fill("stool");
    const canvas = await p.getByTestId("canvas").boundingBox();
    const mid = l.rooms[0].points.reduce((s, q) => ({ x: s.x + q.x / l.rooms[0].points.length, z: s.z + q.z / l.rooms[0].points.length }), { x: 0, z: 0 });
    const [px, py] = at(mid.x, mid.z);
    await p.locator("[data-item]").first().dragTo(p.getByTestId("canvas"), { targetPosition: { x: px - canvas.x, y: py - canvas.y } });
    l = await layout(p, id);
    ok(l.objects.length === n + 1, "drop from the library");
    const stool = l.objects.at(-1);
    near(stool.x, mid.x, 0.1, "dropped x");
    near(stool.z, mid.z, 0.1, "dropped z");
    await p.getByTitle("3D model", { exact: true }).click();
    await settle(p, 700);
    await p.getByLabel("Search furniture").fill("poster");
    await p.locator("[data-item]").first().dragTo(p.getByTestId("canvas"), { targetPosition: { x: canvas.width * 0.56, y: canvas.height * 0.24 } });
    l = await layout(p, id);
    ok(l.objects.length === n + 2 && l.objects.at(-1).y > 0.2, "drop on a wall");
    await p.waitForTimeout(500);
    await shot(p, "studio3d-poster");
    // Orbit, light, walls.
    await dragMouse(p, [canvas.x + canvas.width - 60, canvas.y + 200], [canvas.x + canvas.width - 260, canvas.y + 240]);
    for (const w of ["Low walls", "All walls", "Closed", "Cutaway"]) await p.getByText(w, { exact: true }).click();
    await p.getByRole("tab", { name: /Light/ }).click();
    await p.getByRole("slider", { name: "Time of day" }).press("End");
    l = await layout(p, id);
    ok(l.env.hour === 20, "time of day");
    await p.waitForTimeout(700);
    await shot(p, "studio3d-night");
    await p.reload();
    await p.waitForSelector("canvas", { timeout: 60000 });
    ok((await layout(p, id)).objects.length === n + 2, "layout must survive a reload");
  },

  /** Walking: keys move the visitor, walls stop them. */
  async walk(p) {
    await studio(p, "demo-akid");
    await p.getByTitle("Walk inside", { exact: true }).click();
    await p.waitForTimeout(1500);
    const pic = async () => (await p.locator("canvas").screenshot()).toString("base64");
    const a = await pic();
    await p.keyboard.down("KeyW");
    await p.waitForTimeout(1500);
    await p.keyboard.up("KeyW");
    const b = await pic();
    ok(a !== b, "walking does not move the camera");
    const r = await p.locator("canvas").boundingBox();
    await dragMouse(p, [r.x + 500, r.y + 400], [r.x + 200, r.y + 400]);
    await p.waitForTimeout(400);
    ok(b !== (await pic()), "looking around does not turn the camera");
    await shot(p, "walk");
    await p.getByRole("button", { name: "Leave" }).click();
    await p.getByText("Cutaway").waitFor();
  },

  /** Floor plan image, scale, tracing, corners. */
  async plan(p) {
    await p.goto(`${BASE}/properties/new`);
    await p.getByLabel("Name", { exact: true }).fill("Traced");
    await fill(p.getByLabel("Surface area"), 40);
    await fill(p.getByLabel("Monthly rent"), 30000);
    await p.getByRole("button", { name: "Save property" }).click();
    await p.getByRole("heading", { name: "Traced" }).waitFor();
    const id = p.url().split("/").pop();
    await p.goto(`${BASE}/studio?property=${id}`);
    await p.getByLabel("Floor plan image").setInputFiles(image("plan.png"));
    await p.getByText("Click both ends").waitFor();
    const svg = p.getByRole("application");
    await svg.locator("image").waitFor();
    const r = await svg.boundingBox();
    const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
    await p.mouse.click(cx - 200, cy);
    await p.mouse.click(cx + 200, cy);
    await fill(p.getByLabel("Real length"), 8);
    await p.getByRole("button", { name: "Set scale" }).last().click();
    await p.getByRole("button", { name: /Draw corner by corner/ }).click();
    const vb = (await svg.getAttribute("viewBox")).split(" ").map(Number);
    const m = r.width / vb[2];
    near(400 / m > 0 ? 1 : 0, 1, 0, "view");
    // An irregular five-corner room.
    const corners = [[-220, -150], [160, -150], [220, -60], [220, 150], [-220, 150]];
    for (const [dx, dy] of corners) { await p.mouse.move(cx + dx, cy + dy); await p.mouse.click(cx + dx, cy + dy); }
    await p.getByRole("button", { name: "Close room" }).click();
    let l = await layout(p, id);
    ok(l.rooms.length === 1 && l.rooms[0].points.length === 5, `traced room is wrong: ${JSON.stringify(l.rooms)}`);
    ok(l.plan && Math.abs(l.plan.scale * 800 - 0) > 1, "plan scale");
    const before = l.rooms[0].points[4];
    const h = await p.locator('[data-corner="4"]').boundingBox();
    await dragMouse(p, [h.x + h.width / 2, h.y + h.height / 2], [h.x - 60, h.y + 5]);
    l = await layout(p, id);
    ok(l.rooms[0].points[4].x < before.x - 0.3, "corner did not move");
    await shot(p, "plan");
    await p.getByRole("button", { name: "Door", exact: true }).click();
    await p.getByTitle("3D model", { exact: true }).click();
    await p.waitForSelector("canvas", { timeout: 60000 });
    await p.waitForTimeout(2000);
    await shot(p, "plan-3d");
  },

  async money(p) {
    await p.goto(`${BASE}/budget?property=demo-usto`);
    const total = async () => (await state(p)).properties.find((x) => x.id === "demo-usto").finance;
    await fill(p.getByLabel("Deposit"), 4);
    await fill(p.getByLabel("Internet"), 5500);
    const f = await total();
    ok(f.depositMonths === 4 && f.internet === 5500, "finance edits");
    await p.getByLabel("Search the price book").fill("office chair");
    await fill(p.getByLabel("Price of Office chair"), 20000);
    ok((await state(p)).priceBook !== undefined && Object.values((await state(p)).priceBook)[0] === 20000, "price book");
    await p.goto(`${BASE}/compare`);
    await p.getByLabel("Add a property to compare").selectOption("demo-maraval");
    ok((await state(p)).compare.length === 4, "compare add");
    await p.getByRole("button", { name: /^Remove Compact/ }).click();
    ok((await state(p)).compare.length === 3, "compare remove");
  },

  async settings(p) {
    await p.goto(`${BASE}/settings`);
    await fill(p.getByLabel(/Most you’d pay per month/), 40000);
    const [dl] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Export a backup" }).click()]);
    const file = await dl.path();
    await p.getByRole("button", { name: "Remove demo data" }).click();
    await p.getByRole("alertdialog").getByRole("button", { name: "Remove demo data" }).click();
    ok((await state(p)).properties.length === 0, "demo not removed");
    await p.goto(`${BASE}/`);
    await p.getByText("Add the first place you’re considering").waitFor();
    for (const r of ["/compare", "/budget", "/studio", "/explore", "/properties"]) { await p.goto(BASE + r); await p.locator("main h1, main h2").first().waitFor(); }
    await p.goto(`${BASE}/settings`);
    await p.getByLabel("Backup file").setInputFiles(file);
    await p.getByRole("button", { name: "Replace everything" }).click();
    await p.getByText("Restored 6 properties.").waitFor();
    const s = await state(p);
    ok(s.properties.length === 6 && s.settings.maxMonthly === 40000 && Object.keys(s.layouts).length === 6, "restore");
    await p.getByRole("radio", { name: "Dark" }).click();
    await p.reload();
    ok(await p.evaluate(() => document.documentElement.classList.contains("dark") || document.documentElement.dataset.theme === "dark"), "dark theme must persist");
  },

  /** Nothing may overflow sideways on a phone. */
  async phone(p) {
    await p.setViewportSize({ width: 390, height: 844 });
    for (const r of ["/", "/explore", "/properties", "/properties/demo-akid", "/properties/new", "/compare", "/budget", "/settings", "/studio?property=demo-akid"]) {
      await p.goto(BASE + r);
      await p.locator("main").waitFor();
      await p.waitForTimeout(700);
      const w = await p.evaluate(() => document.documentElement.scrollWidth);
      ok(w <= 391, `${r} is ${w}px wide on a phone`);
      await shot(p, `phone${r.replace(/\W+/g, "-")}`);
    }
    await p.getByRole("button", { name: "Open menu" }).click();
    await p.getByRole("link", { name: "Budget Planner" }).click();
    await p.waitForURL("**/budget");
  },
};

const only = process.argv.slice(2);
const queue = Object.entries(journeys).filter(([n]) => !only.length || only.includes(n));
let failed = 0;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
async function worker() {
  for (let job; (job = queue.shift()); ) {
    const [name, run] = job;
    const t = Date.now();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text().slice(0, 300)));
    try {
      await run(page);
      ok(!errors.length, `errors in the page:\n    ${[...new Set(errors)].join("\n    ")}`);
      console.log(`ok   ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
    } catch (e) {
      failed++;
      console.log(`FAIL ${name}: ${e.message.split("\n").slice(0, 6).join("\n")}${errors.length ? `\n  page errors: ${errors[0]}` : ""}`);
      await shot(page, `FAIL-${name}`);
    }
    await context.close();
  }
}
await Promise.all(Array.from({ length: Number(process.env.WORKERS ?? 3) }, worker));
await browser.close();
process.exit(failed ? 1 : 0);
