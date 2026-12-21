import type { Pt } from "../core/types";
import type { WallInfo } from "../core/geometry";

export interface WallHit {
  wall: WallInfo;
  /** Distance along the wall. */
  along: number;
  y: number;
}
/** What the surrounding UI may ask of the live 3D scene. Filled in while the canvas is mounted. */
export const bridge: {
  ground: ((cx: number, cy: number, height?: number) => Pt | null) | null;
  wall: ((cx: number, cy: number) => WallHit | null) | null;
  capture: (() => string) | null;
} = { ground: null, wall: null, capture: null };

/** Walking direction from the on-screen pad on touch devices. */
export const pad = { x: 0, y: 0 };
