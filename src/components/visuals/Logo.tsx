import { cn } from "@/lib/cn";
import {
  BRAND,
  LOCKUP_DESIGN,
  LOCKUP_MARK_TRANSFORM,
  LOCKUP_VIEWBOX,
  LOCKUP_YESIR,
  MARK_VIEWBOX,
  MARK_WEDGE,
  MARK_Y,
} from "./brand-paths";

export const BRAND_BLUE = BRAND.blue;

type Pt = [number, number];

/*
 * The brand-kit mark is drawn only with straight segments, so its outline is
 * also available as polygons for the decorative pixel/blueprint visuals.
 * Master coordinates (500-unit box) scaled down to a 172-unit box.
 */
const K = 172 / 497;
const scale = (pts: Pt[]): Pt[] => pts.map(([x, y]) => [+((x - 2) * K).toFixed(2), +((y - 2) * K).toFixed(2)]);

export const MARK = {
  width: 172,
  height: 172,
  blue: scale([[2, 16], [140, 16], [233, 142], [162, 242]]),
  /* Starts at the top-left of the Y's arm, clockwise; index 1 = top-right, 3 = stem shoulder, 4 = foot. */
  white: scale([
    [374, 2], [499, 2], [299, 292], [301, 349], [189, 499], [189, 277.5], [267.5, 167.3],
    [295.8, 196], [298.1, 176.5], [299.2, 154.5], [297, 142.6], [293, 134], [287, 128],
  ]),
};

export const markPoints = (pts: Pt[], s = 1, ox = 0, oy = 0) =>
  pts.map(([x, y]) => `${(x * s + ox).toFixed(2)},${(y * s + oy).toFixed(2)}`).join(" ");

type Tone = "dark" | "light" | "mono";

/** Fill of the Y: silver gradient on black, black on white, white for one-colour uses. */
function yFill(tone: Tone, id: string) {
  return tone === "dark" ? `url(#${id})` : tone === "light" ? BRAND.black : BRAND.white;
}

function Silver({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={BRAND.silverTop} />
        <stop offset="1" stopColor={BRAND.silverBottom} />
      </linearGradient>
    </defs>
  );
}

/** The Y alone (avatars, favicons, signatures). Master artwork from the brand kit. */
export function LogoMark({ className, tone = "dark", idSuffix = "m" }: { className?: string; tone?: Tone; idSuffix?: string }) {
  const id = `ym-silver-${tone}-${idSuffix}`;
  return (
    <svg viewBox={MARK_VIEWBOX} className={cn("shrink-0", className)} aria-hidden focusable="false">
      {tone === "dark" && <Silver id={id} />}
      <path d={MARK_WEDGE} fill={tone === "mono" ? BRAND.white : BRAND.blue} />
      <path d={MARK_Y} fill={yFill(tone, id)} />
    </svg>
  );
}

/**
 * Primary horizontal lockup, placed from the brand-kit SVG master (outlined
 * letters — never retyped). `dark` for black grounds, `light` for white.
 */
/** `idSuffix` must differ when several logos share a page (SVG gradient ids are document-wide). */
export function Logo({ className, title = "YESIR DESIGN", tone = "dark", idSuffix = "a" }: { className?: string; title?: string; tone?: Tone; idSuffix?: string }) {
  const id = `yl-silver-${tone}-${idSuffix}`;
  return (
    <svg viewBox={LOCKUP_VIEWBOX} className={cn("h-9 w-auto shrink-0", className)} role="img" aria-label={title} direction="ltr">
      {tone === "dark" && <Silver id={id} />}
      <g transform={LOCKUP_MARK_TRANSFORM}>
        <path d={MARK_WEDGE} fill={tone === "mono" ? BRAND.white : BRAND.blue} />
        <path d={MARK_Y} fill={yFill(tone, id)} />
      </g>
      <path d={LOCKUP_YESIR} fill={tone === "light" ? BRAND.black : BRAND.white} />
      <path d={LOCKUP_DESIGN} fill={tone === "mono" ? BRAND.white : BRAND.blue} />
    </svg>
  );
}
