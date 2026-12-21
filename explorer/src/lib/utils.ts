import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "id") {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const round = (v: number, step = 0.01) => Math.round(Math.round(v / step) * step * 1e4) / 1e4;

/** "35 000 DA" with narrow no-break spaces, whatever the browser locale. */
export function formatDA(v: number) {
  return `${formatNumber(v)}\u00a0DA`;
}
export function formatNumber(v: number) {
  const s = Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f");
  return v < 0 && s !== "0" ? `−${s}` : s;
}
/** Compact axis labels: 850k, 1.2M. */
export function formatCompact(v: number) {
  if (Math.abs(v) >= 1e6) return `${(v / 1e6).toFixed(v % 1e6 === 0 ? 0 : 1)}M`;
  if (Math.abs(v) >= 1e3) return `${Math.round(v / 1e3)}k`;
  return String(Math.round(v));
}
export const formatM = (v: number) => `${v.toFixed(2)} m`;
export const formatArea = (v: number) => `${Number.isInteger(v) ? v : v.toFixed(1)} m²`;
