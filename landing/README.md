# YESIR DESIGN — Meta ads landing page + video ads

One page, one job: turn a visitor from an Instagram/Facebook ad into a **WhatsApp conversation**.
Next.js 16 (App Router, TypeScript, Tailwind v4), React Three Fiber + drei, GSAP ScrollTrigger, Lenis.
Separate app from the main site (repo root): it has its own `package.json` and is deployed as its own Vercel project.

```
landing/
├── src/config/offer.ts        ← THE file to edit: offer, price, WhatsApp number, terms (delay, payment…)
├── src/components/            Hero, SlidingWords, Problem, Offer, Proof, Process, Faq, FinalCta, StickyWhatsApp
│   ├── journey/               3D scroll scene (JourneySection = loader/fallback, JourneyScene = R3F scene)
│   ├── WaButton.tsx           every WhatsApp CTA (section tag + UTM + "Contact" event)
│   └── MetaPixel.tsx          Pixel (or cookie-free fallback)
├── src/app/api/track          fallback event logger (no pixel ID)
├── src/ads/ + src/app/ads-render/[ad]   video ad compositions (not public in production)
├── ads/render.mjs             renders ads/out/*.mp4
├── ads/copy.md                primary texts + headlines (FR + darja)
├── public/proof/              project screenshots
└── public/journey/stage-*.webp  still frames of the 3D scene (fallback)
```

## Run locally

```bash
cd landing
npm install
npm run dev            # http://localhost:3000
```

Useful URL switches: `/?static=1` forces the no-3D fallback, `/?3d=1` forces 3D on any device.

## Change the offer, the price, the number

Everything is in **`src/config/offer.ts`**:

- `offer.name` — shown in the title, the offer section and every WhatsApp message.
- `offer.price` — a number (`35000`). Rendered as `35 000 DA` with a thin space. `null` shows `[PRIX DA]`.
- `offer.pricePrefix` — "À partir de".
- `terms` — delivery delay, payment terms, monthly option (used by the FAQ, the process and the offer card).
- `WHATSAPP_NUMBER` — international format, digits only.

Other copy lives next to its section: hero headline in `Hero.tsx`, the list of what's included in `Offer.tsx`
(**check it matches the pack exactly**), FAQ answers in `Faq.tsx` (two `[PLACEHOLDER]` remain: retouches
included before launch, and accepted payment methods), the 3D story captions in `journey/stages.ts`.

If you change the offer to something other than restaurants, also update the hero headline, `Problem.tsx`
and the 3D captions — they tell a restaurant story.

## Meta Pixel

Set **`NEXT_PUBLIC_META_PIXEL_ID`** (Vercel → Project → Settings → Environment Variables, or `.env.local`), then redeploy
(the value is baked in at build time). Note: your main site's config already references pixel `1389158877617713` —
use it here if it's the same ad account.

Events:
| Event | When |
|---|---|
| `PageView` | page load |
| `ViewContent` (`content_name: parcours`) | the 3D journey section enters the screen |
| `Contact` (`content_name: <section>`) | every WhatsApp click — hero, probleme, offre, processus, faq, final, sticky |

`fbevents.js` loads when the browser is idle so it never delays the hero; events fired before are queued.
**No pixel ID** → the same events are sent with `sendBeacon` to `/api/track`, which logs one JSON line per event
(Vercel → Logs, filter `landing_event`). No cookie, no IP stored.

## WhatsApp messages and UTMs

Every CTA opens `https://wa.me/213555343765?text=…` with:

> Bonjour YESIR DESIGN, je viens de votre page et je voudrais en savoir plus sur l'offre « Site web + menu QR pour restaurants ». [hero] (source: facebook / campagne: resto-dec)

`[hero]` is the section clicked; `source`/`campagne` come from `utm_source` / `utm_campaign` in the ad URL
(kept for the session, without cookies). Use URLs like `https://YOUR-DOMAIN/?utm_source=meta&utm_campaign=ad-a`.

## Swap the screenshots (proof section)

Edit the `projects` array in `src/components/Proof.tsx`:
- Put a portrait screenshot (about **600×1230**, `.webp`) in `public/proof/` and set `image: "/proof/xxx.webp"`.
- `image: null` shows a `[SCREENSHOT]` slot. **Eyüp Sultan** is hidden (commented out in the array) until there is a screenshot: add `public/proof/eyup-sultan.webp`, uncomment the line, and adjust `lg:grid-cols-4` on the `<ul>` (5 cards wrap to a second row; `lg:grid-cols-5` is too narrow).
- Current files: `wonder-food.webp` (from the main site's Wonder Food capture), `meat-love.webp` (capture of meatlove.vercel.app), `bendenia-food.webp` (capture of bendenia-food.vercel.app), `maison-mia.webp` (capture of maisonmia.vercel.app).
- Only real, delivered projects. Update `alt` text when you change an image.

## 3D scene & performance

- Hero text and CTA are server-rendered HTML/CSS: they paint before any JavaScript.
- three.js / R3F / GSAP load **only when the journey section is about one screen away**; the canvas stops rendering off-screen; DPR capped at 1.5.
- Fallback to 5 still frames on: `prefers-reduced-motion`, data saver, 2G/3G, `deviceMemory < 4`, fewer than 4 CPU cores, no WebGL.
- After changing the scene, regenerate the stills: `npm run dev`, then `node scripts/stills.mjs` (needs Playwright), then convert the PNGs to WebP (see the script).
- Lighthouse mobile (production build, simulated 4G): performance 97–99, LCP 2.1–2.2 s, CLS 0, accessibility/SEO/best practices 100.

## Video ads

`ads/out/` contains the 3 vertical ads (1080×1920, 30 fps, H.264, no music):
- `ad-a-enseigne.mp4` (14 s) — facade → sign → WhatsApp
- `ad-b-menu-qr.mp4` (13 s) — QR → menu on the phone
- `ad-c-kinetic.mp4` (13 s) — kinetic typography only

Copy for each (FR + darja, with character counts): **`ads/copy.md`**.

They reuse the same 3D scene, rendered frame by frame with headless Chromium + ffmpeg (free tools; Remotion was
not installed because its licence depends on company size). To re-render after a change:

```bash
npm run dev          # terminal 1
npm run ads          # terminal 2 — or: node ads/render.mjs b   (one ad)
```

Needs `ffmpeg` and Playwright's Chromium (`npx playwright install chromium` on your machine).
Compositions: `src/ads/AdComposition.tsx` (timelines, texts), `src/ads/EndCard.tsx` (last 2 s).
Preview one in the browser: `http://localhost:3000/ads-render/a`, then in the console `__setFrame(5)`.
Safe zones: no text above y=250 or below y=1520.

## Deploy on Vercel

1. vercel.com → **Add New… → Project** → import `yasdev08/yesir-design-web`.
2. **Root Directory: `landing`** (important — the repo root is the main site). Framework: Next.js (auto).
3. Environment variables: `NEXT_PUBLIC_META_PIXEL_ID` (and optionally `NEXT_PUBLIC_SITE_URL` = the final URL, for canonical + OG).
4. Deploy. Then **Settings → Domains** to add a domain/subdomain (e.g. `offre.your-domain.dz`).
5. Optional: Settings → Git → "Ignored Build Step" `git diff --quiet HEAD^ HEAD -- .` so the landing only rebuilds when `landing/` changes.

Check after deploy: open the URL with `?utm_source=test&utm_campaign=test`, click a button, verify the WhatsApp text;
in Meta Events Manager → Test events, you should see PageView, ViewContent (scroll to the 3D) and Contact.
