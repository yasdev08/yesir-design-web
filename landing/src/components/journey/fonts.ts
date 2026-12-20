/** Brand font stacks from next/font CSS variables (kept free of three.js imports). */
function fontVar(name: string, fallback: string) {
  if (typeof document === "undefined") return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

export const fonts = () => ({
  display: fontVar("--font-bricolage", "system-ui, sans-serif"),
  sans: fontVar("--font-inter", "system-ui, sans-serif"),
  mono: fontVar("--font-plex-mono", "ui-monospace, monospace"),
});
