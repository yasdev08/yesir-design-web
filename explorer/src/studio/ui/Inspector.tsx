"use client";
import { Copy, Lock, RotateCcw, RotateCw, Trash2, Unlock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/dialog";
import { Field, Input, NumberInput, Select } from "@/components/ui/controls";
import { cn, formatArea, round } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { resizeRoom } from "../core/build";
import { CATALOG, COLORS, priceOf } from "../core/catalog";
import { bounds, edges, fitOpening, polyArea, roomAt } from "../core/geometry";
import type { FloorMaterial, Opening, OpeningKind, PlacedObject, Room, WallMaterial } from "../core/types";
import { useEditor } from "../editor-store";
import { FLOOR_LABEL, FLOOR_SWATCH, WALL_LABEL, WALL_SWATCH } from "../scene/labels";
import { Section, side, wallName } from "./panels";

export function Inspector() {
  const layout = useEditor((s) => s.layout);
  const sel = useEditor((s) => s.selection);
  const ui = useEditor((s) => s.ui);
  const o = sel?.type === "object" ? layout.objects.find((x) => x.id === sel.id) : undefined;
  const r = sel?.type === "room" ? layout.rooms.find((x) => x.id === sel.id) : undefined;
  const w = sel?.type === "opening" ? layout.openings.find((x) => x.id === sel.id) : undefined;
  const title = o ? (CATALOG[o.item]?.name ?? "Object") : r ? r.name : w ? { door: "Door", window: "Window", storefront: "Shopfront", passage: "Open passage" }[w.kind] : null;
  if (!title) return null;
  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="min-w-0 truncate text-base">{title}</h2>
        <Button variant="ghost" size="icon-sm" aria-label="Close" onClick={() => ui({ selection: null })}><X /></Button>
      </div>
      {o && <ObjectForm key={o.id} o={o} />}
      {r && <RoomForm key={r.id} r={r} />}
      {w && <OpeningForm key={w.id} o={w} />}
    </div>
  );
}

const M = ({ label, value, onCommit, min = 0, max = 60, step = 0.05, disabled }: { label: string; value: number; onCommit: (v: number) => void; min?: number; max?: number; step?: number; disabled?: boolean }) => (
  <Field label={label}>{(id) => <NumberInput id={id} value={value} onCommit={onCommit} min={min} max={max} step={step} decimals={2} unit="m" disabled={disabled} />}</Field>
);

function ObjectForm({ o }: { o: PlacedObject }) {
  const { patchObject, moveObject, duplicate, remove } = useEditor.getState();
  const rooms = useEditor((s) => s.layout.rooms);
  const book = useApp((s) => s.priceBook);
  const it = CATALOG[o.item];
  // Positions are read from the room's top-left corner, the way you would measure on site.
  const b = bounds((roomAt(rooms, o) ?? rooms[0]).points);
  const deg = Math.round((((o.rot * 180) / Math.PI) % 360 + 360) % 360);
  const locked = !!o.locked;
  return (
    <>
      <div className="mb-4 flex gap-1.5">
        <Button size="icon-sm" aria-label="Rotate left 45°" title="Rotate left 45°" disabled={locked} onClick={() => moveObject(o.id, { rot: o.rot + Math.PI / 4 })}><RotateCcw /></Button>
        <Button size="icon-sm" aria-label="Rotate right 45°" title="Rotate right 45°" disabled={locked} onClick={() => moveObject(o.id, { rot: o.rot - Math.PI / 4 })}><RotateCw /></Button>
        <Button size="icon-sm" aria-label="Duplicate" title="Duplicate (Ctrl+D)" onClick={() => duplicate(o.id)}><Copy /></Button>
        <Button size="icon-sm" aria-label={locked ? "Unlock" : "Lock in place"} title={locked ? "Unlock" : "Lock in place"} aria-pressed={locked} onClick={() => patchObject(o.id, { locked: !locked })}>{locked ? <Lock /> : <Unlock />}</Button>
        <Button size="icon-sm" variant="danger" className="ml-auto" aria-label="Delete" title="Delete (Del)" onClick={() => remove({ type: "object", id: o.id })}><Trash2 /></Button>
      </div>
      <Section title="Position">
        <div className="grid grid-cols-2 gap-3">
          <M label="From left" value={o.x - b.minX} min={-60} disabled={locked} onCommit={(v) => moveObject(o.id, { x: round(b.minX + v, 0.001) })} />
          <M label="From top" value={o.z - b.minZ} min={-60} disabled={locked} onCommit={(v) => moveObject(o.id, { z: round(b.minZ + v, 0.001) })} />
          <Field label="Rotation">{(id) => <NumberInput id={id} value={deg} min={-360} max={360} step={5} unit="°" disabled={locked} onCommit={(v) => moveObject(o.id, { rot: (v * Math.PI) / 180 })} />}</Field>
          {it.mount === "wall" && <M label="Height off floor" value={o.y} max={6} disabled={locked} onCommit={(y) => patchObject(o.id, { y })} />}
        </div>
        <p className="mt-2 text-xs text-muted">Measured to its centre. Arrow keys move it 5 cm, or 1 cm with Shift. R turns it.</p>
      </Section>
      <Section title="Size" action={<Button size="sm" variant="ghost" onClick={() => patchObject(o.id, { w: it.size[0], h: it.size[1], d: it.size[2] })}>Reset</Button>}>
        <div className="grid grid-cols-3 gap-2">
          <M label="Width" value={o.w} min={0.02} max={8} onCommit={(w) => patchObject(o.id, { w })} />
          <M label="Depth" value={o.d} min={0.01} max={8} onCommit={(d) => patchObject(o.id, { d })} />
          <M label="Height" value={o.h} min={0.01} max={5} onCommit={(h) => patchObject(o.id, { h })} />
        </div>
      </Section>
      <Section title="Look">
        {it.text !== undefined || o.item === "tv" ? <Field label="Text" className="mb-3">{(id) => <Input id={id} value={o.text ?? it.text ?? ""} maxLength={24} onFocus={() => useEditor.getState().begin()} onChange={(e) => patchObject(o.id, { text: e.target.value }, false)} />}</Field> : null}
        <div className="flex flex-wrap items-center gap-1.5">
          {COLORS.map((c) => <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={(o.color ?? it.color) === c} onClick={() => patchObject(o.id, { color: c })} className="size-7 rounded-md border border-line-strong aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-accent" style={{ background: c }} />)}
          <label className="relative size-7 overflow-hidden rounded-md border border-line-strong bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Custom colour">
            <input type="color" aria-label="Custom colour" className="absolute inset-0 size-full opacity-0" value={o.color ?? it.color ?? "#ffffff"} onPointerDown={() => useEditor.getState().begin()} onChange={(e) => patchObject(o.id, { color: e.target.value }, false)} />
          </label>
        </div>
      </Section>
      <Section title="Price">
        <NumberInput label="Price of this piece" value={priceOf(o, book)} step={500} unit="DA" onCommit={(price) => patchObject(o.id, { price })} />
        <div className="mt-2 flex gap-2">
          <Button size="sm" className="flex-1" onClick={() => patchObject(o.id, { price: 0 })}>I already own it</Button>
          <Button size="sm" className="flex-1" disabled={o.price === undefined} onClick={() => patchObject(o.id, { price: undefined })}>Use price book</Button>
        </div>
      </Section>
    </>
  );
}

function RoomForm({ r }: { r: Room }) {
  const { apply, patchRoom, remove, ui } = useEditor.getState();
  const count = useEditor((s) => s.layout.rooms.length);
  const b = bounds(r.points);
  const rectangular = r.points.length === 4 && edges(r.points).every((e) => Math.min(Math.abs(e.dir.x), Math.abs(e.dir.z)) < 1e-3);
  const accent = Object.keys(r.accents ?? {})[0];
  const setAccent = (wall: string, m: WallMaterial) => patchRoom(r.id, { accents: wall === "" ? undefined : { [Number(wall)]: m } });
  return (
    <>
      <Section title="Dimensions" action={<span className="num text-[13px] text-muted">{formatArea(Math.round(polyArea(r.points) * 10) / 10)}</span>}>
        <Field label="Name" className="mb-3">{(id) => <Input id={id} defaultValue={r.name} maxLength={40} onBlur={(e) => e.target.value.trim() && e.target.value !== r.name && patchRoom(r.id, { name: e.target.value.trim() })} />}</Field>
        <div className="grid grid-cols-2 gap-3">
          <M label={rectangular ? "Width" : "Overall width"} value={b.w} min={0.8} onCommit={(v) => apply((l) => resizeRoom(l, r.id, v, b.d))} />
          <M label={rectangular ? "Length" : "Overall length"} value={b.d} min={0.8} onCommit={(v) => apply((l) => resizeRoom(l, r.id, b.w, v))} />
          <M label="Ceiling height" value={r.height} min={2} max={8} onCommit={(height) => patchRoom(r.id, { height })} />
          <M label="Wall thickness" value={r.wallThickness} min={0.05} max={0.8} disabled={count > 1} onCommit={(wallThickness) => patchRoom(r.id, { wallThickness })} />
        </div>
        {count > 1 && <p className="mt-2 text-xs text-muted">Thickness is fixed once rooms are connected.</p>}
        <Button size="sm" className="mt-3 w-full" onClick={() => ui({ view: "plan" })}>Edit corners on the 2D plan</Button>
      </Section>
      <Section title="Floor"><Swatches value={r.floor} onPick={(floor) => patchRoom(r.id, { floor })} labels={FLOOR_LABEL} colors={FLOOR_SWATCH} /></Section>
      <Section title="Walls"><Swatches value={r.walls} onPick={(walls) => patchRoom(r.id, { walls })} labels={WALL_LABEL} colors={WALL_SWATCH} /></Section>
      <Section title="Accent wall">
        <Select aria-label="Accent wall" value={accent ?? ""} onChange={(e) => setAccent(e.target.value, accent ? r.accents![Number(accent)] : "navy")}>
          <option value="">None</option>
          {edges(r.points).map((e, i) => <option key={i} value={i}>{wallName(i)} ({side(e.n)})</option>)}
        </Select>
        {accent !== undefined && <div className="mt-3"><Swatches value={r.accents![Number(accent)]} onPick={(m) => setAccent(accent, m)} labels={WALL_LABEL} colors={WALL_SWATCH} /></div>}
      </Section>
      {count > 1 && (
        <Section title="Remove">
          <Confirm trigger={<Button variant="danger" className="w-full"><Trash2 />Delete this room</Button>} title={`Delete ${r.name}?`} description="Its doors, windows and furniture go with it. You can undo this." action="Delete room" onConfirm={() => remove({ type: "room", id: r.id })} />
        </Section>
      )}
    </>
  );
}

function Swatches<T extends FloorMaterial | WallMaterial>({ value, onPick, labels, colors }: { value: T; onPick: (v: T) => void; labels: Record<T, string>; colors: Record<T, string> }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {(Object.keys(labels) as T[]).map((k) => (
        <button key={k} type="button" aria-pressed={k === value} onClick={() => onPick(k)} className={cn("flex h-9 items-center gap-2 rounded-md border px-2 text-left text-[13px]", k === value ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong")}>
          <span className="size-5 shrink-0 rounded border border-black/15" style={{ background: colors[k] }} />{labels[k]}
        </button>
      ))}
    </div>
  );
}

function OpeningForm({ o }: { o: Opening }) {
  const { patchOpening, remove } = useEditor.getState();
  const room = useEditor((s) => s.layout.rooms.find((r) => r.id === o.roomId));
  if (!room) return null;
  const es = edges(room.points);
  const e = es[o.wall] ?? es[0];
  const f = fitOpening(o, e.len, room.height);
  return (
    <>
      <Section title="Placement">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Wall" className="col-span-2">
            {(id) => <Select id={id} value={o.wall} onChange={(ev) => patchOpening(o.id, { wall: Number(ev.target.value), offset: es[Number(ev.target.value)].len / 2 })}>{es.map((x, i) => <option key={i} value={i}>{wallName(i)} ({side(x.n)}, {x.len.toFixed(2)} m)</option>)}</Select>}
          </Field>
          <M label="From left corner" value={f.offset - f.width / 2} max={e.len} onCommit={(v) => patchOpening(o.id, { offset: v + f.width / 2 })} />
          <M label="Bottom edge" value={f.sill} max={room.height} disabled={o.kind !== "window"} onCommit={(sill) => patchOpening(o.id, { sill })} />
        </div>
        <p className="mt-2 text-xs text-muted">Left as seen from inside the room. You can also drag it on the 2D plan.</p>
      </Section>
      <Section title="Size">
        <div className="grid grid-cols-2 gap-3">
          <M label="Width" value={f.width} min={0.3} max={e.len} onCommit={(width) => patchOpening(o.id, { width })} />
          <M label="Height" value={f.height} min={0.3} max={room.height} onCommit={(height) => patchOpening(o.id, { height })} />
        </div>
        <Field label="Type" className="mt-3">
          {(id) => <Select id={id} value={o.kind} onChange={(ev) => { const kind = ev.target.value as OpeningKind; patchOpening(o.id, { kind, sill: kind === "window" ? 0.95 : 0, ...(kind !== "window" && o.kind === "window" ? { height: 2.1 } : kind === "window" ? { height: 1.2 } : {}) }); }}>
            <option value="door">Door</option><option value="window">Window</option><option value="storefront">Shopfront</option><option value="passage">Open passage</option>
          </Select>}
        </Field>
      </Section>
      <Button variant="danger" className="mt-2 w-full" onClick={() => remove({ type: "opening", id: o.id })}><Trash2 />Delete</Button>
    </>
  );
}
