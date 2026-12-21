# YESIR Spaces

A decision tool for choosing and planning a rental studio, office or shop in **Oran** or **Mascara**. Record a place, rebuild it in 3D from its measurements, arrange the YESIR DESIGN studio inside it, and compare what each option really costs.

It is a standalone Next.js app. The main website and `landing/` do not depend on it.

```bash
cd explorer
npm install
npm run dev        # http://localhost:3000
```

No account, API key or paid service is needed. To deploy on Vercel, create a project from this repository with **Root Directory** set to `explorer`.

## What is real and what is not

| Label | Meaning |
| --- | --- |
| **DEMO DATA** | Invented by the app so you can try it. Can never be marked as verified. |
| **Imported** | Read from an advert you pasted. Check every field. |
| **Manual** | You typed it in. |
| **Verified by you** | You ticked all four checks: visited, rent confirmed, measured, owner checked. |

The app never fetches listings. Portals do not offer an open interface for it, so Explore links to them and *Import from an advert* reads the text you paste (French or Arabic).

These values are **estimates to replace with your own**: furniture prices, default utilities and fees, and neighbourhood pin positions. The averages for Oran and Mascara describe only the properties you recorded, not the market.

## 3D reconstruction

The model is built from dimensions, not computed from photos. Type a length and width, or upload a floor plan, set its scale from one known length and trace the walls. Photos you add can be viewed beside the model for reference.

Shortcuts in the studio: `Ctrl+Z` / `Ctrl+Shift+Z` undo and redo, `R` turn, arrows move 5 cm (1 cm with `Shift`), `Ctrl+D` duplicate, `Del` delete, `F` fit the view. Hold `Shift` while turning the ring for 1° steps. To walk inside, use WASD, ZQSD or the arrows.

## Where data lives

Properties and layouts are in `localStorage`; photos, videos and plans in IndexedDB. Clearing the browser's data erases them, so use **Settings > Export a backup** (videos are not included).

### Optional cloud copy (Supabase)

1. Create a Supabase project and run `supabase/migrations/0001_workspaces.sql` in its SQL editor.
2. Copy `.env.example` to `.env.local` and fill in the project URL and anon key.
3. In Supabase, add your site's `/settings` address to the allowed redirect URLs.

Settings then offers sign-in by email link, *Save to the cloud* and *Load from the cloud*. Row-level security limits each user to their own row. Media files stay local. This part has not been tested against a live Supabase project.

## Code map

| Path | Role |
| --- | --- |
| `src/domain/` | Property model, costs, scoring, advert parsing, demo data |
| `src/studio/core/` | Geometry, catalogue, layout checks, automatic arrangement. No three.js. |
| `src/studio/scene/` | The three.js scene: walls, models, cameras, dragging |
| `src/studio/ui/` | Studio panels and the 2D plan editor |
| `src/features/` | Dashboard, properties, map, comparison, budget, settings |
| `src/store/` | Saved state, media, backup, cloud copy |

To add a piece of furniture: one entry in `src/studio/core/catalog.ts` and one model in `src/studio/scene/models.tsx`.

## Checks

```bash
npm run lint && npm run typecheck && npm test
npm run e2e        # needs the app running and Playwright installed; BASE_URL sets the address
```

## Credits

Illuminated letters use Helvetiker from three.js (MgOpen, © Magenta Ltd, [licence](http://www.ellak.gr/fonts/MgOpen/license.html)). Maps © OpenStreetMap contributors.
