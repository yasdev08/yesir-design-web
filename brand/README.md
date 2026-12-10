YESIR DESIGN is a digital studio from Oran, Algeria — websites, visual identity and digital solutions for restaurants, clinics, hotels and growing local businesses. The look is **black, white and one electric blue**: premium, technical, confident, never decorative.

## Content fundamentals

- **French first.** Client-facing copy is French; English versions mirror it word for word (the site and the card exist in both). Keep accents: *Création*, *Identité*, *Référencement*.
- **"Nous", "vous".** The studio speaks as *nous* and addresses the client as *vous*. Founder-voice landing pages may use *je*.
- **Outcome over craft.** Sell clients, bookings, trust — not "beautiful websites". Real lines: "Des sites web et une identité visuelle pensés pour vous apporter des *clients*." · "Un design pensé pour performer, pas seulement pour plaire." · "Nous concevons des expériences digitales qui génèrent des résultats."
- **Every CTA leads to WhatsApp.** Verb-first, short: "Démarrer sur WhatsApp", "Voir notre méthode", "Envoyer sur WhatsApp".
- **Casing.** Headlines in sentence case. Eyebrows, service lists on print and the tagline line are UPPERCASE with wide tracking ("CRÉATION DE SITES WEB • IDENTITÉ VISUELLE • SOLUTIONS DIGITALES"), separated by a blue `•`.
- **Prices** in DA with a thin space for thousands: "35 000 – 55 000 DA".
- **No emoji** in site or print copy. (WhatsApp auto-replies may use them sparingly.)

## Visual foundations

### Color
- The brand is **`black` + `white` + `blue`**. Blue is the only hue on the website and the card; spend it on one thing per view — the primary action, the eyebrow, the icon, the highlighted word.
- Pages alternate **white sections** (`light` theme: `surface`, `surface-paper`) and **black sections** (`dark` theme: hero, why-us, contact, footer). Wrap a black section in `data-theme="dark"`; every token flips.
- Text: `ink` for headings and body, `ink-muted` for supporting copy, `ink-faint` only for marquee items on black.
- Small blue text on black uses `blue-on-dark`, never `blue` (3.4:1). `blue` on black is for fills, icons and type 24px+.
- Highlight one word of a headline by colouring it `blue` with `<em>` (no italics): "pour vous apporter des *clients*."
- **Pack flyers only:** the three offer tiers carry their own colour. Starter = `starter-blue` on white; Business = `navy` with `gold` accents; Premium = `navy`/`navy-deep` with `gold` and `gold-light`. Don't bring gold or navy into the website or stationery.
- `check-green` is for check marks and WhatsApp cues on dark grounds only.

### Type
- **Bricolage Grotesque 600** (`display`) for H1–H3, tracked −0.02em: `display-hero`, `heading-section`, `heading-card`, `heading-row`.
- **Inter** (`sans`) for everything you read: `body-lg` (hero sub), `body`, `body-sm`, `title-sm`, `button`, `caption`.
- **IBM Plex Mono 500** (`mono`) for `label-mono` eyebrows (uppercase, 0.12em) and `numeral-mono` step numbers 01–08.
- The logo's wide geometric letterforms are part of the logo artwork only — never type headlines in an imitation of it.

### Spacing & layout
- Content sits in a `container-max` (1180px) column with `space-28` side gutters; section heads stop at `text-max` (640px).
- Sections breathe: `space-120` top and bottom (80px on phones), `space-64` from head to content.
- Grids: services 3 → 2 → 1 columns with `space-22` gaps; why-us 2 → 1 columns as a hairline grid (1px `line` gaps inside a `radius-lg` frame).

### Shape, borders, shadows
- Buttons and chips are **pills** (`radius-pill`). Cards and panels are `radius-lg`; inputs `radius-sm`; icon tiles `radius-icon`.
- Cards are flat at rest on `surface-paper`; on hover they lift 6px, turn `surface` and take `shadow-card-hover`. No other elevation.
- Hairlines (`line`) separate process rows and frame chips. The only coloured shadow is `shadow-whatsapp`.

### Motion & states
- One easing everywhere: `cubic-bezier(.22,1,.36,1)`. Buttons 0.25s, cards 0.35s, scroll reveal 0.7s (fade + 22px rise).
- Hover: buttons rise 2px, primary darkens to `blue-deep`; ghost borders go to `line-strong`; chips get a `blue` border on `blue-tint`.
- Focus: a solid 2px `blue` outline offset 3px.
- Respect `prefers-reduced-motion`: no rise, no marquee, no reveal.

### Imagery & backgrounds
- Hero on black: a faint 12 × 8 grid of `white` 4.5% hairlines and one soft `blue` radial glow from the top. The business card uses dark stacked chevron planes that echo the Y mark.
- Print renders: matte black stock, silver/white foil for YESIR, blue for the mark's wedge and DESIGN.
- Device mockups (laptop + phone) carry offer flyers; real client work over stock.

## Logo

- Primary: **`yesir-lockup-horizontal`** — the Y mark (blue wedge + silver Y) beside YESIR, with DESIGN spaced wide in `blue` beneath. Use on `black` only.
- **`yesir-wordmark-stacked`** — wordmark where the Y itself carries the blue wedge; for centred compositions.
- **`yesir-mark`** — the Y alone, for avatars, favicons, the card's signature line.
- The older **box wordmarks** (`yesir-box-wordmark-dark` / `-light`) are legacy: don't use them in new work.
- Keep clear space of at least the height of the E around the lockup; never recolour the wedge, never set the logo on blue.

## Iconography

- Line icons on a 24px grid, 2px stroke, round caps and joins, `fill: none`, stroked in `blue` (Feather/Lucide family). Inside a 48px `blue-tint` tile on light cards; bare on black.
- On print and the card: thin-outlined blue icons (phone, mail, globe, pin) in a circle or bare.
- WhatsApp is the one recurring action icon; the speech-bubble glyph sits in buttons and the floating `blue` disc.
