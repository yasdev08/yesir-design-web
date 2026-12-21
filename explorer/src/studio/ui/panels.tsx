"use client";
import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, Check, DoorOpen, Plus, Search, Sparkles, Square, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Confirm, Dialog } from "@/components/ui/dialog";
import { Field, Input, NumberInput, Segmented, Select, Slider, Switch } from "@/components/ui/controls";
import type { Property } from "@/domain/types";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { useMediaUrl } from "@/store/media";
import { checkProgramme, layoutStats, type Issue } from "../core/analysis";
import { autoLayout } from "../core/autolayout";
import { attachRoom, makeOpening, OPENING_DEFAULTS } from "../core/build";
import { CATALOG, CATALOG_LIST, CATEGORIES, type Category } from "../core/catalog";
import { edges, polyArea } from "../core/geometry";
import { sunPosition } from "../core/sun";
import type { OpeningKind } from "../core/types";
import { useEditor } from "../editor-store";
import { FloorPlanUpload } from "./FloorPlanUpload";
import { ItemGlyph } from "./ItemGlyph";

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="border-t border-line py-4 first:border-0 first:pt-0">
      <div className="mb-2 flex min-h-8 items-center justify-between"><h2 className="text-[15px]">{title}</h2>{action}</div>
      {children}
    </section>
  );
}
export const wallName = (i: number) => `Wall ${i + 1}`;

/* ---------- Space ---------- */

export function SpacePanel({ property }: { property: Property }) {
  const layout = useEditor((s) => s.layout);
  const selection = useEditor((s) => s.selection);
  const { ui, apply, setPlan } = useEditor.getState();
  const opening = selection?.type === "opening" ? layout.openings.find((o) => o.id === selection.id) : undefined;
  const roomId = selection?.type === "room" ? selection.id : (opening?.roomId ?? layout.rooms[0].id);
  const room = layout.rooms.find((r) => r.id === roomId) ?? layout.rooms[0];
  const row = (on: boolean) => cn("flex h-10 w-full items-center gap-2.5 rounded-md px-2.5 text-left transition-colors hover:bg-raised", on && "bg-accent-soft hover:bg-accent-soft");

  const addOpening = (kind: OpeningKind) => {
    const es = edges(room.points);
    const { width } = OPENING_DEFAULTS[kind];
    // Longest wall that still has a free stretch wide enough.
    const spots = es.flatMap((e, wall) => {
      const used = layout.openings.filter((o) => o.roomId === room.id && o.wall === wall).map((o) => [o.offset - o.width / 2 - 0.1, o.offset + o.width / 2 + 0.1]).sort((a, b) => a[0] - b[0]);
      let at = 0.1;
      const free: { wall: number; offset: number; len: number }[] = [];
      for (const [a, b] of [...used, [e.len - 0.1, e.len]]) {
        if (a - at >= width) free.push({ wall, offset: (a + at) / 2, len: a - at });
        at = Math.max(at, b);
      }
      return free;
    }).sort((a, b) => b.len - a.len);
    if (!spots[0]) return void toast.error(`No wall in ${room.name} has ${width} m free.`);
    const o = makeOpening(room, spots[0].wall, kind, { offset: spots[0].offset });
    apply((l) => ({ ...l, openings: [...l.openings, o] }));
    ui({ selection: { type: "opening", id: o.id } });
  };

  return (
    <>
      <Section title="Rooms" action={<AddRoom />}>
        <ul className="-mx-2.5">
          {layout.rooms.map((r) => (
            <li key={r.id}>
              <button type="button" className={row(selection?.id === r.id)} onClick={() => ui({ selection: { type: "room", id: r.id } })}>
                <Square className="size-4 text-muted" /><span className="min-w-0 flex-1 truncate">{r.name}</span><span className="num text-[13px] text-muted">{formatArea(Math.round(polyArea(r.points) * 10) / 10)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-muted">Select a room to change its dimensions and materials. On the 2D plan you can drag its corners.</p>
      </Section>
      <Section title={`Doors & windows in ${room.name}`}>
        <ul className="-mx-2.5">
          {layout.openings.filter((o) => o.roomId === room.id).map((o) => (
            <li key={o.id}>
              <button type="button" className={row(selection?.id === o.id)} onClick={() => ui({ selection: { type: "opening", id: o.id } })}>
                <DoorOpen className="size-4 text-muted" /><span className="flex-1">{OPENING_DEFAULTS[o.kind].label}</span><span className="num text-[13px] text-muted">{wallName(o.wall)}, {o.width.toFixed(2)} m</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(Object.keys(OPENING_DEFAULTS) as OpeningKind[]).map((k) => <Button key={k} size="sm" onClick={() => addOpening(k)}><Plus />{OPENING_DEFAULTS[k].label}</Button>)}
        </div>
      </Section>
      <Section title="Floor plan">
        {layout.plan ? (
          <div className="space-y-2">
            <Switch label="Show the plan" checked={layout.plan.visible} onChange={(visible) => setPlan({ ...layout.plan!, visible })} />
            <div><span className="text-sm">Opacity</span><Slider label="Plan opacity" min={0.1} max={1} step={0.05} value={layout.plan.opacity} onChange={(opacity) => setPlan({ ...layout.plan!, opacity })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" onClick={() => ui({ view: "plan", tool: "calibrate" })}>Set scale</Button>
              <Button size="sm" onClick={() => setPlan(undefined)}>Remove</Button>
            </div>
          </div>
        ) : (
          <FloorPlanUpload property={property} />
        )}
        <Button className="mt-2 w-full" onClick={() => ui({ view: "plan", tool: "draw-room", selection: null })}>Draw a room by its corners</Button>
      </Section>
      <Photos property={property} />
      <Section title="Start over">
        <Confirm
          trigger={<Button variant="danger" className="w-full">Clear this 3D space</Button>}
          title="Clear this 3D space?"
          description="Rooms, openings and furniture are removed. You can still undo this until you leave the studio."
          action="Clear the space"
          onConfirm={() => {
            apply((l) => ({ ...l, rooms: [], openings: [], objects: [] }));
            ui({ selection: null, view: "3d", camera: "orbit" });
          }}
        />
      </Section>
    </>
  );
}

function AddRoom() {
  const layout = useEditor((s) => s.layout);
  const [open, setOpen] = useState(false);
  const [parent, setParent] = useState("");
  const [wall, setWall] = useState(0);
  const [w, setW] = useState(3);
  const [d, setD] = useState(3);
  const [name, setName] = useState("Back room");
  const [kind, setKind] = useState<OpeningKind>("door");
  const from = layout.rooms.find((r) => r.id === parent) ?? layout.rooms[0];
  const walls = edges(from.points);
  const wi = Math.min(wall, walls.length - 1);

  const add = () => {
    const next = attachRoom(useEditor.getState().layout, from.id, wi, w, d, name.trim() || "Room", kind);
    if (!next) return void toast.error("Another room is already there. Choose a different wall or a smaller size.");
    const s = useEditor.getState();
    s.apply(() => next);
    s.ui({ selection: { type: "room", id: next.rooms[next.rooms.length - 1].id } });
    s.frame();
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen} title="Add a connected room" description="It is built against a wall you choose and joined by a door or passage." trigger={<Button size="sm"><Plus />Add room</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Name" className="col-span-2">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Next to">{(id) => <Select id={id} value={from.id} onChange={(e) => { setParent(e.target.value); setWall(0); }}>{layout.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>}</Field>
        <Field label="Against">{(id) => <Select id={id} value={wi} onChange={(e) => setWall(Number(e.target.value))}>{walls.map((e, i) => <option key={i} value={i}>{wallName(i)} ({side(e.n)}, {e.len.toFixed(2)} m)</option>)}</Select>}</Field>
        <Field label="Width along the wall">{(id) => <NumberInput id={id} value={w} min={0.8} max={40} step={0.1} unit="m" onCommit={setW} />}</Field>
        <Field label="Depth">{(id) => <NumberInput id={id} value={d} min={0.8} max={40} step={0.1} unit="m" onCommit={setD} />}</Field>
        <Field label="Joined by" className="col-span-2">{() => <Segmented label="Joined by" className="w-full" value={kind} onChange={setKind} options={[{ value: "door", label: "Door" }, { value: "passage", label: "Open passage" }]} />}</Field>
      </div>
      <Button variant="primary" className="mt-5 w-full" onClick={add}>Add room</Button>
    </Dialog>
  );
}
/** Which side of the plan a wall is on, from its inward normal. */
export const side = (n: { x: number; z: number }) => (Math.abs(n.x) > Math.abs(n.z) ? (n.x > 0 ? "left" : "right") : n.z > 0 ? "top" : "bottom");

function Photos({ property }: { property: Property }) {
  const photos = property.media.filter((m) => m.kind === "photo");
  const [i, setI] = useState(0);
  const cur = photos[Math.min(i, photos.length - 1)];
  const url = useMediaUrl(cur?.id);
  if (!cur) return null;
  return (
    <Section title="Reference photos" action={<span className="num text-[13px] text-muted">{Math.min(i, photos.length - 1) + 1} / {photos.length}</span>}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local blob, nothing to optimise */}
      {url ? <img src={url} alt={cur.name} className="max-h-56 w-full rounded-md bg-raised object-contain" /> : <div className="h-40 rounded-md bg-raised" />}
      {photos.length > 1 && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button size="sm" onClick={() => setI((i - 1 + photos.length) % photos.length)}>Previous</Button>
          <Button size="sm" onClick={() => setI((i + 1) % photos.length)}>Next</Button>
        </div>
      )}
    </Section>
  );
}

/* ---------- Furnish ---------- */

export function LibraryPanel({ empty }: { empty: boolean }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "All">("All");
  const book = useApp((s) => s.priceBook);
  const { addObject, ui } = useEditor.getState();
  const list = CATALOG_LIST.filter((i) => (cat === "All" || i.category === cat) && i.name.toLowerCase().includes(q.trim().toLowerCase()));
  if (empty) return <p className="text-muted">Build the space first, then furnish it.</p>;
  return (
    <>
      <PresetBox />
      <div className="relative mt-5">
        <Search className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted" />
        <Input aria-label="Search furniture" placeholder="Search furniture" className="pl-8" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Select aria-label="Category" className="mt-2" value={cat} onChange={(e) => setCat(e.target.value as Category | "All")}>
        <option>All</option>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </Select>
      <p className="mt-3 mb-2 text-[13px] text-muted">Drag onto the scene, or click to add. Prices are estimates you can edit.</p>
      <ul className="grid grid-cols-2 gap-2">
        {list.map((i) => (
          <li key={i.id}>
            <button
              type="button"
              draggable
              data-item={i.id}
              onDragStart={(e) => {
                e.dataTransfer.setData("text/plain", i.name);
                e.dataTransfer.effectAllowed = "copy";
                ui({ dragItem: i.id });
              }}
              onDragEnd={() => ui({ dragItem: null })}
              onClick={() => addObject(i.id)}
              className="flex h-full w-full cursor-grab flex-col rounded-lg border border-line p-2 text-left transition-colors hover:border-accent active:cursor-grabbing"
            >
              <ItemGlyph item={i} className="h-14 w-full" />
              <span className="mt-1.5 text-[13px] leading-tight font-medium">{i.name}</span>
              <span className="num mt-auto pt-1 text-xs text-muted">{formatDA(book[i.id] ?? i.price)}</span>
            </button>
          </li>
        ))}
      </ul>
      {!list.length && <p className="text-muted">Nothing matches “{q}”.</p>}
    </>
  );
}

function PresetBox() {
  const wanted = useApp((s) => s.settings.workstations);
  const has = useEditor((s) => s.layout.objects.length > 0);
  const [stations, setStations] = useState<"2" | "3">(String(wanted) as "2" | "3");
  const [report, setReport] = useState<{ missing: string[]; reduced: string[] } | null>(null);
  const run = () => {
    const s = useEditor.getState();
    const r = autoLayout(s.layout, { stations: Number(stations) as 2 | 3 });
    s.apply((l) => ({ ...l, objects: r.objects }));
    s.ui({ selection: null, furnished: true });
    setReport({ missing: r.missing, reduced: r.reduced });
    if (!r.missing.length) toast.success("Everything fits, with walkable paths and clear doors.");
  };
  return (
    <div className="rounded-lg bg-navy p-3.5 text-white">
      <h2 className="text-[15px]">YESIR DESIGN STUDIO</h2>
      <p className="mt-1 text-[13px] text-white/75">Arranges reception, workstations, design station, meeting table, storage, photo corner and signage in this exact space.</p>
      <Segmented label="Workstations" className="mt-3 w-full border-white/25 bg-white/10 [&_button]:text-white/75 [&_button:hover]:text-white" value={stations} onChange={setStations} options={[{ value: "2", label: "2 workstations" }, { value: "3", label: "3 workstations" }]} />
      {has ? (
        <Confirm trigger={<Button variant="primary" className="mt-2 w-full"><Sparkles />Arrange my studio</Button>} title="Replace the current furniture?" description="The preset starts from the empty rooms. Your current arrangement is removed, and you can undo it." action="Replace and arrange" onConfirm={run} />
      ) : (
        <Button variant="primary" className="mt-2 w-full" onClick={run}><Sparkles />Arrange my studio</Button>
      )}
      {report && report.missing.length > 0 && <p role="status" className="mt-3 text-[13px]"><strong className="font-semibold">Doesn’t fit here:</strong> {report.missing.join(", ")}.</p>}
      {report && report.reduced.length > 0 && <p className="mt-2 text-[13px] text-white/75">Compact version used for: {report.reduced.join(", ")}.</p>}
    </div>
  );
}

/* ---------- Light ---------- */

export function LightPanel() {
  const env = useEditor((s) => s.layout.env);
  const setEnv = useEditor((s) => s.setEnv);
  const sun = sunPosition(env);
  const up = sun.altitude > 0;
  const hh = `${Math.floor(env.hour)}:${String(Math.round((env.hour % 1) * 60)).padStart(2, "0")}`;
  const compass = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][Math.round((((sun.azimuth * 180) / Math.PI + 360) % 360) / 45) % 8];
  return (
    <>
      <Section title="Sunlight">
        <div className="flex justify-between"><span>Time of day</span><span className="num font-medium">{hh}</span></div>
        <Slider label="Time of day" min={6} max={20} step={0.25} value={env.hour} onChange={(hour) => setEnv({ hour })} />
        <Segmented label="Season" className="mt-2 w-full" value={env.season} onChange={(season) => setEnv({ season })} options={[{ value: "winter", label: "Winter" }, { value: "equinox", label: "Spring" }, { value: "summer", label: "Summer" }]} />
        <p className="mt-2 text-[13px] text-muted">{up ? `The sun is in the ${compass}, ${Math.round((sun.altitude * 180) / Math.PI)}° above the horizon.` : "The sun is down."} Calculated for Oran and Mascara’s latitude.</p>
      </Section>
      <Section title="Building orientation">
        <div className="flex justify-between"><span>Top of the plan faces</span><span className="num font-medium">{env.bearing}°</span></div>
        <Slider label="Top of the plan faces" min={0} max={355} step={5} value={env.bearing} onChange={(bearing) => setEnv({ bearing })} />
        <p className="mt-2 text-[13px] text-muted">Stand inside facing the wall at the top of the plan and read your phone’s compass. 0° is north, 90° is east.</p>
      </Section>
      <Section title="Lamps">
        <div className="flex justify-between"><span>Brightness</span><span className="num font-medium">{Math.round(env.lamps * 100)}%</span></div>
        <Slider label="Lamp brightness" min={0} max={1.5} step={0.05} value={env.lamps} onChange={(lamps) => setEnv({ lamps })} />
        <p className="mt-2 text-[13px] text-muted">Set to 0 to see the space by daylight only. Real brightness depends on neighbouring buildings, which aren’t modelled.</p>
      </Section>
    </>
  );
}

/* ---------- Fit ---------- */

export function CheckPanel({ issues, empty }: { issues: Issue[]; empty: boolean }) {
  const layout = useEditor((s) => s.layout);
  const ui = useEditor((s) => s.ui);
  const wanted = useApp((s) => s.settings.workstations);
  const zones = useMemo(() => checkProgramme(layout, wanted), [layout, wanted]);
  const stats = useMemo(() => layoutStats(layout), [layout]);
  if (empty) return <p className="text-muted">Build the space first, then check whether your studio fits.</p>;
  const crowd = stats.density > 0.4 ? "Crowded" : stats.density > 0.28 ? "Well used" : "Roomy";
  return (
    <>
      <Section title="Your studio’s needs">
        <ul className="space-y-2.5">
          {zones.map((z) => (
            <li key={z.id} className="flex gap-2.5">
              <span className={cn("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full [&_svg]:size-3.5", z.done ? "bg-good-soft text-good" : z.core ? "bg-bad-soft text-bad" : "bg-raised text-muted")}>{z.done ? <Check /> : <X />}</span>
              <span><span className="block font-medium">{z.label}<span className="sr-only">{z.done ? " (done)" : " (missing)"}</span></span><span className="text-[13px] text-muted">{z.detail}</span></span>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Layout problems">
        {issues.length ? (
          <ul className="-mx-2">
            {issues.map((i, k) => (
              <li key={k}>
                <button type="button" onClick={() => ui({ selection: { type: "object", id: i.ids[0] } })} className="flex w-full gap-2 rounded-md px-2 py-1.5 text-left hover:bg-raised">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />{i.text}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">None found. Nothing overlaps, doors are clear, and every station can be reached.</p>
        )}
      </Section>
      <Section title="The space">
        <dl className="grid grid-cols-[1fr_auto] gap-y-1.5">
          {[
            ["Floor area", formatArea(Math.round(stats.area * 10) / 10)],
            ["Covered by furniture", `${Math.round(stats.density * 100)}% (${crowd.toLowerCase()})`],
            ["Glazing", `${stats.glazing.toFixed(1)} m²`],
            ["Pieces", String(layout.objects.filter((o) => CATALOG[o.item]).length)],
          ].map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="num text-right font-medium">{v}</dd></div>)}
        </dl>
      </Section>
    </>
  );
}
