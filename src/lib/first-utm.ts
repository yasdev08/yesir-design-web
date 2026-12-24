const KEY = "yd_first_utm_source";

export const cleanUtm = (value: string | null | undefined) => (value ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 80);

/**
 * utm_source of the first page of the visit that carried one. Kept in
 * sessionStorage so it survives navigation up to the form; browser only.
 */
export function firstUtmSource(): string {
  const current = cleanUtm(new URLSearchParams(window.location.search).get("utm_source"));
  try {
    const stored = cleanUtm(sessionStorage.getItem(KEY));
    if (stored) return stored;
    if (current) sessionStorage.setItem(KEY, current);
  } catch {
    // Storage blocked (private mode, in-app browsers): fall back to the current URL.
  }
  return current;
}
