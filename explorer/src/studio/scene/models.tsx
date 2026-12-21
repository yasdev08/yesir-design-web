"use client";
import { memo, type ReactElement } from "react";
import { CATALOG } from "../core/catalog";
import type { PlacedObject } from "../core/types";
import { Ball, Box, Cyl, DARK, DARK_METAL, G, GLASS, Letters, mat, METAL } from "./primitives";

/**
 * Parametric furniture. Each model draws itself from its real width, height and depth, so resizing
 * a desk lengthens the top without fattening the legs. Origin: centre of the base. Front: +z.
 */
interface D {
  w: number;
  h: number;
  d: number;
  c: string;
  text: string;
  /** Lamps on? */
  lit: boolean;
}
const PI = Math.PI;
const screenOn = mat("#24407f", { rough: 0.3, glow: 0.5 });
const screenUi = mat("#dfe6f5", { rough: 0.3, glow: 0.55 });
const screenBlue = mat("#2a4dff", { rough: 0.3, glow: 0.9 });
const paper = mat("#fbfbfa", { rough: 0.95 });
const soil = mat("#3a2c22", { rough: 1 });
const lampOff = mat("#e9e9e4", { rough: 0.6 });
const lampOn = mat("#fff4df", { rough: 0.5, glow: 1.6 });

const Desk = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h - 0.0125, 0]} s={[w, 0.025, d]} m={mat(c, { rough: 0.55 })} />
    {[-1, 1].map((k) => (
      <G key={k} p={[k * (w / 2 - 0.05), 0, 0]}>
        <Box p={[0, (h - 0.025) / 2, -d / 2 + 0.05]} s={[0.04, h - 0.025, 0.04]} m={DARK_METAL} />
        <Box p={[0, (h - 0.025) / 2, d / 2 - 0.05]} s={[0.04, h - 0.025, 0.04]} m={DARK_METAL} />
        <Box p={[0, h - 0.045, 0]} s={[0.04, 0.04, d - 0.1]} m={DARK_METAL} />
        <Box p={[0, 0.02, 0]} s={[0.04, 0.04, d - 0.1]} m={DARK_METAL} />
      </G>
    ))}
    <Box p={[0, h - 0.2, -d / 2 + 0.05]} s={[w - 0.14, 0.26, 0.015]} m={DARK_METAL} />
  </>
);

const Reception = ({ w, h, d, c, lit }: D) => (
  <>
    <Box p={[0, h / 2, d / 2 - 0.03]} s={[w, h - 0.04, 0.05]} m={mat(c, { rough: 0.5 })} />
    {[-1, 1].map((k) => <Box key={k} p={[k * (w / 2 - 0.02), h / 2, 0]} s={[0.04, h - 0.04, d - 0.02]} m={mat(c, { rough: 0.5 })} />)}
    <Box p={[0, h - 0.015, d / 2 - 0.14]} s={[w + 0.02, 0.03, 0.3]} m={mat("#f4f5f7", { rough: 0.4 })} />
    <Box p={[0, 0.74, -0.08]} s={[w - 0.08, 0.025, d - 0.2]} m={mat("#f4f5f7", { rough: 0.5 })} />
    <Box p={[0, 0.1, d / 2 + 0.002]} s={[w - 0.06, 0.018, 0.01]} m={lit ? mat("#2a4dff", { glow: 2.2 }) : mat("#2a4dff")} cast={false} />
    <Letters text="YESIR" w={w * 0.36} h={0.13} depth={0.012} face={mat("#ffffff", { rough: 0.4 })} side={METAL} p={[0, h * 0.62, d / 2 - 0.004]} />
  </>
);

const TaskChair = ({ w, h, d, c }: D) => {
  const seat = h * 0.46;
  const f = mat(c, { rough: 0.85 });
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <G key={i} r={[0, (i * 2 * PI) / 5, 0]}>
          <Box p={[0, 0.07, w * 0.2]} s={[0.04, 0.03, w * 0.4]} m={DARK} />
          <Ball p={[0, 0.03, w * 0.4]} s={[0.03, 0.03, 0.03]} m={DARK} />
        </G>
      ))}
      <Cyl p={[0, seat / 2, 0]} s={[0.025, seat - 0.08, 0.025]} m={METAL} />
      <Box p={[0, seat, 0.01]} s={[w * 0.78, 0.08, d * 0.76]} m={f} round={0.035} />
      <Box p={[0, seat + (h - seat) * 0.58, -d * 0.36]} s={[w * 0.72, (h - seat) * 0.78, 0.06]} m={f} round={0.028} r={[-0.1, 0, 0]} />
      <Box p={[0, seat + 0.08, -d * 0.36]} s={[0.05, 0.22, 0.03]} m={DARK} />
      {[-1, 1].map((k) => (
        <G key={k}>
          <Box p={[k * w * 0.43, seat + 0.1, 0]} s={[0.03, 0.18, 0.04]} m={DARK} />
          <Box p={[k * w * 0.43, seat + 0.2, 0.02]} s={[0.05, 0.025, d * 0.4]} m={DARK} round={0.01} />
        </G>
      ))}
    </>
  );
};
const VisitorChair = ({ w, h, d, c }: D) => {
  const seat = h * 0.55;
  const f = mat(c, { rough: 0.8 });
  return (
    <>
      {[-1, 1].flatMap((i) => [-1, 1].map((j) => <Box key={`${i}${j}`} p={[i * (w / 2 - 0.05), seat / 2, j * (d / 2 - 0.06)]} s={[0.022, seat, 0.022]} m={DARK_METAL} />))}
      <Box p={[0, seat, 0.01]} s={[w * 0.94, 0.045, d * 0.86]} m={f} round={0.02} />
      <Box p={[0, seat + (h - seat) * 0.55, -d / 2 + 0.05]} s={[w * 0.9, (h - seat) * 0.85, 0.035]} m={f} round={0.016} r={[-0.12, 0, 0]} />
    </>
  );
};
const Sofa = ({ w, h, d, c }: D) => {
  const f = mat(c, { rough: 0.95 });
  const arm = Math.min(0.16, w * 0.14);
  const seats = Math.max(1, Math.round((w - 2 * arm) / 0.62));
  const sw = (w - 2 * arm) / seats;
  return (
    <>
      <Box p={[0, h * 0.24, 0]} s={[w - 0.02, h * 0.28, d - 0.02]} m={f} round={0.03} />
      <Box p={[0, h * 0.55, -d / 2 + 0.1]} s={[w - 0.02, h * 0.88, 0.2]} m={f} round={0.06} />
      {[-1, 1].map((k) => <Box key={k} p={[k * (w / 2 - arm / 2), h * 0.42, 0.01]} s={[arm, h * 0.62, d - 0.04]} m={f} round={0.05} />)}
      {Array.from({ length: seats }, (_, i) => (
        <G key={i} p={[-w / 2 + arm + sw * (i + 0.5), 0, 0]}>
          <Box p={[0, h * 0.47, 0.08]} s={[sw - 0.012, 0.16, d - 0.24]} m={f} round={0.05} />
          <Box p={[0, h * 0.74, -d / 2 + 0.25]} s={[sw - 0.03, h * 0.44, 0.14]} m={f} round={0.06} r={[-0.16, 0, 0]} />
        </G>
      ))}
      {[-1, 1].flatMap((i) => [-1, 1].map((j) => <Box key={`${i}${j}`} p={[i * (w / 2 - 0.08), 0.04, j * (d / 2 - 0.08)]} s={[0.035, 0.08, 0.035]} m={DARK} />))}
    </>
  );
};
const Stool = ({ w, h, d, c }: D) => (
  <>
    <Cyl p={[0, h - 0.025, 0]} s={[w / 2, 0.05, d / 2]} m={mat(c, { rough: 0.7 })} />
    {[0, 1, 2, 3].map((i) => <G key={i} r={[0, (i * PI) / 2 + PI / 4, 0]}><Box p={[0, h / 2 - 0.02, w * 0.4]} s={[0.02, h - 0.05, 0.02]} m={DARK_METAL} r={[-0.06, 0, 0]} /></G>)}
    <Cyl p={[0, h * 0.35, 0]} s={[w * 0.41, 0.015, d * 0.41]} m={DARK_METAL} />
  </>
);
const Table = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h - 0.015, 0]} s={[w, 0.03, d]} m={mat(c, { rough: 0.5 })} round={0.012} />
    {[-1, 1].flatMap((i) => [-1, 1].map((j) => <Box key={`${i}${j}`} p={[i * (w / 2 - 0.07), h / 2 - 0.015, j * (d / 2 - 0.07)]} s={[0.04, h - 0.03, 0.04]} m={DARK_METAL} />))}
  </>
);
const RoundTable = ({ w, h, d, c }: D) => (
  <>
    <Cyl p={[0, h - 0.0125, 0]} s={[w / 2, 0.025, d / 2]} m={mat(c, { rough: 0.45 })} />
    <Cyl p={[0, h / 2, 0]} s={[0.035, h - 0.03, 0.035]} m={DARK_METAL} />
    <Cyl p={[0, 0.012, 0]} s={[w * 0.28, 0.024, d * 0.28]} m={DARK_METAL} />
  </>
);
const Cabinet = ({ w, h, d, c }: D) => {
  const n = Math.max(1, Math.round(w / 0.45));
  const m = mat(c, { rough: 0.55 });
  return (
    <>
      <Box p={[0, h / 2 + 0.03, -0.01]} s={[w, h - 0.06, d - 0.02]} m={m} />
      <Box p={[0, 0.03, -0.02]} s={[w - 0.04, 0.06, d - 0.06]} m={DARK} />
      {Array.from({ length: n }, (_, i) => (
        <G key={i} p={[-w / 2 + (w / n) * (i + 0.5), 0, d / 2 - 0.008]}>
          <Box p={[0, h / 2 + 0.03, 0]} s={[w / n - 0.008, h - 0.075, 0.016]} m={m} />
          <Box p={[(i % 2 ? -1 : 1) * (w / n / 2 - 0.05), h * 0.52, 0.016]} s={[0.012, 0.16, 0.014]} m={DARK} />
        </G>
      ))}
    </>
  );
};
const BOOKS = ["#0f2147", "#2a4dff", "#f4f5f7", "#17181c", "#8b93a5", "#c79f6e"].map((c) => mat(c, { rough: 0.85 }));
const Shelf = ({ w, h, d, c }: D) => {
  const n = Math.max(2, Math.round(h / 0.38));
  const m = mat(c, { rough: 0.6 });
  const gap = (h - 0.05) / n;
  return (
    <>
      {[-1, 1].flatMap((i) => [-1, 1].map((j) => <Box key={`${i}${j}`} p={[i * (w / 2 - 0.012), h / 2, j * (d / 2 - 0.012)]} s={[0.024, h, 0.024]} m={DARK_METAL} />))}
      {Array.from({ length: n + 1 }, (_, i) => <Box key={i} p={[0, 0.04 + i * gap - 0.01, 0]} s={[w - 0.02, 0.022, d - 0.01]} m={m} />)}
      {Array.from({ length: n }, (_, i) => {
        const y = 0.045 + i * gap;
        return i % 3 === 2 ? (
          <Box key={`b${i}`} p={[-w * 0.18, y + gap * 0.3, 0]} s={[w * 0.42, gap * 0.58, d * 0.7]} m={BOOKS[(i + 1) % 6]} />
        ) : (
          <G key={`b${i}`}>
            {Array.from({ length: 6 }, (_, k) => {
              const bh = gap * (0.55 + ((k * 7 + i * 5) % 5) * 0.06);
              return <Box key={k} p={[(i % 2 ? 0.02 : -w * 0.42) + k * 0.052, y + bh / 2, -0.02]} s={[0.044, bh, d * 0.62]} m={BOOKS[(k * 5 + i * 3) % 6]} cast={false} />;
            })}
          </G>
        );
      })}
    </>
  );
};
const Drawers = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2 + 0.02, -0.01]} s={[w, h - 0.04, d - 0.02]} m={mat(c, { rough: 0.5 })} />
    {[0, 1, 2].map((i) => <Box key={i} p={[0, 0.05 + ((h - 0.06) / 3) * (i + 0.5), d / 2 - 0.006]} s={[w - 0.02, (h - 0.06) / 3 - 0.012, 0.014]} m={mat("#2a2c33", { rough: 0.5 })} />)}
    <Box p={[0, 0.02, 0]} s={[w - 0.06, 0.04, d - 0.06]} m={DARK} />
  </>
);
const RollRack = ({ w, h, d, c }: D) => {
  const cols = Math.max(3, Math.floor(w / 0.16));
  return (
    <>
      {[-1, 1].flatMap((i) => [-1, 1].map((j) => <Box key={`${i}${j}`} p={[i * (w / 2 - 0.02), h / 2, j * (d / 2 - 0.02)]} s={[0.035, h, 0.035]} m={mat(c, { metal: 0.4, rough: 0.5 })} />))}
      {[0.12, 0.45, 0.78].flatMap((f, r) => [
        <Box key={`s${r}`} p={[0, h * f - 0.075, 0]} s={[w - 0.05, 0.02, d - 0.04]} m={DARK_METAL} />,
        ...Array.from({ length: cols }, (_, i) => (
          <Cyl key={`${r}-${i}`} p={[-w / 2 + 0.09 + (i * (w - 0.18)) / (cols - 1), h * f, 0.01]} s={[0.055, d - 0.04, 0.055]} r={[PI / 2, 0, 0]} m={BOOKS[(i * 5 + r * 2) % 6]} />
        )),
      ])}
      <Box p={[0, h - 0.02, 0]} s={[w, 0.03, d]} m={DARK_METAL} />
    </>
  );
};
const Slab = ({ w, h, d, c }: D) => <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { rough: 0.6 })} />;

const Monitor = ({ w, h, d, c }: D) => {
  const sh = h * 0.72;
  const y = h - sh / 2;
  return (
    <>
      <Box p={[0, 0.008, -0.01]} s={[w * 0.38, 0.014, d]} m={DARK_METAL} round={0.006} />
      <Box p={[0, h * 0.28, -0.035]} s={[0.045, h * 0.5, 0.02]} m={DARK_METAL} />
      <Box p={[0, y, 0]} s={[w, sh, 0.028]} m={mat(c, { rough: 0.45 })} round={0.008} />
      <Box p={[0, y, 0.0145]} s={[w - 0.02, sh - 0.02, 0.002]} m={screenOn} cast={false} />
      <Box p={[-w * 0.08, y + 0.005, 0.0162]} s={[w * 0.56, sh * 0.62, 0.001]} m={screenUi} cast={false} />
      <Box p={[w * 0.36, y, 0.0162]} s={[w * 0.16, sh * 0.78, 0.001]} m={mat("#16264f", { glow: 0.4 })} cast={false} />
      <Box p={[-w * 0.16, y + sh * 0.02, 0.0172]} s={[w * 0.2, sh * 0.34, 0.001]} m={screenBlue} cast={false} />
    </>
  );
};
const Pc = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { rough: 0.35, metal: 0.3 })} round={0.012} />
    <Box p={[0, h * 0.86, d / 2 + 0.001]} s={[w * 0.5, 0.006, 0.004]} m={screenBlue} cast={false} />
  </>
);
const Laptop = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, 0.009, 0]} s={[w, 0.016, d]} m={mat(c, { metal: 0.6, rough: 0.35 })} round={0.006} />
    <Box p={[0, 0.0175, 0.02]} s={[w * 0.86, 0.002, d * 0.46]} m={DARK} cast={false} />
    <G p={[0, 0.016, -d / 2 + 0.01]} r={[-0.3, 0, 0]}>
      <Box p={[0, h / 2, 0]} s={[w, h, 0.01]} m={mat(c, { metal: 0.6, rough: 0.35 })} round={0.004} />
      <Box p={[0, h / 2, 0.006]} s={[w - 0.02, h - 0.025, 0.002]} m={screenOn} cast={false} />
      <Box p={[-w * 0.1, h / 2, 0.0075]} s={[w * 0.5, h * 0.5, 0.001]} m={screenUi} cast={false} />
    </G>
  </>
);
const Tablet = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c)} round={0.006} />
    <Box p={[0, h + 0.001, 0]} s={[w * 0.72, 0.002, d * 0.74]} m={mat("#2b2d34", { rough: 0.9 })} cast={false} />
    <Box p={[w * 0.2, h + 0.008, 0.02]} s={[0.012, 0.01, 0.15]} m={mat("#f4f5f7")} r={[0, 0.7, 0]} />
  </>
);
const Printer = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h * 0.42, 0]} s={[w, h * 0.8, d]} m={mat(c)} round={0.02} />
    <Box p={[0, h * 0.9, -0.02]} s={[w * 0.96, h * 0.18, d * 0.86]} m={mat("#33363e")} round={0.015} />
    <Box p={[0, h * 0.55, d / 2 + 0.02]} s={[w * 0.6, 0.012, 0.12]} m={DARK} />
    <Box p={[0, h * 0.57, d / 2 + 0.01]} s={[w * 0.5, 0.006, 0.12]} m={paper} />
    <Box p={[w * 0.32, h * 0.84, d / 2 - 0.04]} s={[0.1, 0.05, 0.02]} m={screenOn} cast={false} />
  </>
);
const Plotter = ({ w, h, d, c }: D) => (
  <>
    {[-1, 1].map((k) => (
      <G key={k} p={[k * (w / 2 - 0.12), 0, 0]}>
        <Box p={[0, (h - 0.2) / 2, 0]} s={[0.05, h - 0.2, 0.07]} m={DARK_METAL} />
        <Box p={[0, 0.03, 0]} s={[0.05, 0.05, d]} m={DARK_METAL} />
      </G>
    ))}
    <Box p={[0, h - 0.14, 0]} s={[w, 0.17, d * 0.42]} m={mat(c)} round={0.03} />
    <Box p={[0, h - 0.03, 0]} s={[w - 0.16, 0.05, d * 0.3]} m={mat("#f4f5f7")} round={0.02} />
    <Cyl p={[0, h * 0.5, -d * 0.2]} s={[0.05, w - 0.32, 0.05]} r={[0, 0, PI / 2]} m={mat("#2a4dff", { rough: 0.35 })} />
    <Box p={[0, h * 0.58, d * 0.22]} s={[w - 0.4, h * 0.5, 0.003]} m={mat("#2a4dff", { rough: 0.35 })} />
  </>
);
const Tv = ({ w, h, d, c, text }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { rough: 0.3 })} round={0.01} />
    <Box p={[0, h / 2, d / 2 + 0.001]} s={[w - 0.025, h - 0.025, 0.002]} m={mat("#0d1d45", { glow: 0.6 })} cast={false} />
    <Letters text={text || "YESIR DESIGN"} w={w * 0.6} h={h * 0.16} depth={0.002} face={screenUi} side={screenUi} p={[0, h * 0.55, d / 2 + 0.003]} />
    <Box p={[0, h * 0.36, d / 2 + 0.003]} s={[w * 0.16, 0.012, 0.002]} m={screenBlue} cast={false} />
  </>
);

const LedPanel = ({ w, h, d, lit }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat("#f4f5f7")} cast={false} />
    <Box p={[0, -0.001, 0]} s={[w - 0.04, 0.004, d - 0.04]} m={lit ? lampOn : lampOff} cast={false} />
  </>
);
const LedLinear = ({ w, h, d, c, lit }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c)} cast={false} />
    <Box p={[0, -0.001, 0]} s={[w - 0.02, 0.004, d - 0.02]} m={lit ? lampOn : lampOff} cast={false} />
    {[-1, 1].map((k) => <Box key={k} p={[k * w * 0.38, h + 0.175, 0]} s={[0.004, 0.35, 0.004]} m={DARK} cast={false} />)}
  </>
);
const Pendant = ({ w, h, d, c, lit }: D) => (
  <>
    <Cyl cone p={[0, h / 2, 0]} s={[w / 2, h, d / 2]} m={mat(c, { rough: 0.45 })} />
    <Ball p={[0, 0.03, 0]} s={[w * 0.2, w * 0.2, w * 0.2]} m={lit ? lampOn : lampOff} />
    <Box p={[0, h + 0.35, 0]} s={[0.006, 0.7, 0.006]} m={DARK} cast={false} />
  </>
);
const FloorLamp = ({ w, h, d, c, lit }: D) => (
  <>
    <Cyl p={[0, 0.012, 0]} s={[w * 0.4, 0.024, d * 0.4]} m={mat(c)} />
    <Cyl p={[0, h / 2, 0]} s={[0.012, h - 0.1, 0.012]} m={mat(c)} />
    <Cyl cone p={[0, h - 0.13, 0]} s={[w / 2, 0.26, d / 2]} m={lit ? mat("#fff0d2", { glow: 0.9 }) : paper} />
  </>
);
const DeskLamp = ({ w, h, d, c, lit }: D) => (
  <>
    <Cyl p={[0, 0.01, -d * 0.3]} s={[w * 0.45, 0.02, w * 0.45]} m={mat(c)} />
    <Box p={[0, h * 0.46, -d * 0.32]} s={[0.014, h * 0.92, 0.014]} m={mat(c)} />
    <Box p={[0, h - 0.02, 0.02]} s={[0.03, 0.018, d * 0.8]} m={mat(c)} />
    <Box p={[0, h - 0.031, d * 0.12]} s={[0.022, 0.004, d * 0.45]} m={lit ? lampOn : lampOff} cast={false} />
  </>
);
const Strip = ({ w, h, d, c, lit }: D) => <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { glow: lit ? 3 : 0.4 })} cast={false} />;

const SignLetters = ({ w, h, d, c, text, lit }: D) => (
  <Letters text={text} w={w} h={h} depth={d * 0.8} face={mat(c, { glow: lit ? 1.1 : 0.05, rough: 0.4 })} side={mat("#2a4dff", { glow: lit ? 0.7 : 0.05 })} p={[0, h / 2, -d / 2]} />
);
const Marquee = ({ w, h, d, c, text, lit }: D) => (
  <Letters text={text || "Y"} w={w} h={h} depth={d} face={mat(c, { glow: lit ? 0.8 : 0.05, rough: 0.35 })} side={mat("#e8eaf0", { rough: 0.4 })} p={[0, h / 2, -d / 2]} />
);
const Lightbox = ({ w, h, d, c, text, lit }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={DARK_METAL} round={0.01} />
    <Box p={[0, h / 2, d / 2]} s={[w - 0.03, h - 0.03, 0.006]} m={mat(c, { glow: lit ? 0.75 : 0.05, rough: 0.5 })} cast={false} />
    <Letters text={text || "OPEN"} w={w * 0.74} h={h * 0.4} depth={0.006} face={mat("#ffffff", { glow: lit ? 1 : 0.05 })} side={paper} p={[0, h / 2, d / 2 + 0.003]} />
  </>
);
const SampleBoard = ({ w, h, d, c }: D) => {
  const [nx, ny] = [Math.max(2, Math.round(w / 0.26)), Math.max(2, Math.round(h / 0.26))];
  const looks = [mat("#c9ccd3", { metal: 0.85, rough: 0.25 }), mat("#2a4dff", { rough: 0.15 }), mat("#c79f6e"), mat("#f4f5f7", { rough: 0.1 }), mat("#c9a24b", { metal: 0.8, rough: 0.3 }), mat("#0f2147", { rough: 0.3 }), mat("#8b93a5", { rough: 0.8 })];
  return (
    <>
      <Box p={[0, h / 2, -d * 0.2]} s={[w, h, d * 0.6]} m={mat(c)} />
      {Array.from({ length: nx * ny }, (_, i) => {
        const [x, y] = [i % nx, Math.floor(i / nx)];
        return <Box key={i} p={[-w / 2 + (w / nx) * (x + 0.5), (h / ny) * (y + 0.5), d * 0.28]} s={[(w / nx) * 0.74, (h / ny) * 0.74, d * 0.4]} m={looks[(i * 3 + y) % looks.length]} />;
      })}
    </>
  );
};
const Backdrop = ({ w, h, d, c }: D) => {
  const m = mat(c, { rough: 0.98 });
  const steps = 7;
  const r = Math.min(0.45, d * 0.5);
  return (
    <>
      {[-1, 1].map((k) => <Cyl key={k} p={[k * (w / 2 - 0.03), h / 2, -d / 2 + 0.05]} s={[0.014, h, 0.014]} m={DARK} />)}
      <Cyl p={[0, h - 0.03, -d / 2 + 0.05]} s={[0.035, w - 0.1, 0.035]} r={[0, 0, PI / 2]} m={m} />
      <Box p={[0, (h + r) / 2 - 0.02, -d / 2 + 0.06]} s={[w - 0.14, h - r, 0.004]} m={m} />
      {Array.from({ length: steps }, (_, i) => {
        const a = ((i + 0.5) / steps) * (PI / 2);
        return <Box key={i} p={[0, r - Math.sin(a) * r + 0.004, -d / 2 + 0.06 + r - Math.cos(a) * r]} s={[w - 0.14, (r * PI) / 2 / steps + 0.01, 0.004]} r={[-a, 0, 0]} m={m} cast={false} />;
      })}
      <Box p={[0, 0.004, -d / 2 + 0.06 + r + (d - r - 0.06) / 2]} s={[w - 0.14, 0.004, d - r - 0.06]} m={m} cast={false} />
    </>
  );
};
const ProductTable = (x: D) => (
  <>
    <Table {...x} />
    <Box p={[-x.w * 0.12, x.h + 0.09, 0]} s={[0.13, 0.18, 0.09]} m={mat("#0f2147")} round={0.008} />
    <Cyl p={[x.w * 0.14, x.h + 0.05, 0.05]} s={[0.04, 0.1, 0.04]} m={screenBlue} />
  </>
);
const Softbox = ({ w, h, d, c, lit }: D) => (
  <>
    {[0, 1, 2].map((i) => <G key={i} r={[0, (i * 2 * PI) / 3, 0]}><Cyl p={[0, 0.2, w * 0.2]} s={[0.01, 0.5, 0.01]} r={[-0.75, 0, 0]} m={DARK} /></G>)}
    <Cyl p={[0, h * 0.42, 0]} s={[0.013, h * 0.84, 0.013]} m={DARK} />
    <G p={[0, h - w * 0.42, 0.02]} r={[0.28, 0, 0]}>
      <Box p={[0, 0, 0]} s={[w * 0.92, w * 0.7, Math.min(0.2, d * 0.35)]} m={mat(c)} round={0.03} />
      <Box p={[0, 0, Math.min(0.2, d * 0.35) / 2 + 0.002]} s={[w * 0.86, w * 0.64, 0.006]} m={lit ? mat("#ffffff", { glow: 1.3 }) : paper} cast={false} />
    </G>
  </>
);
const Tripod = ({ w, h, d, c }: D) => (
  <>
    {[0, 1, 2].map((i) => <G key={i} r={[0, (i * 2 * PI) / 3, 0]}><Cyl p={[0, h * 0.42, Math.min(w, d) * 0.23]} s={[0.013, h * 0.87, 0.013]} r={[-Math.atan((Math.min(w, d) * 0.45) / (h * 0.85)), 0, 0]} m={mat(c)} /></G>)}
    <Box p={[0, h - 0.06, 0]} s={[0.13, 0.1, 0.07]} m={DARK} round={0.015} />
    <Cyl p={[0, h - 0.06, 0.07]} s={[0.036, 0.09, 0.036]} r={[PI / 2, 0, 0]} m={DARK_METAL} />
  </>
);
const Ac = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { rough: 0.35 })} round={0.035} />
    <Box p={[0, 0.035, d / 2 - 0.02]} s={[w * 0.9, 0.028, 0.045]} m={mat("#3b3e46")} cast={false} />
    <Box p={[w * 0.38, h * 0.55, d / 2 + 0.001]} s={[0.03, 0.01, 0.003]} m={screenBlue} cast={false} />
  </>
);
const Plant = ({ w, h, d, c }: D) => {
  const pot = h * 0.24;
  const R = Math.min(w, d) / 2;
  const [g1, g2] = [mat(c, { rough: 0.7 }), mat("#4d9a63", { rough: 0.7 })];
  return (
    <>
      <Cyl p={[0, pot / 2, 0]} s={[R * 0.55, pot, R * 0.55]} m={mat("#f4f5f7", { rough: 0.7 })} />
      <Cyl p={[0, pot - 0.005, 0]} s={[R * 0.5, 0.02, R * 0.5]} m={soil} cast={false} />
      {Array.from({ length: 15 }, (_, i) => {
        const a = i * 2.4;
        const lean = 0.18 + (i % 5) * 0.13;
        const len = (h - pot) * (0.98 - (i % 5) * 0.12);
        return (
          <G key={i} p={[0, pot, 0]} r={[0, a, 0]}>
            <G r={[lean, 0, 0]}>
              <Ball p={[0, len * 0.55, 0]} s={[R * 0.2, len * 0.45, 0.008]} m={i % 2 ? g1 : g2} />
              <Cyl p={[0, len * 0.1, 0]} s={[0.006, len * 0.25, 0.006]} m={g1} cast={false} />
            </G>
          </G>
        );
      })}
    </>
  );
};
const Rug = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={mat(c, { rough: 1 })} cast={false} />
    <Box p={[0, h, 0]} s={[w - 0.16, 0.001, d - 0.16]} m={mat("#e8eaf0", { rough: 1 })} cast={false} />
    <Box p={[0, h + 0.0008, 0]} s={[w - 0.2, 0.001, d - 0.2]} m={mat(c, { rough: 1 })} cast={false} />
  </>
);
const Partition = ({ w, h, d, c }: D) => {
  const n = Math.max(1, Math.round(w / 0.6));
  return (
    <>
      <Box p={[0, h / 2, 0]} s={[w - 0.03, h - 0.03, 0.01]} m={GLASS} cast={false} />
      {[0.02, h - 0.02].map((y) => <Box key={y} p={[0, y, 0]} s={[w, 0.04, d]} m={mat(c)} />)}
      {Array.from({ length: n + 1 }, (_, i) => <Box key={i} p={[-w / 2 + 0.015 + (i * (w - 0.03)) / n, h / 2, 0]} s={[0.03, h, d]} m={mat(c)} />)}
    </>
  );
};
const Dispenser = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h * 0.38, 0]} s={[w, h * 0.76, d]} m={mat(c)} round={0.02} />
    <Box p={[0, h * 0.6, d / 2]} s={[w * 0.7, h * 0.16, 0.01]} m={DARK} cast={false} />
    <Cyl p={[0, h * 0.88, 0]} s={[w * 0.4, h * 0.24, w * 0.4]} m={mat("#7fb4e6", { opacity: 0.55, rough: 0.1 })} />
  </>
);
const Bin = ({ w, h, d, c }: D) => <Cyl p={[0, h / 2, 0]} s={[w / 2, h, d / 2]} m={mat(c)} />;
const Frame = ({ w, h, d, c }: D) => (
  <>
    <Box p={[0, h / 2, 0]} s={[w, h, d]} m={DARK} />
    <Box p={[0, h / 2, d / 2]} s={[w - 0.04, h - 0.04, 0.004]} m={paper} cast={false} />
    <Cyl p={[w * 0.06, h * 0.58, d / 2 + 0.003]} s={[w * 0.24, 0.002, w * 0.24]} r={[PI / 2, 0, 0]} m={mat(c)} cast={false} />
    <Box p={[-w * 0.1, h * 0.3, d / 2 + 0.003]} s={[w * 0.5, 0.012, 0.002]} m={DARK} cast={false} />
  </>
);

const MODELS: Record<string, (d: D) => ReactElement> = {
  desk: Desk, "desk-design": Desk, reception: Reception, "chair-task": TaskChair, "chair-visitor": VisitorChair, sofa: Sofa, armchair: Sofa, stool: Stool,
  "table-meeting": Table, "table-round": RoundTable, "table-coffee": Table, cabinet: Cabinet, shelf: Shelf, drawers: Drawers, "roll-rack": RollRack, "wall-shelf": Slab,
  monitor: Monitor, "monitor-pro": Monitor, pc: Pc, laptop: Laptop, tablet: Tablet, printer: Printer, plotter: Plotter, tv: Tv,
  "led-panel": LedPanel, "led-linear": LedLinear, pendant: Pendant, "floor-lamp": FloorLamp, "desk-lamp": DeskLamp, "led-strip": Strip,
  "sign-letters": SignLetters, "marquee-letter": Marquee, lightbox: Lightbox, "sample-board": SampleBoard, plinth: Slab,
  backdrop: Backdrop, "product-table": ProductTable, softbox: Softbox, tripod: Tripod,
  ac: Ac, plant: Plant, "plant-small": Plant, rug: Rug, partition: Partition, dispenser: Dispenser, bin: Bin, frame: Frame,
};

/** Drawn from its own fields only, so moving one object never re-renders another. */
export const Model = memo(function Model({ item, w, h, d, color, text, lit }: Pick<PlacedObject, "item" | "w" | "h" | "d" | "color" | "text"> & { lit: boolean }) {
  const it = CATALOG[item];
  const M = MODELS[item] ?? Slab;
  return <M w={w} h={h} d={d} c={color ?? it?.color ?? "#8b93a5"} text={text ?? it?.text ?? ""} lit={lit} />;
});
