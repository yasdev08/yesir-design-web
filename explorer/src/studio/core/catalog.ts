/** Pure data: no three.js here, so finance, scoring and tests can use it. */

export type Mount = "floor" | "surface" | "wall" | "ceiling";
export type Category = "Desks" | "Seating" | "Tables" | "Storage" | "Tech" | "Lighting" | "Signage" | "Photo" | "Comfort";
/** What a piece contributes to the YESIR DESIGN STUDIO programme. */
export type Role =
  | "reception" | "desk" | "design-desk" | "task-chair" | "screen" | "computer" | "waiting" | "meeting-table"
  | "seat" | "storage" | "sample-storage" | "backdrop" | "product-table" | "photo-light" | "signage"
  | "ac" | "plant" | "light";

export interface CatalogItem {
  id: string;
  name: string;
  category: Category;
  /** Default width, height, depth in metres. */
  size: [number, number, number];
  /** Default estimate in DA. An assumption to replace with real quotes. */
  price: number;
  mount: Mount;
  /** Other objects can stand on it. */
  surface?: boolean;
  /** You can walk over or under it, so it never blocks. */
  flat?: boolean;
  roles?: Role[];
  color?: string;
  text?: string;
  /** Hanging height or default base height for wall pieces. */
  base?: number;
  /** Free depth needed in front to use it. */
  front?: number;
}

export const CATEGORIES: Category[] = ["Desks", "Seating", "Tables", "Storage", "Tech", "Lighting", "Signage", "Photo", "Comfort"];

const NAVY = "#0f2147";
const WHITE = "#f4f5f7";
const BLACK = "#17181c";
const OAK = "#c79f6e";

const items: CatalogItem[] = [
  { id: "desk", name: "Office desk", category: "Desks", size: [1.2, 0.74, 0.6], price: 18000, mount: "floor", surface: true, roles: ["desk"], color: OAK, front: 0.75 },
  { id: "desk-design", name: "Design desk, wide", category: "Desks", size: [1.6, 0.74, 0.75], price: 32000, mount: "floor", surface: true, roles: ["desk", "design-desk"], color: WHITE, front: 0.75 },
  { id: "reception", name: "Reception desk", category: "Desks", size: [1.6, 1.08, 0.65], price: 65000, mount: "floor", surface: true, roles: ["reception"], color: NAVY, front: 0.8 },

  { id: "chair-task", name: "Office chair", category: "Seating", size: [0.6, 1.02, 0.6], price: 16000, mount: "floor", roles: ["task-chair"], color: BLACK },
  { id: "chair-visitor", name: "Visitor chair", category: "Seating", size: [0.5, 0.82, 0.52], price: 7500, mount: "floor", roles: ["seat", "waiting"], color: NAVY },
  { id: "sofa", name: "Sofa, two seats", category: "Seating", size: [1.5, 0.78, 0.8], price: 48000, mount: "floor", roles: ["waiting"], color: "#2b3a5c", front: 0.6 },
  { id: "armchair", name: "Armchair", category: "Seating", size: [0.75, 0.78, 0.75], price: 24000, mount: "floor", roles: ["waiting"], color: "#8b93a5", front: 0.5 },
  { id: "stool", name: "Stool", category: "Seating", size: [0.38, 0.65, 0.38], price: 4500, mount: "floor", roles: ["seat"], color: BLACK },

  { id: "table-meeting", name: "Meeting table", category: "Tables", size: [1.4, 0.74, 0.8], price: 28000, mount: "floor", surface: true, roles: ["meeting-table"], color: OAK },
  { id: "table-round", name: "Round table", category: "Tables", size: [0.9, 0.74, 0.9], price: 18000, mount: "floor", surface: true, roles: ["meeting-table"], color: WHITE },
  { id: "table-coffee", name: "Coffee table", category: "Tables", size: [0.8, 0.38, 0.5], price: 9500, mount: "floor", surface: true, color: OAK },

  { id: "cabinet", name: "Storage cabinet", category: "Storage", size: [0.9, 1.9, 0.45], price: 35000, mount: "floor", roles: ["storage"], color: WHITE, front: 0.6 },
  { id: "shelf", name: "Open shelving", category: "Storage", size: [0.9, 1.85, 0.35], price: 15000, mount: "floor", roles: ["storage", "sample-storage"], color: OAK, front: 0.5 },
  { id: "drawers", name: "Drawer unit", category: "Storage", size: [0.42, 0.58, 0.5], price: 12000, mount: "floor", surface: true, roles: ["storage"], color: BLACK },
  { id: "roll-rack", name: "Vinyl & material rack", category: "Storage", size: [1, 1.7, 0.5], price: 20000, mount: "floor", roles: ["sample-storage"], color: "#3a3f4b", front: 0.6 },
  { id: "wall-shelf", name: "Wall shelf", category: "Storage", size: [1, 0.04, 0.25], price: 3500, mount: "wall", base: 1.5, color: OAK },

  { id: "monitor", name: "Monitor 24″", category: "Tech", size: [0.54, 0.42, 0.18], price: 25000, mount: "surface", roles: ["screen"], color: BLACK },
  { id: "monitor-pro", name: "Design monitor 27″", category: "Tech", size: [0.62, 0.47, 0.2], price: 48000, mount: "surface", roles: ["screen"], color: BLACK },
  { id: "pc", name: "PC tower", category: "Tech", size: [0.21, 0.44, 0.44], price: 95000, mount: "surface", roles: ["computer"], color: BLACK },
  { id: "laptop", name: "Laptop", category: "Tech", size: [0.33, 0.23, 0.24], price: 95000, mount: "surface", roles: ["computer", "screen"], color: "#9aa0ab" },
  { id: "tablet", name: "Graphics tablet", category: "Tech", size: [0.38, 0.02, 0.25], price: 22000, mount: "surface", color: BLACK },
  { id: "printer", name: "A3 colour printer", category: "Tech", size: [0.55, 0.38, 0.45], price: 75000, mount: "surface", color: WHITE },
  { id: "plotter", name: "Vinyl cutter", category: "Tech", size: [1.15, 1.05, 0.5], price: 130000, mount: "floor", color: "#3a3f4b", front: 0.7 },
  { id: "tv", name: "Display screen 50″", category: "Tech", size: [1.12, 0.65, 0.07], price: 62000, mount: "wall", base: 1.25, color: BLACK },

  { id: "led-panel", name: "LED ceiling panel", category: "Lighting", size: [0.6, 0.04, 0.6], price: 4000, mount: "ceiling", roles: ["light"], color: WHITE },
  { id: "led-linear", name: "Linear LED light", category: "Lighting", size: [1.2, 0.07, 0.08], price: 6000, mount: "ceiling", roles: ["light"], color: BLACK, base: 0.35 },
  { id: "pendant", name: "Pendant lamp", category: "Lighting", size: [0.36, 0.3, 0.36], price: 6500, mount: "ceiling", roles: ["light"], color: NAVY, base: 0.7 },
  { id: "floor-lamp", name: "Floor lamp", category: "Lighting", size: [0.36, 1.6, 0.36], price: 9000, mount: "floor", roles: ["light"], color: BLACK },
  { id: "desk-lamp", name: "Desk lamp", category: "Lighting", size: [0.18, 0.44, 0.34], price: 4500, mount: "surface", color: BLACK },
  { id: "led-strip", name: "Blue LED strip", category: "Lighting", size: [2, 0.02, 0.02], price: 2500, mount: "wall", base: 2.35, color: "#2a4dff" },

  { id: "sign-letters", name: "Illuminated 3D letters", category: "Signage", size: [1.5, 0.26, 0.07], price: 35000, mount: "wall", base: 1.75, roles: ["signage"], color: WHITE, text: "YESIR DESIGN" },
  { id: "marquee-letter", name: "Standing sample letter", category: "Signage", size: [0.5, 0.7, 0.14], price: 14000, mount: "surface", roles: ["signage"], color: "#2a4dff", text: "Y" },
  { id: "lightbox", name: "Lightbox sign", category: "Signage", size: [0.8, 0.5, 0.12], price: 20000, mount: "wall", base: 1.4, roles: ["signage"], color: "#2a4dff", text: "OPEN" },
  { id: "sample-board", name: "Material sample board", category: "Signage", size: [1.2, 0.9, 0.04], price: 12000, mount: "wall", base: 1, roles: ["signage"], color: BLACK },
  { id: "plinth", name: "Display plinth", category: "Signage", size: [0.45, 0.9, 0.35], price: 8000, mount: "floor", surface: true, color: WHITE },

  { id: "backdrop", name: "Photo backdrop", category: "Photo", size: [1.6, 2.1, 1.3], price: 16000, mount: "floor", flat: true, roles: ["backdrop"], color: WHITE },
  { id: "product-table", name: "Product shooting table", category: "Photo", size: [0.8, 0.76, 0.5], price: 12000, mount: "floor", surface: true, roles: ["product-table"], color: WHITE, front: 0.7 },
  { id: "softbox", name: "Softbox light", category: "Photo", size: [0.6, 1.9, 0.6], price: 9500, mount: "floor", roles: ["photo-light"], color: BLACK },
  { id: "tripod", name: "Camera tripod", category: "Photo", size: [0.55, 1.45, 0.55], price: 9000, mount: "floor", color: BLACK },

  { id: "ac", name: "Air conditioner", category: "Comfort", size: [0.86, 0.29, 0.22], price: 78000, mount: "wall", base: 2.25, roles: ["ac"], color: WHITE },
  { id: "plant", name: "Large plant", category: "Comfort", size: [0.55, 1.5, 0.55], price: 6000, mount: "floor", roles: ["plant"], color: "#2f7a4b" },
  { id: "plant-small", name: "Small plant", category: "Comfort", size: [0.22, 0.32, 0.22], price: 1500, mount: "surface", roles: ["plant"], color: "#3d8f5a" },
  { id: "rug", name: "Rug", category: "Comfort", size: [2, 0.012, 1.4], price: 11000, mount: "floor", flat: true, color: "#1c2f5c" },
  { id: "partition", name: "Glass partition", category: "Comfort", size: [1.2, 2, 0.05], price: 32000, mount: "floor", color: BLACK },
  { id: "dispenser", name: "Water dispenser", category: "Comfort", size: [0.32, 1.05, 0.34], price: 19000, mount: "floor", color: WHITE, front: 0.5 },
  { id: "bin", name: "Waste bin", category: "Comfort", size: [0.26, 0.32, 0.26], price: 1200, mount: "floor", color: BLACK },
  { id: "frame", name: "Framed poster", category: "Comfort", size: [0.5, 0.7, 0.03], price: 3500, mount: "wall", base: 1.25, color: "#2a4dff" },
];

export const CATALOG: Record<string, CatalogItem> = Object.fromEntries(items.map((i) => [i.id, i]));
export const CATALOG_LIST = items;
export const COLORS = [WHITE, BLACK, NAVY, "#2a4dff", "#3a3f4b", "#8b93a5", OAK, "#7b5637"];

export const priceOf = (o: { item: string; price?: number }, book: Record<string, number>) =>
  o.price ?? book[o.item] ?? CATALOG[o.item]?.price ?? 0;
