// Build the YESIR DESIGN stationery kit: business card, agency flyer, restaurant flyer.
// Usage (from the repo root):  node print/papeterie/source/build.mjs
// Contact details and prices come from src/content/business.ts and pricing.ts,
// so the print stays in sync with the website. Logos are the master SVGs in brand/logos.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const SRC = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(SRC, "..");
const ROOT = path.resolve(SRC, "../../..");
const { business } = await import(pathToFileURL(path.join(ROOT, "src/content/business.ts")).href);
const { digitalPresence, qrOnly, monthlyPlan, payment } = await import(pathToFileURL(path.join(ROOT, "src/content/pricing.ts")).href);

const SITE = "yesir-design-web.vercel.app";
const BLEED = 3; // mm
const da = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " DA";
const img = (p) => pathToFileURL(path.join(ROOT, "public/projects", p)).href;
const font = (f) => pathToFileURL(path.join(SRC, "fonts", f)).href;
const icons = JSON.parse(fs.readFileSync(path.join(SRC, "icons.json"), "utf8"));
const icon = (name, cls = "ic") =>
  `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;

// ---------- logo (master artwork, never retyped) ----------
let uid = 0;
function logo(file, viewBox) {
  const id = `g${++uid}`;
  return fs
    .readFileSync(path.join(ROOT, "brand/logos", file), "utf8")
    .replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="${viewBox}" class="logo"`)
    .replace(/id="([^"]+)"/g, `id="$1-${id}"`)
    .replace(/url\(#([^)]+)\)/g, `url(#$1-${id})`);
}
const LOCKUP_VB = "28.00 30.91 472.22 111.50";
const lockup = (tone = "dark") => logo(`yesir-lockup-horizontal-${tone}.svg`, LOCKUP_VB);
const mark = (tone = "dark") => logo(`yesir-mark-${tone}.svg`, "21 21 499 499");

// ---------- QR (segno) ----------
function qr(url) {
  const svg = execFileSync("python3", ["-I", "-c", `
import segno, sys
q = segno.make(sys.argv[1], error="m", boost_error=False)
sys.stdout.write(str(q.version) + "\\n" + q.svg_inline(scale=1, border=0, dark="#0b0b0d", omitsize=True))
`, url]).toString();
  const [version, inline] = [svg.slice(0, svg.indexOf("\n")), svg.slice(svg.indexOf("\n") + 1)];
  console.log(`  QR ${url} → version ${version}`);
  return inline.replace("<svg ", '<svg class="qr" shape-rendering="crispEdges" ');
}
const qrTile = (url, size, pad) =>
  `<div class="qrtile" style="width:${size}mm;height:${size}mm;padding:${pad}mm">${qr(url)}</div>`;

// ---------- grounds ----------
// Stacked chevron planes: near-black chevrons pointing left, sides at the Y's ~55° angle.
function chevrons(w, h, { x, cy, half, thick, gap, tones }) {
  const k = 0.69; // horizontal run per unit of height (tan 35°)
  const polys = tones.map((fill, i) => {
    const a = x + i * (thick + gap);
    const d = half * k;
    const pts = [[a, cy], [a + d, cy - half], [a + d + thick, cy - half], [a + thick, cy], [a + d + thick, cy + half], [a + d, cy + half]];
    return `<polygon points="${pts.map((p) => p.join(",")).join(" ")}" fill="${fill}" stroke="${fill}" stroke-width="2.2" stroke-linejoin="round"/>`;
  });
  return `<svg class="ground" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${polys.reverse().join("")}</svg>`;
}

const CSS = `
@font-face{font-family:Bricolage;font-weight:600;src:url(${font("Bricolage-600.ttf")})}
@font-face{font-family:Inter;font-weight:400;src:url(${font("Inter-400.ttf")})}
@font-face{font-family:Inter;font-weight:500;src:url(${font("Inter-500.ttf")})}
@font-face{font-family:Inter;font-weight:600;src:url(${font("Inter-600.ttf")})}
@font-face{font-family:PlexMono;font-weight:500;src:url(${font("PlexMono-500.ttf")})}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:#0b0b0d}
body{font-family:Inter;font-weight:400;-webkit-print-color-adjust:exact;print-color-adjust:exact;font-feature-settings:"cv11","ss01"}
.page{position:relative;overflow:hidden;break-after:page;background:#0b0b0d;color:#fff}
.page.white{background:#fff;color:#0b0b0d}
.ground{position:absolute;inset:0;width:100%;height:100%}
.abs{position:absolute}
.logo{display:block;width:100%;height:auto}
.display{font-family:Bricolage;font-weight:600;letter-spacing:-.02em;line-height:1.02}
.mono{font-family:PlexMono;font-weight:500;text-transform:uppercase;letter-spacing:.14em}
.blue{color:#2a4dff}.bluedk{color:#6b8bff}.muted{color:#a1a1a8}.mutedl{color:#6f6f78}
.ic{width:1em;height:1em;flex:none;color:#2a4dff}
.dk .ic{color:#6b8bff}
.qrtile{background:#fff;border-radius:1.6mm}
.qr{display:block;width:100%;height:100%}
.pill{display:inline-flex;align-items:center;gap:2mm;border-radius:999px;background:#2a4dff;color:#fff;font-weight:600}
.grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.045) .25mm,transparent .25mm),linear-gradient(90deg,rgba(255,255,255,.045) .25mm,transparent .25mm)}
.glow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(42,77,255,.55),rgba(42,77,255,.18) 55%,rgba(42,77,255,0))}
.card{border-radius:3mm}
.photo{display:block;width:100%;object-fit:cover;border-radius:2.4mm}
`;

const page = (w, h, body, cls = "") =>
  `<section class="page ${cls}" style="width:${w + 2 * BLEED}mm;height:${h + 2 * BLEED}mm">${body}</section>`;
// position helper in TRIM coordinates (mm from the trim edge)
const at = (x, y, extra = "") => `style="left:${x + BLEED}mm;top:${y + BLEED}mm;${extra}"`;

// =====================================================================
// 1. BUSINESS CARD — 85 × 55 mm, matte black (guide §09)
// =====================================================================
function card() {
  const W = 85, H = 55;
  const recto = page(W, H, `
    ${chevrons(W + 6, H + 6, { x: 52, cy: (H + 6) / 2, half: 52, thick: 15, gap: 0, tones: ["#151518", "#1b1b1f", "#222227"] })}
    <div class="abs" ${at(9, (H - 46 / 4.235) / 2, "width:46mm")}>${lockup("dark")}</div>
  `);
  const line = (ic, text) => `<div style="display:flex;align-items:center;gap:1.6mm;font-size:6.6pt;line-height:1;color:#d6d6dc">${icon(ic)}<span>${text}</span></div>`;
  const verso = page(W, H, `
    <div class="abs" ${at(6, 6, "width:8.5mm")}>${mark("dark")}</div>
    <div class="abs" ${at(6, 19)}>
      <div class="display" style="font-size:12.5pt">Yasser Mecherrem</div>
      <div class="mono bluedk" style="font-size:5.4pt;margin-top:1.4mm">Fondateur</div>
    </div>
    <div class="abs dk" ${at(6, 33.2, "display:flex;flex-direction:column;gap:1.7mm;font-size:6.6pt")}>
      ${line("message-circle", `WhatsApp ${business.phone.display}`)}
      ${line("globe", SITE)}
      ${line("map-pin", `${business.address.district}, ${business.address.city}`)}
    </div>
    <div class="abs" ${at(W - 6 - 17, H - 6 - 17 - 3.4)}>${qrTile(`https://${SITE}/carte`, 17, 1.9)}</div>
    <div class="abs mono" ${at(W - 6 - 17, H - 6 - 2, "width:17mm;text-align:center;font-size:4.4pt;color:#85858d")}>Nos projets</div>
  `);
  return { name: "carte-visite", w: W, h: H, pages: [recto, verso], labels: ["recto", "verso"] };
}

// =====================================================================
// 2. AGENCY FLYER — A5, recto (black) / verso (white)
// =====================================================================
function flyerAgence() {
  const W = 148, H = 210, M = 10;
  const service = (ic, letter, title, text) => `
    <div class="card" style="background:#131316;border:.25mm solid #232327;padding:4mm;height:100%">
      <div style="display:flex;justify-content:space-between;align-items:center;font-size:12pt">${icon(ic)}<span class="mono" style="font-size:6pt;color:#6b8bff">${letter}</span></div>
      <div class="display" style="font-size:11pt;margin-top:3mm">${title}</div>
      <div style="font-size:7.4pt;line-height:1.4;color:#a1a1a8;margin-top:1.6mm">${text}</div>
    </div>`;
  const shot = (src, kind, name, pos = "center") => `
    <figure>
      <img class="photo" src="${img(src)}" style="height:31mm;object-position:${pos}">
      <figcaption style="margin-top:2mm"><div class="mono" style="font-size:5.4pt;color:#6b8bff">${kind}</div><div style="font-size:7.6pt;font-weight:500;margin-top:.8mm">${name}</div></figcaption>
    </figure>`;

  const recto = page(W, H, `
    <div class="grid" style="background-size:12mm 12mm;height:${BLEED + 96}mm;-webkit-mask-image:linear-gradient(#000 55%,transparent)"></div>
    <div class="glow" style="width:150mm;height:110mm;left:30mm;top:-52mm"></div>
    <div class="abs" ${at(M, M, "width:44mm")}>${lockup("dark")}</div>
    <div class="abs mono" ${at(W - M - 50, M + 3.6, "width:50mm;text-align:right;font-size:6.4pt;color:#a1a1a8")}>Oran · Algérie</div>

    <div class="abs" ${at(M, 38, `width:${W - 2 * M}mm`)}>
      <div class="mono bluedk" style="font-size:7pt">Studio créatif &amp; digital</div>
      <h1 class="display" style="font-size:38pt;margin-top:4mm">Du pixel<br>à la <span class="blue">façade</span>.</h1>
      <p style="font-size:10pt;line-height:1.45;color:#c4c4ca;margin-top:5mm;max-width:104mm">Sites web, identité visuelle, enseignes et outils digitaux, pensés pour vous apporter des clients.</p>
    </div>

    <div class="abs" ${at(M, 97, `width:${W - 2 * M}mm;height:58mm;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:3mm`)}>
      ${service("monitor", "A", "Développement digital", "Sites vitrines, e-commerce, landing pages, applications web, UI/UX.")}
      ${service("store", "B", "Signalétique &amp; façades", "Enseignes lumineuses, lettres 3D, impression, supports QR.")}
      ${service("trending-up", "C", "Marketing digital", "Meta Ads, Google Business Profile, référencement local, contenus.")}
      ${service("qr-code", "D", "Produits digitaux", "Menus QR, menus TV animés, catalogues, automatisation.")}
    </div>

    <div class="abs mono" ${at(M, 160.5, "font-size:6pt;color:#a1a1a8")}>Quelques réalisations</div>
    <div class="abs" ${at(M, 165, `width:${W - 2 * M}mm;display:grid;grid-template-columns:repeat(3,1fr);gap:3mm`)}>
      ${shot("dr-meglali/cover.jpg", "Enseigne lumineuse", "Dr Meglali, Oran", "center 40%")}
      ${shot("maison-crousty/cover.jpg", "Menu TV animé", "Maison Crousty, Oran", "left center")}
      ${shot("cyno-protection-service/portfolio.jpg", "Site web", "Cyno Protection Service")}
    </div>
  `);

  const step = (src, n, title, text) => `
    <figure>
      <img class="photo" src="${img(src)}" style="height:41mm">
      <figcaption style="margin-top:2.2mm;display:flex;gap:2.4mm;line-height:1.25">
        <div class="mono blue" style="font-size:6.2pt;padding-top:.9mm">${n}</div>
        <div><div class="display" style="font-size:10pt">${title}</div><div style="font-size:7.2pt;color:#5f5f68;margin-top:.6mm">${text}</div></div>
      </figcaption>
    </figure>`;
  const method = ["Écoute", "Devis écrit", "Maquette validée", "Production", "Lancement &amp; suivi"];
  const contact = (ic, label, text) => `
    <div style="display:flex;gap:2mm;align-items:flex-start;line-height:1.2">
      <div style="font-size:9pt;padding-top:.3mm">${icon(ic)}</div>
      <div><div class="mono" style="font-size:5pt;color:#85858d">${label}</div><div style="font-size:7.6pt;margin-top:.5mm;white-space:nowrap">${text}</div></div>
    </div>`;
  const ig = business.social.instagram.replace(/^https:\/\/www\.instagram\.com\/|\/$/g, "");

  const verso = page(W, H, `
    <div class="abs" ${at(M, M, `width:${W - 2 * M}mm`)}>
      <div class="mono blue" style="font-size:6.6pt">Cas réel · Dr Meglali, neurochirurgien à Oran</div>
      <h2 class="display" style="font-size:25pt;margin-top:3mm">Du croquis à la pose.</h2>
      <p style="font-size:8.6pt;line-height:1.45;color:#5f5f68;margin-top:2.6mm;max-width:118mm">Un dessin sur un carnet, une maquette 3D sur la photo de sa façade, validée avant fabrication, puis des lettres 3D rétroéclairées posées sur le cabinet.</p>
    </div>
    <div class="abs" ${at(M, 43, `width:${W - 2 * M}mm;display:grid;grid-template-columns:1fr 1fr;column-gap:4mm;row-gap:4mm`)}>
      ${step("dr-meglali/step-croquis.jpg", "01", "Le croquis", "Le client nous envoie un dessin sur un carnet.")}
      ${step("dr-meglali/step-maquette-3d.jpg", "02", "La maquette 3D", "Nous montrons l'enseigne avant de la fabriquer.")}
      ${step("dr-meglali/step-fabrication.jpg", "03", "La fabrication", "Lettres 3D découpées et rétroéclairées en atelier.")}
      ${step("dr-meglali/step-pose.jpg", "04", "La pose", "L'enseigne installée sur la façade du cabinet.")}
    </div>

    <div class="abs" ${at(M, 157, `width:${W - 2 * M}mm`)}>
      <div style="display:flex;justify-content:space-between;align-items:baseline">
        <span class="mono" style="font-size:6pt;color:#5f5f68">Notre méthode, pour chaque projet</span>
        <span style="font-size:7pt;color:#5f5f68">Restaurants · Cliniques · Commerces</span>
      </div>
      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:1.6mm;margin-top:2.4mm">
        ${method.map((t, i) => `<div class="card" style="background:#f6f6f8;border-radius:2.4mm;padding:2.4mm 2.6mm"><div class="mono blue" style="font-size:5.6pt">0${i + 1}</div><div style="font-size:7.6pt;font-weight:600;margin-top:1mm;line-height:1.2">${t}</div></div>`).join("")}
      </div>
    </div>

    <div class="abs" style="left:0;right:0;bottom:0;height:${BLEED + 33}mm;background:#0b0b0d;color:#fff"></div>
    <div class="abs" ${at(M, H - 33 + 6, "width:36mm")}>${lockup("dark")}</div>
    <div class="abs dk" ${at(M, H - 33 + 17, `width:96mm;display:grid;grid-template-columns:1fr 1.25fr;gap:2.4mm 4mm;color:#fff`)}>
      ${contact("message-circle", "WhatsApp · Appel", business.phone.display)}
      ${contact("globe", "Site", SITE)}
      ${contact("map-pin", "Studio", `${business.address.district}, ${business.address.city}`)}
      ${contact("at-sign", "Instagram", "@" + ig)}
    </div>
    <div class="abs" ${at(W - M - 22, H - 33 + 5.5)}>${qrTile(`https://${SITE}/flyer`, 22, 2.3)}</div>
  `, "white");

  return { name: "flyer-agence-A5", w: W, h: H, pages: [recto, verso], labels: ["recto", "verso"] };
}

// =====================================================================
// 3. RESTAURANT FLYER — A5, one side (black)
// =====================================================================
function flyerResto() {
  const W = 148, H = 210, M = 10;
  const [ess, pro, prem] = digitalPresence.packs;
  const { min, max } = business.delivery.typicalDays;
  const price = (label, value, unit, text, hl = false) => `
    <div class="card" style="background:${hl ? "#16161a" : "#131316"};border:.25mm solid ${hl ? "#2a4dff" : "#232327"};padding:3.6mm 3.6mm 3.4mm">
      <div class="mono" style="font-size:5.6pt;color:${hl ? "#6b8bff" : "#a1a1a8"}">${label}</div>
      <div style="margin-top:2.2mm;font-size:6.6pt;color:#a1a1a8">${unit}</div>
      <div class="display" style="font-size:15pt;margin-top:.4mm;white-space:nowrap">${value}</div>
      <div style="font-size:7pt;line-height:1.4;color:#c4c4ca;margin-top:1.8mm">${text}</div>
    </div>`;
  const shot = (src, h, name, kind, pos = "center") => `
    <figure>
      <img class="photo" src="${img(src)}" style="height:${h}mm;object-position:${pos}">
      <figcaption style="margin-top:1.6mm;font-size:6.8pt"><span style="font-weight:500">${name}</span> <span style="color:#85858d">· ${kind}</span></figcaption>
    </figure>`;

  const recto = page(W, H, `
    <div class="grid" style="background-size:12mm 12mm;height:${BLEED + 80}mm;-webkit-mask-image:linear-gradient(#000 50%,transparent)"></div>
    <div class="glow" style="width:150mm;height:100mm;left:40mm;top:-50mm"></div>
    <div class="abs" ${at(M, M, "width:40mm")}>${lockup("dark")}</div>
    <div class="abs mono" ${at(W - M - 60, M + 3, "width:60mm;text-align:right;font-size:6.2pt;color:#a1a1a8")}>Offre restaurants</div>

    <div class="abs" ${at(M, 31, `width:${W - 2 * M}mm`)}>
      <div class="mono bluedk" style="font-size:6.8pt">Menu TV animé · Menu QR mobile</div>
      <h1 class="display" style="font-size:33pt;margin-top:3.4mm">Votre menu,<br>sur chaque <span class="blue">table</span>.</h1>
      <p style="font-size:9.4pt;line-height:1.45;color:#c4c4ca;margin-top:4mm;max-width:112mm">Menu TV animé en 4K au comptoir, menu QR sur le téléphone de vos clients. À Oran et partout en Algérie, livré en ${min} à ${max} jours en général.</p>
    </div>

    <div class="abs" ${at(M, 79, `width:${W - 2 * M}mm;display:grid;grid-template-columns:1.62fr 1fr;gap:3mm`)}>
      ${shot("maison-crousty/cover.jpg", 47, "Maison Crousty", "menu TV, 3 écrans 4K", "left center")}
      <div style="display:grid;grid-template-rows:1fr 1fr;gap:2mm">
        ${shot("meat-love/cover.jpg", 20.6, "Meat Love", "menu mobile")}
        ${shot("wonder-food/cover.jpg", 20.6, "Wonder Food's", "menu QR")}
      </div>
    </div>

    <div class="abs mono" ${at(M, 135.5, "font-size:6pt;color:#a1a1a8")}>Tarifs</div>
    <div class="abs" ${at(M, 139.5, `width:${W - 2 * M}mm;display:grid;grid-template-columns:1fr 1.2fr 1fr;gap:2.6mm`)}>
      ${price("Menu QR seul", da(qrOnly.from), "dès", "Toute votre carte sur le téléphone de vos clients, en un scan.")}
      ${price(`Pack ${digitalPresence.name}`, da(ess.price), "dès", `TV animée + menu QR.<br>${ess.name} · 1 écran<br>${pro.name} · 2 écrans, ${da(pro.price)}<br>${prem.name} · 3 écrans, ${da(prem.price)}`, true)}
      ${price("Forfait mensuel", da(monthlyPlan.price), "par mois", `${monthlyPlan.includes.fr[0].toUpperCase()}${monthlyPlan.includes.fr.slice(1)}.`)}
    </div>
    <div class="abs" ${at(M, 179.4, `width:100mm;font-size:6.4pt;line-height:1.4;color:#85858d`)}>Paiement ${payment.label.fr}. La TV est fournie par vous ; on vous aide à l'installer.</div>

    <div class="abs" ${at(M, 190.6)}>
      <div class="pill" style="font-size:9.4pt;height:9.4mm;padding:0 5mm 0 4mm"><span style="font-size:11pt;display:flex">${icon("message-circle", "ic").replace('class="ic"', 'class="ic" style="color:#fff"')}</span>Écrivez MENU sur WhatsApp</div>
    </div>
    <div class="abs" ${at(M + 71, 190.7, "font-size:7pt;line-height:1.35;color:#d6d6dc")}><span style="font-weight:600;font-size:9.6pt;color:#fff">${business.phone.display}</span><br>${SITE}</div>
    <div class="abs" ${at(W - M - 20, 180)}>${qrTile(`https://${SITE}/resto`, 20, 2.1)}</div>
  `);
  return { name: "flyer-restaurants-A5", w: W, h: H, pages: [recto], labels: ["recto"] };
}

// =====================================================================
const docs = [card(), flyerAgence(), flyerResto()];
const browser = await chromium.launch();
for (const d of docs) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}@page{size:${d.w + 2 * BLEED}mm ${d.h + 2 * BLEED}mm;margin:0}</style></head><body>${d.pages.join("")}</body></html>`;
  fs.writeFileSync(path.join(os.tmpdir(), `${d.name}.html`), html);
  const p = await browser.newPage({ deviceScaleFactor: d.w < 100 ? 6 : 3 });
  await p.goto(pathToFileURL(path.join(os.tmpdir(), `${d.name}.html`)).href);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForLoadState("networkidle");
  const pdf = path.join(OUT, `${d.name}_IMPRESSION-RVB.pdf`);
  await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true });
  // previews: trimmed (no bleed)
  const els = await p.$$("section.page");
  for (const [i, el] of els.entries()) {
    const b = await el.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY }; });
    const mm = 96 / 25.4;
    await p.screenshot({
      path: path.join(OUT, `${d.name}_${d.labels[i]}_apercu.png`),
      fullPage: true,
      clip: { x: b.x + BLEED * mm, y: b.y + BLEED * mm, width: d.w * mm, height: d.h * mm },
    });
  }
  await p.close();
  console.log(`✓ ${d.name}`);
}
await browser.close();
