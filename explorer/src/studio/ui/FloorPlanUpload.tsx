"use client";
import { useRef, useState } from "react";
import { FileImage } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Property } from "@/domain/types";
import { addMedia, getMedia } from "@/store/media";
import { useApp } from "@/store/app-store";
import { layoutBounds } from "../core/geometry";
import { useEditor } from "../editor-store";

/** Put an image of the plan under the drawing, about the right size, then ask for its true scale. */
async function place(mediaId: string) {
  const blob = await getMedia(mediaId);
  if (!blob) throw new Error("This plan is missing from the browser's storage. Upload it again.");
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = useEditor.getState();
    const b = layoutBounds(s.layout.rooms);
    const width = Math.max(b.w, 6) * 1.25;
    s.setPlan({ mediaId, x: b.minX - width * 0.1, z: b.minZ - width * 0.1, scale: width / img.naturalWidth, opacity: 0.5, visible: true });
    s.ui({ view: "plan", tool: "calibrate", panel: "space" });
    s.frame();
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FloorPlanUpload({ property }: { property: Property }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const plans = property.media.filter((m) => m.kind === "floorplan");
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The plan could not be loaded.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      {plans.map((m) => <Button key={m.id} className="w-full" disabled={busy} onClick={() => run(() => place(m.id))}><FileImage /><span className="truncate">Trace {m.name}</span></Button>)}
      <Button className="w-full" disabled={busy} onClick={() => input.current?.click()}><FileImage />{busy ? "Loading…" : "Upload a floor plan"}</Button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label="Floor plan image"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          void run(async () => {
            const ref = await addMedia(f, "floorplan");
            const cur = useApp.getState().properties.find((p) => p.id === property.id);
            useApp.getState().patchProperty(property.id, { media: [...(cur?.media ?? []), ref] });
            await place(ref.id);
          });
        }}
      />
    </div>
  );
}
