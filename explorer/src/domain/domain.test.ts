import { describe, expect, it } from "vitest";
import { computeCosts, cumulativeCash, DEFAULT_FINANCE } from "./finance";
import { parseAd } from "./import-ad";

describe("computeCosts", () => {
  const p = { rent: 40000, finance: { ...DEFAULT_FINANCE, renovation: 50000, furnishingMode: "manual" as const, furnishingManual: 300000 } };
  const c = computeCosts(p, undefined, {});
  it("adds up", () => {
    expect(c.deposit).toBe(80000);
    expect(c.monthly).toBe(40000 + 6000 + 4000 + 1500);
    expect(c.initial).toBe(80000 + 40000 + 25000 + 50000 + 300000);
    expect(c.firstYear).toBe(c.initial + 12 * c.monthly);
    expect(c.cashToOpen).toBe(c.initial + 6 * 40000);
  });
  it.each([0, 1, 6, 12])("cumulative cash ends at the first-year cost with %i months prepaid", (advanceMonths) => {
    const q = { ...p, finance: { ...p.finance, advanceMonths } };
    expect(cumulativeCash(q, computeCosts(q, undefined, {})).at(-1)).toBe(c.firstYear);
  });
});

describe("parseAd", () => {
  it("reads a typical French ad", () => {
    const a = parseAd("Location local commercial 45 m² Akid Lotfi Oran\nRDC avec vitrine, sanitaire, climatisation. Prix 6 millions / mois, 1 an d'avance\nTél 0550 12 34 56");
    expect(a).toMatchObject({ type: "commercial", city: "Oran", neighborhood: "Akid Lotfi", area: 45, rent: 60000, floor: 0, advanceMonths: 12, phone: "0550 12 34 56" });
    expect(a.amenities).toEqual(expect.arrayContaining(["storefront", "toilet", "ac"]));
    expect(a.notes[0]).toContain("centimes");
  });
  it("reads DA prices with separators, and floors", () => {
    expect(parseAd("Bureau F3 à Bir El Djir, 2ème étage, 75m2, 45 000 DA")).toMatchObject({ rent: 45000, rooms: 3, floor: 2, area: 75, type: "office", neighborhood: "Bir El Djir" });
    expect(parseAd("loyer 45.000 DA").rent).toBe(45000);
  });
  it("divides yearly rents", () => expect(parseAd("Bureau 480 000 DA par an, Mascara centre ville")).toMatchObject({ rent: 40000, city: "Mascara", neighborhood: "City centre" }));
  it("invents nothing", () => {
    const a = parseAd("Bel espace");
    expect([a.rent, a.area, a.city, a.phone, a.floor]).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
});
