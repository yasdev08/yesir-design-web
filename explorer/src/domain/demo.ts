import { autoLayout } from "@/studio/core/autolayout";
import { attachRoom, DEFAULT_ENV, makeOpening, makeRoom } from "@/studio/core/build";
import { lShape, rect, usableArea } from "@/studio/core/geometry";
import type { Layout } from "@/studio/core/types";
import { DEFAULT_FINANCE } from "./finance";
import { placeFor } from "./places";
import type { Property } from "./types";

/**
 * DEMO DATA. None of these places exist: names, rents and sizes are invented so the app can be
 * tried before the first real visit. They carry origin "demo", which the UI labels everywhere and
 * which can never become "verified".
 */

const at = "2026-01-01T00:00:00.000Z";
type Seed = Pick<Property, "id" | "name" | "type" | "city" | "neighborhood" | "rent" | "floor" | "light" | "condition" | "amenities" | "status"> & {
  finance?: Partial<Property["finance"]>;
  shortlisted?: boolean;
  layout: () => Layout;
};

const env = { ...DEFAULT_ENV };

const SEEDS: Seed[] = [
  {
    id: "demo-akid", name: "Corner shop near the seafront", type: "commercial", city: "Oran", neighborhood: "Akid Lotfi", rent: 75000, floor: 0, light: 5, condition: "good",
    amenities: ["storefront", "fibre", "toilet", "ac", "shutter", "signage"], status: "to-visit", shortlisted: true, finance: { advanceMonths: 12, renovation: 60000 },
    layout: () => {
      const r = makeRoom("Shop", lShape(7.2, 7.6, 2.8, 3), { height: 3.2, floor: "granito", accents: { 0: "navy" } });
      return { rooms: [r], openings: [makeOpening(r, 4, "storefront", { width: 3 }), makeOpening(r, 1, "window", { width: 1.6 })], objects: [], env: { ...env, bearing: 20 } };
    },
  },
  {
    id: "demo-usto", name: "Two-room office by the university", type: "office", city: "Oran", neighborhood: "USTO", rent: 42000, floor: 2, light: 4, condition: "good",
    amenities: ["fibre", "toilet", "water", "elevator", "parking"], status: "available", shortlisted: true, finance: { renovation: 35000 },
    layout: () => {
      const r = makeRoom("Reception & studio", rect(0, 0, 5.6, 5.2), { floor: "tile-light" });
      const base: Layout = { rooms: [r], openings: [makeOpening(r, 2, "door", { offset: 1.2 }), makeOpening(r, 3, "window", { width: 1.6 })], objects: [], env };
      const l = attachRoom(base, r.id, 0, 5.6, 3.4, "Back office")!;
      const b = l.rooms[1];
      return { ...l, openings: [...l.openings, makeOpening(b, 2, "window", { width: 1.8 }), makeOpening(b, 1, "window", { width: 1.2 })] };
    },
  },
  {
    id: "demo-maraval", name: "Compact studio on a quiet street", type: "studio", city: "Oran", neighborhood: "Maraval", rent: 28000, floor: 1, light: 3, condition: "refresh",
    amenities: ["toilet", "water", "heating"], status: "available", finance: { renovation: 80000, agencyMonths: 0 },
    layout: () => {
      const r = makeRoom("Studio", rect(0, 0, 4, 6.2), { height: 2.8, floor: "tile-grey" });
      return { rooms: [r], openings: [makeOpening(r, 2, "door", { offset: 0.9 }), makeOpening(r, 0, "window", { width: 1.8 })], objects: [], env };
    },
  },
  {
    id: "demo-downtown", name: "High-ceiling flat in an old building", type: "office", city: "Oran", neighborhood: "Downtown", rent: 50000, floor: 3, light: 4, condition: "renovate",
    amenities: ["water", "toilet", "heating"], status: "available", finance: { renovation: 420000 },
    layout: () => {
      const r = makeRoom("Front room", rect(0, 0, 6.4, 4.8), { height: 3.6, floor: "wood", walls: "warm-white", wallThickness: 0.3 });
      const base: Layout = { rooms: [r], openings: [makeOpening(r, 2, "door", { offset: 5.4 }), makeOpening(r, 3, "window", { height: 2.2, sill: 0.4 })], objects: [], env };
      const l = attachRoom(base, r.id, 1, 4.8, 4.2, "Second room", "passage")!;
      return { ...l, openings: [...l.openings, makeOpening(l.rooms[1], 1, "window", { width: 1.4, height: 2.2, sill: 0.4 })] };
    },
  },
  {
    id: "demo-mascara", name: "Shop with back room on a main street", type: "commercial", city: "Mascara", neighborhood: "City centre", rent: 32000, floor: 0, light: 4, condition: "good",
    amenities: ["storefront", "fibre", "toilet", "water", "shutter", "signage"], status: "available", shortlisted: true, finance: { renovation: 70000 },
    layout: () => {
      const r = makeRoom("Shop", rect(0, 0, 5, 7), { height: 3.1, floor: "tile-grey" });
      const base: Layout = { rooms: [r], openings: [makeOpening(r, 2, "storefront", { width: 3.2 })], objects: [], env: { ...env, bearing: 160 } };
      const l = attachRoom(base, r.id, 0, 5, 3, "Back room")!;
      return { ...l, openings: [...l.openings, makeOpening(l.rooms[1], 2, "window", { width: 1 })] };
    },
  },
  {
    id: "demo-babali", name: "First-floor office above shops", type: "office", city: "Mascara", neighborhood: "Bab Ali", rent: 20000, floor: 1, light: 3, condition: "refresh",
    amenities: ["water", "toilet", "parking"], status: "available", finance: { renovation: 110000, agencyMonths: 0 },
    layout: () => {
      const r = makeRoom("Office", rect(0, 0, 6.6, 5.4), { floor: "tile-light" });
      return { rooms: [r], openings: [makeOpening(r, 2, "door", { offset: 5.6 }), makeOpening(r, 0, "window", { offset: 1.8 }), makeOpening(r, 0, "window", { offset: 4.8 })], objects: [], env };
    },
  },
];

export function demoWorkspace(): { properties: Property[]; layouts: Record<string, Layout> } {
  const layouts: Record<string, Layout> = {};
  const properties = SEEDS.map(({ layout, finance, shortlisted = false, ...s }): Property => {
    const l = layout();
    l.objects = autoLayout(l, { stations: 2 }).objects;
    layouts[s.id] = l;
    const [lat, lng] = placeFor(s.city, s.neighborhood);
    const area = Math.round(usableArea(l.rooms));
    return {
      ...s, lat, lng, pinExact: false, area, rooms: l.rooms.length, origin: "demo", shortlisted, media: [],
      notes: "Demo record. This place does not exist; it shows what a finished record looks like.",
      verification: { visited: false, priceConfirmed: false, measured: false, ownerConfirmed: false },
      finance: { ...DEFAULT_FINANCE, ...finance }, createdAt: at, updatedAt: at,
    };
  });
  return { properties, layouts };
}
