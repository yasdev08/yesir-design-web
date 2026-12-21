"use client";
import { useMemo, useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { toast } from "sonner";
import { demoWorkspace } from "@/domain/demo";
import { evaluate, type Evaluation } from "@/domain/evaluate";
import { computeCosts, DEFAULT_FINANCE, type Costs } from "@/domain/finance";
import type { Property, Settings, Workspace } from "@/domain/types";
import type { Layout } from "@/studio/core/types";
import { deleteMedia } from "./media";

export const DEFAULT_SETTINGS: Settings = { maxMonthly: 70000, maxInitial: 1800000, minArea: 30, workstations: 2, defaults: DEFAULT_FINANCE };

interface AppState extends Workspace {
  /** Demo data is seeded once; removing it is remembered. */
  seeded: boolean;
  /** Up to four property ids, in column order. */
  compare: string[];
  saveProperty: (p: Property) => void;
  patchProperty: (id: string, patch: Partial<Property>) => void;
  removeProperty: (id: string) => void;
  saveLayout: (id: string, l: Layout) => void;
  setPrice: (item: string, price: number | null) => void;
  setSettings: (s: Partial<Settings>) => void;
  toggleCompare: (id: string) => void;
  setCompare: (ids: string[]) => void;
  loadDemo: () => void;
  removeDemo: () => void;
  replaceAll: (w: Workspace) => void;
}

/** localStorage that reports a full disk instead of throwing inside an event handler. */
const safeStorage = createJSONStorage(() => ({
  getItem: (k) => localStorage.getItem(k),
  removeItem: (k) => localStorage.removeItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      toast.error("Your browser's storage is full. Export a backup from Settings, then remove old properties.", { id: "quota" });
    }
  },
}));

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      properties: [],
      layouts: {},
      priceBook: {},
      settings: DEFAULT_SETTINGS,
      seeded: false,
      compare: [],
      saveProperty: (p) =>
        set((s) => {
          const next = { ...p, updatedAt: new Date().toISOString() };
          return { properties: s.properties.some((x) => x.id === p.id) ? s.properties.map((x) => (x.id === p.id ? next : x)) : [next, ...s.properties] };
        }),
      patchProperty: (id, patch) =>
        set((s) => ({ properties: s.properties.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)) })),
      removeProperty: (id) => {
        const p = get().properties.find((x) => x.id === id);
        if (p) void deleteMedia(p.media.map((m) => m.id));
        set((s) => {
          const layouts = { ...s.layouts };
          delete layouts[id];
          return { properties: s.properties.filter((x) => x.id !== id), layouts, compare: s.compare.filter((x) => x !== id) };
        });
      },
      saveLayout: (id, l) =>
        set((s) => ({
          layouts: { ...s.layouts, [id]: l },
          properties: s.properties.map((p) => (p.id === id ? { ...p, updatedAt: new Date().toISOString() } : p)),
        })),
      setPrice: (item, price) =>
        set((s) => {
          const priceBook = { ...s.priceBook };
          if (price === null) delete priceBook[item];
          else priceBook[item] = price;
          return { priceBook };
        }),
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      toggleCompare: (id) =>
        set((s) => {
          if (s.compare.includes(id)) return { compare: s.compare.filter((x) => x !== id) };
          if (s.compare.length >= 4) {
            toast("You can compare four properties at a time. Remove one first.");
            return s;
          }
          return { compare: [...s.compare, id] };
        }),
      setCompare: (compare) => set({ compare }),
      loadDemo: () =>
        set((s) => {
          const d = demoWorkspace();
          const own = s.properties.filter((p) => p.origin !== "demo");
          return { properties: [...own, ...d.properties], layouts: { ...s.layouts, ...d.layouts }, seeded: true, compare: s.compare.length ? s.compare : ["demo-akid", "demo-usto", "demo-mascara"] };
        }),
      removeDemo: () =>
        set((s) => {
          const demo = new Set(s.properties.filter((p) => p.origin === "demo").map((p) => p.id));
          return {
            properties: s.properties.filter((p) => !demo.has(p.id)),
            layouts: Object.fromEntries(Object.entries(s.layouts).filter(([id]) => !demo.has(id))),
            compare: s.compare.filter((id) => !demo.has(id)),
          };
        }),
      replaceAll: (w) => set((s) => ({ ...w, seeded: true, compare: s.compare.filter((id) => w.properties.some((p) => p.id === id)) })),
    }),
    {
      name: "yesir-spaces",
      version: 1,
      storage: safeStorage,
      skipHydration: true,
      onRehydrateStorage: () => (state) => {
        if (state && !state.seeded) state.loadDemo();
      },
    },
  ),
);

export const useHydrated = () =>
  useSyncExternalStore(
    (cb) => useApp.persist.onFinishHydration(cb),
    () => useApp.persist.hasHydrated(),
    () => false,
  );

export interface Assessed {
  property: Property;
  layout: Layout | undefined;
  costs: Costs;
  evaluation: Evaluation;
}
const cache = new Map<string, { key: unknown[]; value: Assessed }>();
/** Costs and scoring for one property, recomputed only when its inputs change. */
export function assess(p: Property, s: Pick<AppState, "layouts" | "priceBook" | "settings">): Assessed {
  const layout = s.layouts[p.id];
  const key = [p, layout, s.priceBook, s.settings];
  const hit = cache.get(p.id);
  if (hit && hit.key.every((k, i) => k === key[i])) return hit.value;
  const costs = computeCosts(p, layout, s.priceBook);
  const value = { property: p, layout, costs, evaluation: evaluate(p, layout, costs, s.settings) };
  cache.set(p.id, { key, value });
  return value;
}
export function useAssessed(): Assessed[] {
  const properties = useApp((s) => s.properties);
  const layouts = useApp((s) => s.layouts);
  const priceBook = useApp((s) => s.priceBook);
  const settings = useApp((s) => s.settings);
  return useMemo(() => properties.map((p) => assess(p, { layouts, priceBook, settings })), [properties, layouts, priceBook, settings]);
}
export const useAssessedOne = (id: string | null | undefined) => useAssessed().find((a) => a.property.id === id);
