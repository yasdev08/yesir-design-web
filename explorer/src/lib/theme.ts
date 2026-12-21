"use client";
import { useSyncExternalStore } from "react";
import { THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";
const subs = new Set<() => void>();
export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {}
  subs.forEach((f) => f());
}
export const useTheme = (): Theme =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => (document.documentElement.dataset.theme as Theme) ?? "light",
    () => "light",
  );
