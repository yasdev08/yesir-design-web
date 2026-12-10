import { BRAND, LOCKUP_DESIGN, LOCKUP_MARK_TRANSFORM, LOCKUP_VIEWBOX, LOCKUP_YESIR, MARK_WEDGE, MARK_Y } from "./brand-paths";

const [, , VW, VH] = LOCKUP_VIEWBOX.split(" ").map(Number);

/** Horizontal lockup (dark version) for next/og images — same master paths as <Logo />. */
export function OgLockup({ width }: { width: number }) {
  return (
    <svg width={width} height={Math.round((width * VH) / VW)} viewBox={LOCKUP_VIEWBOX}>
      <defs>
        <linearGradient id="og-silver" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND.silverTop} />
          <stop offset="1" stopColor={BRAND.silverBottom} />
        </linearGradient>
      </defs>
      <g transform={LOCKUP_MARK_TRANSFORM}>
        <path d={MARK_WEDGE} fill={BRAND.blue} />
        <path d={MARK_Y} fill="url(#og-silver)" />
      </g>
      <path d={LOCKUP_YESIR} fill={BRAND.white} />
      <path d={LOCKUP_DESIGN} fill={BRAND.blue} />
    </svg>
  );
}
