"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Component, useDeferredValue, useEffect, useMemo, useRef, type DragEvent, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import { toast } from "sonner";
import { Armchair, Box as BoxIcon, Camera, CheckCheck, Eye, Footprints, Map as MapIcon, Magnet, Maximize, Redo2, Ruler, Sofa, Square, Sun, Undo2 } from "lucide-react";
import { OriginBadge } from "@/components/badges";
import { Button } from "@/components/ui/button";
import { Segmented, Tip } from "@/components/ui/controls";
import { furnitureLines } from "@/domain/finance";
import type { Property } from "@/domain/types";
import { useTheme } from "@/lib/theme";
import { cn, formatArea, formatDA } from "@/lib/utils";
import { useApp } from "@/store/app-store";
import { findIssues } from "../core/analysis";
import { CATALOG } from "../core/catalog";
import { buildWalls, usableArea } from "../core/geometry";
import { useEditor, type Panel } from "../editor-store";
import { bridge, pad } from "../scene/bridge";
import { isWallItem, placeOnWall, snapToWalls } from "../scene/drag";
import { Inspector } from "./Inspector";
import { CheckPanel, LibraryPanel, LightPanel, SpacePanel } from "./panels";
import { PlanEditor } from "./PlanEditor";
import { SetupPanel } from "./SetupPanel";
import { useShortcuts } from "./shortcuts";

const Scene = dynamic(() => import("../scene/Scene"), { ssr: false, loading: () => <SceneMessage>Loading the 3D engine…</SceneMessage> });

const PANELS: { id: Panel; label: string; icon: typeof BoxIcon }[] = [
  { id: "space", label: "Space", icon: Square },
  { id: "library", label: "Furnish", icon: Armchair },
  { id: "light", label: "Light", icon: Sun },
  { id: "check", label: "Fit", icon: CheckCheck },
];

export function Studio({ property }: { property: Property }) {
  const id = property.id;
  const ready = useEditor((s) => s.propertyId === id);
  const layout = useEditor((s) => s.layout);
  const view = useEditor((s) => s.view);
  const camera = useEditor((s) => s.camera);
  const panel = useEditor((s) => s.panel);
  const selection = useEditor((s) => s.selection);
  const ui = useEditor((s) => s.ui);
  const dark = useTheme() === "dark";
  const canvas = useRef<HTMLDivElement>(null);
  useAutosave(id);
  useShortcuts();

  const deferred = useDeferredValue(layout);
  const issues = useMemo(() => (ready && deferred.rooms.length ? findIssues(deferred) : []), [ready, deferred]);
  const flagged = useMemo(() => new Set(issues.filter((i) => i.kind !== "reach").flatMap((i) => i.ids)), [issues]);

  if (!ready) return <SceneMessage>Opening the space…</SceneMessage>;
  const empty = !layout.rooms.length;

  return (
    <div className="flex flex-col lg:h-dvh">
      <TopBar property={property} empty={empty} />
      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row">
        <Tabs.Root value={panel} onValueChange={(v) => ui({ panel: v as Panel })} className="order-2 flex min-h-0 flex-col border-line bg-panel max-lg:border-t lg:order-1 lg:w-[296px] lg:border-r">
          <Tabs.List aria-label="Studio tools" className="grid shrink-0 grid-cols-4 border-b border-line">
            {PANELS.map(({ id, label, icon: Icon }) => (
              <Tabs.Trigger key={id} value={id} className="flex h-14 flex-col items-center justify-center gap-1 border-b-2 border-transparent text-xs font-medium text-muted transition-colors hover:text-ink data-[state=active]:border-accent data-[state=active]:text-ink">
                <Icon className="size-[18px]" />
                <span className="flex items-center gap-1">{label}{id === "check" && issues.length > 0 && <span className="num rounded-full bg-bad px-1.5 text-[10px] text-white dark:text-[#250408]">{issues.length}</span>}</span>
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <Tabs.Content value="space" className="p-4">{empty ? <SetupPanel property={property} /> : <SpacePanel property={property} />}</Tabs.Content>
            <Tabs.Content value="library" className="p-4"><LibraryPanel empty={empty} /></Tabs.Content>
            <Tabs.Content value="light" className="p-4"><LightPanel /></Tabs.Content>
            <Tabs.Content value="check" className="p-4"><CheckPanel issues={issues} empty={empty} /></Tabs.Content>
          </div>
        </Tabs.Root>

        <div
          ref={canvas}
          data-testid="canvas"
          className="relative order-1 h-[56dvh] min-w-0 shrink-0 overflow-hidden bg-raised lg:order-2 lg:h-auto lg:flex-1 lg:shrink"
          onDragOver={(e) => {
            if (useEditor.getState().dragItem) e.preventDefault();
          }}
          onDrop={dropItem}
        >
          {empty && view === "3d" ? (
            <SceneMessage>Enter the room’s dimensions, or draw it on the 2D plan, to see it here.</SceneMessage>
          ) : view === "plan" ? (
            <PlanEditor flagged={flagged} />
          ) : (
            <SceneBoundary>
              <div className="absolute inset-0"><Scene flagged={flagged} dark={dark} /></div>
            </SceneBoundary>
          )}
          {!empty && view === "3d" && camera === "walk" && <WalkHelp />}
          {!empty && camera !== "walk" && <ViewTools />}
        </div>

        {/* Floats over the view: resizing the canvas mid-drag would make the piece jump. */}
        {selection && !empty && camera !== "walk" && (
          <aside aria-label="Selection" className="order-3 border-line bg-panel max-lg:border-t lg:absolute lg:inset-y-0 lg:right-0 lg:z-20 lg:w-[280px] lg:overflow-y-auto lg:border-l">
            <Inspector />
          </aside>
        )}
      </div>
    </div>
  );
}

/** Drop a catalogue piece where the pointer is: on the floor, on a table, or on a wall. */
function dropItem(e: DragEvent) {
  const s = useEditor.getState();
  const item = s.dragItem;
  s.ui({ dragItem: null });
  if (!item) return;
  e.preventDefault();
  const it = CATALOG[item];
  const [w, h, d] = it.size;
  if (s.view === "plan") {
    const svg = (e.currentTarget as HTMLElement).querySelector("svg[role=application]");
    const box = svg?.getAttribute("viewBox")?.split(" ").map(Number);
    if (!svg || !box) return;
    const r = svg.getBoundingClientRect();
    s.addObject(item, { x: box[0] + ((e.clientX - r.left) / r.width) * box[2], z: box[1] + ((e.clientY - r.top) / r.height) * box[3] });
    return;
  }
  if (isWallItem(item)) {
    const hit = bridge.wall?.(e.clientX, e.clientY);
    if (!hit) return void toast("Drop this one on a wall.");
    const p = placeOnWall(hit, { w, h, d }, s.snap);
    s.addObject(item, p, { rot: p.rot, y: p.y, x: p.x, z: p.z });
    return;
  }
  // Aim at desk height for things that stand on furniture, so they land where they appear to.
  const p = bridge.ground?.(e.clientX, e.clientY, it.mount === "surface" ? 0.74 : 0);
  if (!p) return;
  const at = it.mount === "floor" && s.snap ? snapToWalls({ ...p, rot: 0, w, d }, buildWalls(s.layout), 0.2) : p;
  s.addObject(item, at);
}

function useAutosave(id: string) {
  useEffect(() => {
    useEditor.getState().open(id, useApp.getState().layouts[id]);
    let saved = useEditor.getState().layout;
    let timer = 0;
    const flush = () => {
      window.clearTimeout(timer);
      const s = useEditor.getState();
      if (s.propertyId !== id || s.layout === saved) return;
      saved = s.layout;
      if (useApp.getState().properties.some((p) => p.id === id)) useApp.getState().saveLayout(id, s.layout);
    };
    const off = useEditor.subscribe((s) => {
      if (s.layout === saved || s.busy) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(flush, 350);
    });
    window.addEventListener("pagehide", flush);
    return () => {
      off();
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [id]);
}

function TopBar({ property, empty }: { property: Property; empty: boolean }) {
  const router = useRouter();
  const properties = useApp((s) => s.properties);
  const book = useApp((s) => s.priceBook);
  const { layout, view, camera, furnished, ui, undo, redo } = useEditor();
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const total = useMemo(() => furnitureLines(layout, book).reduce((t, l) => t + l.total, 0), [layout, book]);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-panel px-3 py-2">
      <select aria-label="Property" value={property.id} onChange={(e) => router.push(`/studio?property=${e.target.value}`)} className="h-9 max-w-60 min-w-0 rounded-md border border-line-strong bg-panel px-2 text-sm font-medium">
        {properties.map((p) => <option key={p.id} value={p.id}>{p.origin === "demo" ? "[Demo] " : ""}{p.name}</option>)}
      </select>
      <OriginBadge p={property} />
      <div className="flex">
        <Tip text="Undo (Ctrl+Z)"><Button variant="ghost" size="icon" aria-label="Undo" disabled={!canUndo} onClick={undo}><Undo2 /></Button></Tip>
        <Tip text="Redo (Ctrl+Shift+Z)"><Button variant="ghost" size="icon" aria-label="Redo" disabled={!canRedo} onClick={redo}><Redo2 /></Button></Tip>
      </div>
      <Segmented
        label="View"
        value={view === "plan" ? "plan" : camera}
        onChange={(v) => (v === "plan" ? ui({ view: "plan", camera: "orbit" }) : ui({ view: "3d", camera: v, ...(v === "walk" ? { selection: null } : {}) }))}
        options={[
          { value: "orbit", label: <><BoxIcon /><span className="max-xl:sr-only">Model</span></>, title: "3D model" },
          { value: "walk", label: <><Footprints /><span className="max-xl:sr-only">Walk inside</span></>, title: "Walk inside" },
          { value: "top", label: <><Eye /><span className="max-xl:sr-only">From above</span></>, title: "From above" },
          { value: "plan", label: <><MapIcon /><span className="max-xl:sr-only">2D plan</span></>, title: "2D plan" },
        ]}
      />
      <Segmented label="Furniture" value={furnished ? "on" : "off"} onChange={(v) => ui({ furnished: v === "on", ...(v === "off" ? { selection: null } : {}) })} options={[{ value: "on", label: <><Sofa />Furnished</> }, { value: "off", label: "Empty" }]} />
      <div className="ml-auto flex items-center gap-4 text-sm">
        {!empty && (
          <>
            <span className="num text-muted">{formatArea(Math.round(usableArea(layout.rooms) * 10) / 10)}</span>
            <Link href={`/budget?property=${property.id}`} className="num font-semibold hover:underline" title="Open in the Budget Planner">{formatDA(total)}</Link>
          </>
        )}
      </div>
    </div>
  );
}

function ViewTools() {
  const { view, walls, ceiling, measures, snap, ui, frame } = useEditor();
  const id = useEditor((s) => s.propertyId);
  const inspecting = useEditor((s) => !!s.selection);
  const shoot = () => {
    const url = bridge.capture?.();
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = `yesir-space-${id}.png`;
    a.click();
  };
  const toggle = (on: boolean) => cn("bg-panel", on && "bg-accent-soft text-accent-ink hover:bg-accent-soft");
  return (
    <div className={cn("pointer-events-none absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-end gap-2 *:pointer-events-auto", inspecting && "lg:right-[292px]")}>
      {view === "3d" && (
        <Segmented
          label="Walls"
          value={ceiling ? "roof" : walls}
          onChange={(v) => ui(v === "roof" ? { ceiling: true } : { ceiling: false, walls: v })}
          options={[
            { value: "auto", label: "Cutaway", title: "Hide the walls facing you" },
            { value: "low", label: "Low walls", title: "Cut all walls at one metre" },
            { value: "full", label: "All walls", title: "Show every wall" },
            { value: "roof", label: "Closed", title: "Walls and ceiling" },
          ]}
        />
      )}
      <div className="flex gap-1 rounded-md border border-line-strong bg-panel p-0.5">
        <Tip text="Snap to walls and a 5 cm grid" side="top"><Button variant="ghost" size="icon-sm" aria-label="Snapping" aria-pressed={snap} className={toggle(snap)} onClick={() => ui({ snap: !snap })}><Magnet /></Button></Tip>
        <Tip text="Show distances" side="top"><Button variant="ghost" size="icon-sm" aria-label="Distances" aria-pressed={measures} className={toggle(measures)} onClick={() => ui({ measures: !measures })}><Ruler /></Button></Tip>
        <Tip text="Fit the view (F)" side="top"><Button variant="ghost" size="icon-sm" aria-label="Fit the view" onClick={frame}><Maximize /></Button></Tip>
        {view === "3d" && <Tip text="Save an image" side="top"><Button variant="ghost" size="icon-sm" aria-label="Save an image" onClick={shoot}><Camera /></Button></Tip>}
      </div>
    </div>
  );
}

function WalkHelp() {
  const ui = useEditor((s) => s.ui);
  const hold = (x: number, y: number) => ({
    onPointerDown: () => Object.assign(pad, { x, y }),
    onPointerUp: () => Object.assign(pad, { x: 0, y: 0 }),
    onPointerLeave: () => Object.assign(pad, { x: 0, y: 0 }),
    onContextMenu: (e: { preventDefault: () => void }) => e.preventDefault(),
  });
  return (
    <>
      <div className="absolute top-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-navy/90 py-1.5 pr-1.5 pl-4 text-[13px] whitespace-nowrap text-white">
        <span className="max-md:hidden">Move with WASD, ZQSD or arrows. Drag to look around.</span>
        <span className="md:hidden">Drag to look</span>
        <button type="button" className="h-8 rounded-md bg-white/15 px-3 font-medium hover:bg-white/25" onClick={() => ui({ camera: "orbit" })}>Leave</button>
      </div>
      <div className="absolute bottom-4 left-1/2 grid -translate-x-1/2 touch-none grid-cols-3 gap-1 md:hidden">
        <span />
        <button type="button" aria-label="Forward" className="size-12 rounded-md bg-navy/85 text-lg text-white" {...hold(0, 1)}>↑</button>
        <span />
        <button type="button" aria-label="Left" className="size-12 rounded-md bg-navy/85 text-lg text-white" {...hold(-1, 0)}>←</button>
        <button type="button" aria-label="Back" className="size-12 rounded-md bg-navy/85 text-lg text-white" {...hold(0, -1)}>↓</button>
        <button type="button" aria-label="Right" className="size-12 rounded-md bg-navy/85 text-lg text-white" {...hold(1, 0)}>→</button>
      </div>
    </>
  );
}

function SceneMessage({ children }: { children: ReactNode }) {
  return <div role="status" className="grid h-full min-h-64 place-items-center p-8 text-center text-muted"><p className="max-w-[36ch]">{children}</p></div>;
}

/** WebGL can be missing or blocked. The 2D plan still works then, so offer it. */
class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    console.error(e);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="max-w-sm">
          <h2 className="text-lg">3D isn’t available here</h2>
          <p className="mt-1 text-muted">This browser couldn’t start WebGL. Turn on hardware acceleration in its settings, or continue on the 2D plan: your layout and costs work the same.</p>
          <div className="mt-4 flex justify-center gap-2">
            <Button variant="primary" onClick={() => useEditor.getState().ui({ view: "plan" })}>Use the 2D plan</Button>
            <Button onClick={() => this.setState({ failed: false })}>Try again</Button>
          </div>
        </div>
      </div>
    );
  }
}
