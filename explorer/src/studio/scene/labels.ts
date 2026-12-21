/** Names and swatches only: importable without pulling in three.js. */
import type { FloorMaterial, WallMaterial } from "../core/types";

export const FLOOR_LABEL: Record<FloorMaterial, string> = { "tile-light": "Light tile", "tile-grey": "Grey tile", granito: "Granito", wood: "Wood laminate", concrete: "Concrete", "carpet-navy": "Navy carpet" };
export const FLOOR_SWATCH: Record<FloorMaterial, string> = { "tile-light": "#e6e4df", "tile-grey": "#9a9ca0", granito: "#c9c0b2", wood: "#b98d5e", concrete: "#a3a4a5", "carpet-navy": "#1b2a4e" };
export const WALL_COLOR: Record<WallMaterial, string> = { white: "#f3f3f1", "warm-white": "#ece4d6", "light-grey": "#c9ccd1", navy: "#14264f", black: "#1b1c20", brick: "#ffffff", slats: "#ffffff" };
export const WALL_LABEL: Record<WallMaterial, string> = { white: "White", "warm-white": "Warm white", "light-grey": "Light grey", navy: "Deep navy", black: "Black", brick: "Brick", slats: "Wood slats" };
export const WALL_SWATCH: Record<WallMaterial, string> = { ...WALL_COLOR, brick: "#a85a42", slats: "#a87a4d" };
