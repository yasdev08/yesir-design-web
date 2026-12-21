import type { CatalogItem } from "../core/catalog";

/** Small isometric block drawn from the piece's real proportions. */
export function ItemGlyph({ item, className }: { item: CatalogItem; className?: string }) {
  const [w, h, d] = item.size.map((v) => Math.max(v, 0.03));
  const c = Math.cos(Math.PI / 6);
  const s = 0.5;
  const P = (x: number, y: number, z: number) => [(x - z) * c, (x + z) * s - y] as const;
  const face = (...p: (readonly [number, number])[]) => p.map((v) => v.join(",")).join(" ");
  const pts = [P(0, 0, d), P(w, 0, d), P(w, 0, 0), P(0, h, 0), P(w, h, 0), P(w, h, d), P(0, h, d)];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = Math.max(x1 - x0, y1 - y0) * 0.08;
  const color = item.color ?? "#8b93a5";
  const line = { stroke: "var(--line-strong)", strokeWidth: 1, vectorEffect: "non-scaling-stroke" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox={`${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`} className={className} aria-hidden>
      <polygon points={face(P(0, 0, d), P(w, 0, d), P(w, h, d), P(0, h, d))} fill={color} {...line} />
      <polygon points={face(P(w, 0, d), P(w, 0, 0), P(w, h, 0), P(w, h, d))} style={{ fill: `color-mix(in srgb, ${color} 78%, #000)` }} {...line} />
      <polygon points={face(P(0, h, 0), P(w, h, 0), P(w, h, d), P(0, h, d))} style={{ fill: `color-mix(in srgb, ${color} 82%, #fff)` }} {...line} />
    </svg>
  );
}
