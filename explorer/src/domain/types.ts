import type { Layout } from "@/studio/core/types";

export type City = "Oran" | "Mascara";
export type PropertyType = "studio" | "office" | "commercial";

/** Where the record came from. Never upgraded silently: "verified" is a separate, user-made statement. */
export type Origin = "demo" | "manual" | "imported";
export type Availability = "available" | "to-visit" | "visited" | "negotiating" | "unavailable";
export type Condition = "new" | "good" | "refresh" | "renovate";

export type MediaKind = "photo" | "video" | "floorplan";
export interface MediaRef {
  id: string;
  kind: MediaKind;
  name: string;
  mime: string;
  size: number;
}

export interface Verification {
  visited: boolean;
  priceConfirmed: boolean;
  measured: boolean;
  ownerConfirmed: boolean;
  /** ISO date of the last change. */
  updatedAt?: string;
}

export interface Finance {
  /** Months of rent held as a refundable deposit. */
  depositMonths: number;
  /** Months of rent paid up front (6 or 12 is common). Prepaid rent, not an extra cost. */
  advanceMonths: number;
  /** Agency commission, in months of rent. 0 = direct from owner. */
  agencyMonths: number;
  /** Notary, lease registration, commercial-register paperwork. */
  adminFees: number;
  renovation: number;
  /** "layout" sums the furniture placed in the 3D studio. */
  furnishingMode: "layout" | "manual";
  furnishingManual: number;
  electricity: number;
  internet: number;
  water: number;
  charges: number;
  otherMonthly: number;
}

export interface Property {
  id: string;
  name: string;
  origin: Origin;
  sourceUrl?: string;
  sourceName?: string;
  /** Raw advert text, kept so an imported record can be checked against its source. */
  sourceText?: string;
  type: PropertyType;
  city: City;
  neighborhood: string;
  address?: string;
  lat: number;
  lng: number;
  /** false = pin is the neighbourhood's approximate centre. */
  pinExact: boolean;
  rent: number;
  area: number;
  rooms: number;
  /** 0 = ground floor. */
  floor: number;
  /** 1 (dark) to 5 (very bright). */
  light: number;
  condition: Condition;
  amenities: AmenityId[];
  contactName?: string;
  contactPhone?: string;
  contactRole?: "owner" | "agency" | "other";
  status: Availability;
  shortlisted: boolean;
  notes?: string;
  media: MediaRef[];
  verification: Verification;
  finance: Finance;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  maxMonthly: number;
  maxInitial: number;
  minArea: number;
  workstations: 2 | 3;
  defaults: Finance;
}

/** Everything the app stores, minus media blobs. */
export interface Workspace {
  properties: Property[];
  layouts: Record<string, Layout>;
  /** Your own prices, by catalog id. */
  priceBook: Record<string, number>;
  settings: Settings;
}

export const AMENITIES = [
  { id: "fibre", label: "Fibre / ADSL ready" },
  { id: "storefront", label: "Street-facing shopfront" },
  { id: "toilet", label: "Private toilet" },
  { id: "water", label: "Running water" },
  { id: "ac", label: "Air conditioning" },
  { id: "heating", label: "Gas / heating" },
  { id: "parking", label: "Parking nearby" },
  { id: "elevator", label: "Elevator" },
  { id: "security", label: "Security / caretaker" },
  { id: "threephase", label: "Three-phase power" },
  { id: "shutter", label: "Metal shutter" },
  { id: "signage", label: "Exterior sign allowed" },
] as const;
export type AmenityId = (typeof AMENITIES)[number]["id"];

export const TYPE_LABEL: Record<PropertyType, string> = {
  studio: "Studio",
  office: "Office",
  commercial: "Commercial space",
};
export const STATUS_LABEL: Record<Availability, string> = {
  available: "Available",
  "to-visit": "Visit planned",
  visited: "Visited",
  negotiating: "Negotiating",
  unavailable: "No longer available",
};
export const CONDITION_LABEL: Record<Condition, string> = {
  new: "New / turnkey",
  good: "Good",
  refresh: "Needs a refresh",
  renovate: "Needs renovation",
};
export const LIGHT_LABEL = ["", "Dark", "Dim", "Average", "Bright", "Very bright"];

export const floorLabel = (f: number) => (f === 0 ? "Ground floor" : f < 0 ? "Basement" : `Floor ${f}`);

export const isVerified = (p: Property) =>
  p.origin !== "demo" &&
  p.verification.visited &&
  p.verification.priceConfirmed &&
  p.verification.measured &&
  p.verification.ownerConfirmed;
