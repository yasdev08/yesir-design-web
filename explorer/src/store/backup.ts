import { DEFAULT_FINANCE } from "@/domain/finance";
import { CITIES } from "@/domain/places";
import { CONDITION_LABEL, STATUS_LABEL, TYPE_LABEL, type Property, type Workspace } from "@/domain/types";
import { CATALOG } from "@/studio/core/catalog";
import type { Layout } from "@/studio/core/types";
import { DEFAULT_SETTINGS, useApp } from "./app-store";
import { getMedia, putMedia } from "./media";

const APP = "yesir-spaces";
export const currentWorkspace = (): Workspace => {
  const { properties, layouts, priceBook, settings } = useApp.getState();
  return { properties, layouts, priceBook, settings };
};

const toDataUrl = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok(r.result as string);
    r.onerror = () => no(r.error);
    r.readAsDataURL(b);
  });

/** Everything in one JSON file. Videos are left out: they would make it unusably large. */
export async function exportBackup(): Promise<{ blob: Blob; videos: number }> {
  const workspace = currentWorkspace();
  const files: Record<string, string> = {};
  let videos = 0;
  const plans = Object.values(workspace.layouts).flatMap((l) => (l.plan ? [l.plan.mediaId] : []));
  const refs = workspace.properties.flatMap((p) => p.media);
  for (const m of refs) if (m.kind === "video") videos++;
  const ids = new Set([...refs.filter((m) => m.kind !== "video").map((m) => m.id), ...plans]);
  for (const id of ids) {
    const b = await getMedia(id);
    if (b) files[id] = await toDataUrl(b);
  }
  return { blob: new Blob([JSON.stringify({ app: APP, version: 1, exportedAt: new Date().toISOString(), workspace, files })], { type: "application/json" }), videos };
}

type Loose = Record<string, unknown>;
const obj = (v: unknown): v is Loose => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const nums = <T extends object>(v: unknown, d: T): T =>
  Object.fromEntries(Object.entries(d).map(([k, x]) => [k, obj(v) && typeof v[k] === typeof x && (typeof x !== "number" || Number.isFinite(v[k])) ? v[k] : x])) as T;

/** Accept only what the app can display; anything malformed is dropped, never trusted. */
export function readWorkspace(raw: unknown): Workspace {
  if (!obj(raw) || !Array.isArray(raw.properties)) throw new Error("This file isn’t a YESIR Spaces backup.");
  const properties = raw.properties.flatMap((p: unknown): Property[] => {
    if (!obj(p) || typeof p.id !== "string" || typeof p.name !== "string" || !CITIES.includes(p.city as never)) return [];
    const now = new Date().toISOString();
    const url = typeof p.sourceUrl === "string" && /^https?:\/\//i.test(p.sourceUrl) ? p.sourceUrl : undefined;
    const v = obj(p.verification) ? p.verification : {};
    const pick = <T extends string>(x: unknown, of: Record<T, string>, d: T) => (typeof x === "string" && x in of ? (x as T) : d);
    return [{
      ...(p as unknown as Property),
      sourceUrl: url,
      origin: p.origin === "demo" || p.origin === "imported" ? p.origin : "manual",
      type: pick(p.type, TYPE_LABEL, "office"),
      status: pick(p.status, STATUS_LABEL, "available"),
      condition: pick(p.condition, CONDITION_LABEL, "good"),
      neighborhood: String(p.neighborhood ?? ""),
      rent: num(p.rent, 0), area: num(p.area, 0), rooms: num(p.rooms, 1), floor: num(p.floor, 0), light: Math.min(5, Math.max(1, Math.round(num(p.light, 3)))),
      lat: num(p.lat, 35.697), lng: num(p.lng, -0.633), pinExact: p.pinExact === true, shortlisted: p.shortlisted === true,
      amenities: Array.isArray(p.amenities) ? p.amenities : [],
      media: Array.isArray(p.media) ? p.media.filter((m) => obj(m) && typeof m.id === "string") : [],
      verification: { visited: v.visited === true, priceConfirmed: v.priceConfirmed === true, measured: v.measured === true, ownerConfirmed: v.ownerConfirmed === true, updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : undefined },
      finance: nums(p.finance, DEFAULT_FINANCE),
      createdAt: typeof p.createdAt === "string" ? p.createdAt : now,
      updatedAt: typeof p.updatedAt === "string" ? p.updatedAt : now,
    }];
  });
  if (raw.properties.length && !properties.length) throw new Error("No readable property was found in this file.");
  const ids = new Set(properties.map((p) => p.id));
  const layouts: Record<string, Layout> = {};
  for (const [id, l] of Object.entries(obj(raw.layouts) ? raw.layouts : {})) {
    if (!ids.has(id) || !obj(l) || !Array.isArray(l.rooms) || !Array.isArray(l.openings) || !Array.isArray(l.objects) || !obj(l.env)) continue;
    const layout = l as unknown as Layout;
    if (!layout.rooms.every((r) => Array.isArray(r.points) && r.points.length >= 3 && r.points.every((q) => Number.isFinite(q.x) && Number.isFinite(q.z)))) continue;
    layouts[id] = { ...layout, objects: layout.objects.filter((o) => o.item in CATALOG && [o.x, o.y, o.z, o.rot, o.w, o.h, o.d].every(Number.isFinite)) };
  }
  const priceBook = Object.fromEntries(Object.entries(obj(raw.priceBook) ? raw.priceBook : {}).filter(([k, v]) => k in CATALOG && typeof v === "number" && v >= 0)) as Record<string, number>;
  const s = obj(raw.settings) ? raw.settings : {};
  return { properties, layouts, priceBook, settings: { ...nums(s, DEFAULT_SETTINGS), workstations: s.workstations === 3 ? 3 : 2, defaults: nums(s.defaults, DEFAULT_FINANCE) } };
}

export async function importBackup(file: File): Promise<number> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new Error("This file isn’t a YESIR Spaces backup.");
  }
  if (!obj(raw) || raw.app !== APP) throw new Error("This file isn’t a YESIR Spaces backup.");
  const w = readWorkspace(raw.workspace);
  for (const [id, url] of Object.entries(obj(raw.files) ? raw.files : {})) {
    if (typeof url !== "string") continue;
    const m = /^data:(image\/[\w.+-]+);base64,([\s\S]*)$/.exec(url);
    if (!m) continue;
    await putMedia(id, new Blob([Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0))], { type: m[1] }));
  }
  useApp.getState().replaceAll(w);
  return w.properties.length;
}
