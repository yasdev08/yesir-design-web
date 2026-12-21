import type { City } from "./types";

/**
 * Approximate neighbourhood centres, for placing a pin when no exact address is known.
 * They are good to a few hundred metres at best; the UI always labels such pins as approximate
 * and the property form lets the user drag the pin to the real building.
 */
export const PLACES: Record<City, { center: [number, number]; neighborhoods: Record<string, [number, number]> }> = {
  Oran: {
    center: [35.6969, -0.6331],
    neighborhoods: {
      Downtown: [35.6985, -0.636],
      "Akid Lotfi": [35.7205, -0.586],
      Maraval: [35.679, -0.645],
      USTO: [35.7065, -0.574],
      "Bir El Djir": [35.719, -0.552],
      "Es Sénia": [35.651, -0.624],
      Gambetta: [35.7065, -0.619],
      Seddikia: [35.706, -0.602],
    },
  },
  Mascara: {
    center: [35.3966, 0.1403],
    neighborhoods: {
      "City centre": [35.3966, 0.1403],
      "Bab Ali": [35.4015, 0.1405],
    },
  },
};

export const CITIES = Object.keys(PLACES) as City[];

export function placeFor(city: City, neighborhood: string): [number, number] {
  return PLACES[city].neighborhoods[neighborhood] ?? PLACES[city].center;
}

/** Portals to search by hand. The app never scrapes them. */
export const PORTALS = [
  {
    name: "Ouedkniss",
    detail: "Rental category. Set the wilaya to Oran (31) or Mascara (29) in its filters.",
    url: "https://www.ouedkniss.com/immobilier-location/1?lang=fr",
  },
  {
    name: "Facebook Marketplace & groups",
    detail: "Search “location local Oran” or “كراء محل معسكر”. Many owners only post here.",
    url: "https://www.facebook.com/marketplace/",
  },
  {
    name: "Google Maps: agencies in Oran",
    detail: "Call neighbourhood agencies directly.",
    url: "https://www.google.com/maps/search/agence+immobili%C3%A8re+Oran",
  },
  {
    name: "Google Maps: agencies in Mascara",
    detail: "Call neighbourhood agencies directly.",
    url: "https://www.google.com/maps/search/agence+immobili%C3%A8re+Mascara+Alg%C3%A9rie",
  },
];
