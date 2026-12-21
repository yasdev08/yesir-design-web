"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, NumberInput, Segmented, Switch } from "@/components/ui/controls";
import type { Property } from "@/domain/types";
import { formatArea } from "@/lib/utils";
import { guessFromArea, newLayout } from "../core/build";
import { useEditor } from "../editor-store";
import { FloorPlanUpload } from "./FloorPlanUpload";

export function SetupPanel({ property }: { property: Property }) {
  const guess = guessFromArea(property.area || 30);
  const [shape, setShape] = useState<"rect" | "l">("rect");
  const [length, setLength] = useState(guess.length);
  const [width, setWidth] = useState(guess.width);
  const [height, setHeight] = useState(2.9);
  const [wall, setWall] = useState(0.2);
  const [cutW, setCutW] = useState(1.5);
  const [cutD, setCutD] = useState(1.5);
  const [shopfront, setShopfront] = useState(property.type === "commercial" && property.floor === 0);
  const { apply, ui, frame } = useEditor.getState();
  const cw = Math.min(cutW, width - 0.8);
  const cd = Math.min(cutD, length - 0.8);
  const area = width * length - (shape === "l" ? cw * cd : 0);

  const build = () => {
    const plan = useEditor.getState().layout.plan;
    apply(() => ({ ...newLayout({ shape, length, width, height, wallThickness: wall, cutW: cw, cutD: cd, shopfront }), plan }));
    ui({ view: "3d", camera: "orbit", selection: null });
    frame();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg">Rebuild this space</h2>
        <p className="mt-1 text-muted">Start from a few measurements. You can add rooms, corners, doors and windows after.</p>
      </div>
      <Segmented label="Shape" className="w-full" value={shape} onChange={setShape} options={[{ value: "rect", label: "Rectangle" }, { value: "l", label: "L-shape" }]} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Length">{(id) => <NumberInput id={id} value={length} min={1} max={60} step={0.1} unit="m" onCommit={setLength} />}</Field>
        <Field label="Width">{(id) => <NumberInput id={id} value={width} min={1} max={60} step={0.1} unit="m" onCommit={setWidth} />}</Field>
        {shape === "l" && (
          <>
            <Field label="Notch length">{(id) => <NumberInput id={id} value={cutD} min={0.3} max={50} step={0.1} unit="m" onCommit={setCutD} />}</Field>
            <Field label="Notch width">{(id) => <NumberInput id={id} value={cutW} min={0.3} max={50} step={0.1} unit="m" onCommit={setCutW} />}</Field>
          </>
        )}
        <Field label="Ceiling height">{(id) => <NumberInput id={id} value={height} min={2} max={8} step={0.05} unit="m" onCommit={setHeight} />}</Field>
        <Field label="Wall thickness">{(id) => <NumberInput id={id} value={wall} min={0.05} max={0.8} step={0.05} unit="m" onCommit={setWall} />}</Field>
      </div>
      <Switch label="Street-facing shopfront" checked={shopfront} onChange={setShopfront} />
      <p className="num text-muted">
        {formatArea(Math.round(area * 10) / 10)}
        {property.area > 0 && Math.abs(area - property.area) / property.area > 0.1 && <span className="text-warn">, but the record says {formatArea(property.area)}</span>}
      </p>
      <Button variant="primary" className="w-full" onClick={build}>Build in 3D</Button>
      <div className="border-t border-line pt-4">
        <h3 className="text-sm">Have a floor plan, or an irregular room?</h3>
        <p className="mt-1 mb-3 text-muted">Upload the plan, set its scale from one known length, then trace the walls over it.</p>
        <FloorPlanUpload property={property} />
        <Button className="mt-2 w-full" onClick={() => ui({ view: "plan", tool: "draw-room" })}>Draw corner by corner</Button>
      </div>
    </div>
  );
}
