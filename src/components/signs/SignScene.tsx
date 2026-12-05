import type { SignSize } from "@/content/signs";

/**
 * Scale drawing of a wall, 1 SVG unit = 1 cm. Reference objects (a 1.75 m person,
 * a 2.10 m door, a 75 cm desk or a 105 cm counter) make the sign size readable.
 * The sign is a demo logo cut to its outline with a halo of LED light behind it.
 */

export type Scene = "deco" | "shop";

const W = 360; // wall width shown, cm
const FLOOR = 262; // y of the floor line (wall is 262 cm tall above it)
const H = 280; // viewBox height
const SIGN_CX = 140; // sign centre x
const SIGN_CY: Record<Scene, number> = { deco: 175, shop: 195 }; // sign centre height above floor

export const SIZE_COLORS = { "70x35": "#6b8bff", "100x50": "#ff4fa3", "120x80": "#ffb547" } as const;

export interface SceneLabels {
  rtl?: boolean;
  person: string;
  door: string;
  desk: string;
  counter: string;
  demo: string;
}

function Person({ x, label }: { x: number; label: string }) {
  // 175 cm tall, feet on the floor.
  const top = FLOOR - 175;
  return (
    <g fill="#2c2c36" stroke="none">
      <circle cx={x} cy={top + 11} r={11} />
      <path d={`M${x - 20} ${top + 30} q20 -8 40 0 l5 62 h-9 l-3 -44 l-3 0 v127 h-11 l-1 -78 h-2 l-1 78 h-11 v-127 l-3 0 l-3 44 h-9 z`} />
      <line x1={x + 28} y1={top} x2={x + 28} y2={FLOOR} stroke="#4a4a57" strokeWidth={1} strokeDasharray="3 3" />
      <text x={x} y={top - 7} fontSize={11} fill="#8b8b98" textAnchor="middle">
        {label}
      </text>
    </g>
  );
}

function Desk({ label }: { label: string }) {
  const x = 80;
  const w = 120;
  const h = 75;
  return (
    <g fill="#2c2c36">
      <rect x={x} y={FLOOR - h} width={w} height={4} rx={1} />
      <rect x={x + 4} y={FLOOR - h + 4} width={4} height={h - 4} />
      <rect x={x + w - 8} y={FLOOR - h + 4} width={4} height={h - 4} />
      {/* monitor */}
      <rect x={x + 38} y={FLOOR - h - 36} width={44} height={28} rx={2} />
      <rect x={x + 58} y={FLOOR - h - 8} width={4} height={8} />
      <text x={x + w / 2} y={FLOOR - h / 2 + 4} fontSize={11} fill="#8b8b98" textAnchor="middle">
        {label}
      </text>
    </g>
  );
}

function Counter({ label }: { label: string }) {
  const x = 36;
  const w = 152;
  const h = 105;
  return (
    <g>
      <rect x={x} y={FLOOR - h} width={w} height={h} rx={2} fill="#2c2c36" />
      <rect x={x - 4} y={FLOOR - h} width={w + 8} height={5} rx={1} fill="#3a3a46" />
      <text x={x + w / 2} y={FLOOR - h / 2 + 4} fontSize={11} fill="#8b8b98" textAnchor="middle">
        {label}
      </text>
    </g>
  );
}

function Door({ label }: { label: string }) {
  const x = 266;
  return (
    <g>
      <rect x={x} y={FLOOR - 210} width={90} height={210} fill="#1f1f27" stroke="#3a3a46" strokeWidth={2} />
      <circle cx={x + 78} cy={FLOOR - 100} r={3} fill="#4a4a57" />
      <text x={x + 45} y={FLOOR - 196} fontSize={11} fill="#8b8b98" textAnchor="middle">
        {label}
      </text>
    </g>
  );
}

/** Two-block outline, like a cut-out logo: wide text block + taller emblem. */
function signBlocks(w: number, h: number) {
  const r = Math.min(w, h) * 0.1;
  const leftW = w * 0.62;
  const leftH = h * 0.78;
  return {
    r,
    left: { x: 0, y: (h - leftH) / 2, w: leftW, h: leftH },
    right: { x: leftW - w * 0.04, y: 0, w: w - leftW + w * 0.04, h },
  };
}

function Sign({ size, cx, cy, demo, id }: { size: SignSize; cx: number; cy: number; demo: string; id: string }) {
  const { width: w, height: h } = size;
  const x = cx - w / 2;
  const y = FLOOR - cy - h / 2;
  const b = signBlocks(w, h);
  const inset = Math.max(1.6, Math.min(w, h) * 0.05);
  const blocks = (pad: number, fill: string, filter?: string) => (
    <g fill={fill} filter={filter}>
      <rect x={b.left.x + pad} y={b.left.y + pad} width={b.left.w - pad * 2} height={b.left.h - pad * 2} rx={Math.max(0, b.r - pad)} />
      <rect x={b.right.x + pad} y={b.right.y + pad} width={b.right.w - pad * 2} height={b.right.h - pad * 2} rx={Math.max(0, b.r - pad)} />
    </g>
  );
  // "VOTRE LOGO" is about 6.8 em wide in a heavy sans: fit it in the panel.
  const fontSize = Math.min(b.left.h * 0.28, ((b.left.w - inset * 2) * 0.82) / 6.8);
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* LED halo on the wall */}
      <g opacity={0.9}>{blocks(-2, `url(#${id}-halo)`, `url(#${id}-blur)`)}</g>
      {/* dark edge */}
      {blocks(0, "#0b0b0d")}
      {/* printed face: text panel + emblem */}
      <rect x={b.left.x + inset} y={b.left.y + inset} width={b.left.w - inset * 2} height={b.left.h - inset * 2} rx={Math.max(0, b.r - inset)} fill="#f4f4f6" />
      <rect x={b.right.x + inset} y={b.right.y + inset} width={b.right.w - inset * 2} height={b.right.h - inset * 2} rx={Math.max(0, b.r - inset)} fill={`url(#${id}-face)`} />
      <circle cx={b.right.x + b.right.w / 2} cy={b.right.y + b.right.h * 0.46} r={Math.min(b.right.w, b.right.h) * 0.2} fill="#ffd36b" />
      <rect x={b.right.x + inset} y={b.right.y + b.right.h * 0.62} width={b.right.w - inset * 2} height={b.right.h * 0.38 - inset} fill="#2a1a5e" opacity={0.65} />
      <text
        x={b.left.x + b.left.w / 2}
        y={b.left.y + b.left.h / 2}
        fontSize={fontSize}
        fontWeight={800}
        fill="#0b0b0d"
        textAnchor="middle"
        dominantBaseline="central"
        letterSpacing={fontSize * 0.04}
        style={{ fontFamily: "system-ui, sans-serif" }}
      >
        {demo}
      </text>
    </g>
  );
}

function Dimensions({ size, cx, cy, color = "#e4e4ea" }: { size: SignSize; cx: number; cy: number; color?: string }) {
  const { width: w, height: h } = size;
  const x = cx - w / 2;
  const y = FLOOR - cy - h / 2;
  const off = 12;
  return (
    <g stroke={color} strokeWidth={1} fill={color} fontSize={13} fontWeight={600}>
      {/* width */}
      <line x1={x} y1={y - off} x2={x + w} y2={y - off} markerStart="url(#arrow)" markerEnd="url(#arrow)" />
      <line x1={x} y1={y - off - 5} x2={x} y2={y - 3} strokeOpacity={0.5} />
      <line x1={x + w} y1={y - off - 5} x2={x + w} y2={y - 3} strokeOpacity={0.5} />
      <text x={cx} y={y - off - 6} textAnchor="middle" stroke="none">
        {w} cm
      </text>
      {/* height */}
      <line x1={x - off} y1={y} x2={x - off} y2={y + h} markerStart="url(#arrow)" markerEnd="url(#arrow)" />
      <line x1={x - off - 5} y1={y} x2={x - 3} y2={y} strokeOpacity={0.5} />
      <line x1={x - off - 5} y1={y + h} x2={x - 3} y2={y + h} strokeOpacity={0.5} />
      <text x={x - off - 6} y={y + h / 2} textAnchor="end" dominantBaseline="middle" stroke="none">
        {h} cm
      </text>
    </g>
  );
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-halo`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#ffb547" />
        <stop offset="0.55" stopColor="#ff4fa3" />
        <stop offset="1" stopColor="#ff2d87" />
      </linearGradient>
      <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3b4bff" />
        <stop offset="0.55" stopColor="#d43bd8" />
        <stop offset="1" stopColor="#ff7a59" />
      </linearGradient>
      <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation={7} />
      </filter>
      <radialGradient id={`${id}-wall`} cx="0.39" cy="0.35" r="0.7">
        <stop offset="0" stopColor="#24222c" />
        <stop offset="1" stopColor="#141418" />
      </radialGradient>
      <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M0 1 L9 5 L0 9 z" fill="#e4e4ea" />
      </marker>
    </defs>
  );
}

export function SignScene({
  sizes,
  selected,
  scene,
  compare,
  labels,
  title,
}: {
  sizes: SignSize[];
  selected: SignSize;
  scene: Scene;
  compare: boolean;
  labels: SceneLabels;
  title: string;
}) {
  const id = "sign";
  const cy = SIGN_CY[scene];
  const ordered = [...sizes].sort((a, b) => b.width * b.height - a.width * a.height);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} className="block h-auto w-full" style={{ direction: "ltr" }}>
      <title>{title}</title>
      <Defs id={id} />
      <rect x={0} y={0} width={W} height={FLOOR} fill={`url(#${id}-wall)`} />
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR} fill="#0e0e12" />
      <line x1={0} y1={FLOOR} x2={W} y2={FLOOR} stroke="#3a3a46" strokeWidth={1.5} />

      <g direction={labels.rtl ? "rtl" : "ltr"}>
        {scene === "deco" ? <Desk label={labels.desk} /> : <Counter label={labels.counter} />}
        {scene === "shop" ? <Door label={labels.door} /> : null}
        <Person x={scene === "deco" ? 268 : 226} label={labels.person} />
      </g>

      {compare ? (
        <g>
          <Sign size={selected} cx={SIGN_CX} cy={cy} demo={labels.demo} id={id} />
          {ordered.map((s) => {
            const x = SIGN_CX - s.width / 2;
            const y = FLOOR - cy - s.height / 2;
            const c = SIZE_COLORS[s.id];
            return (
              <g key={s.id}>
                <rect x={x} y={y} width={s.width} height={s.height} fill="none" stroke={c} strokeWidth={s.id === selected.id ? 2.5 : 1.5} strokeDasharray={s.id === selected.id ? undefined : "5 3"} />
              </g>
            );
          })}
        </g>
      ) : (
        <g>
          <Sign size={selected} cx={SIGN_CX} cy={cy} demo={labels.demo} id={id} />
          <Dimensions size={selected} cx={SIGN_CX} cy={cy} />
        </g>
      )}
    </svg>
  );
}
