/** Plan coordinates, in metres: x to the right, z down the page (three.js ground plane). */
export interface Pt {
  x: number;
  z: number;
}

export type OpeningKind = "door" | "window" | "storefront" | "passage";

export interface Opening {
  id: string;
  roomId: string;
  /** Index of the wall: the edge from points[wall] to points[wall + 1]. */
  wall: number;
  kind: OpeningKind;
  /** Metres from the start of the wall to the middle of the opening. */
  offset: number;
  width: number;
  height: number;
  /** Height of the bottom edge above the floor. */
  sill: number;
}

export type FloorMaterial = "tile-light" | "tile-grey" | "granito" | "wood" | "concrete" | "carpet-navy";
export type WallMaterial = "white" | "warm-white" | "light-grey" | "navy" | "black" | "brick" | "slats";

export interface Room {
  id: string;
  name: string;
  /** Interior outline, clockwise on the page (positive shoelace area in x/z). */
  points: Pt[];
  height: number;
  wallThickness: number;
  floor: FloorMaterial;
  walls: WallMaterial;
  /** Per-wall overrides, e.g. one navy accent wall. */
  accents?: Record<number, WallMaterial>;
}

export interface PlacedObject {
  id: string;
  /** Catalog id. */
  item: string;
  x: number;
  z: number;
  /** Height of the object's base above the floor. */
  y: number;
  /** Radians about the vertical axis; 0 faces +z. */
  rot: number;
  w: number;
  h: number;
  d: number;
  color?: string;
  text?: string;
  /** Overrides the price book for this one object. 0 = already owned. */
  price?: number;
  locked?: boolean;
}

export interface PlanImage {
  mediaId: string;
  /** Top-left corner of the image in plan metres. */
  x: number;
  z: number;
  /** Metres per image pixel. */
  scale: number;
  opacity: number;
  visible: boolean;
}

export interface Environment {
  /** Hour of the day, 6 to 20. */
  hour: number;
  season: "winter" | "equinox" | "summer";
  /** Compass bearing of the top of the plan, in degrees (0 = north is up). */
  bearing: number;
  /** 0 to 1.5, brightness of artificial lighting. */
  lamps: number;
}

export interface Layout {
  rooms: Room[];
  openings: Opening[];
  objects: PlacedObject[];
  env: Environment;
  plan?: PlanImage;
}
