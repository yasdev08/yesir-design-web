"use client";
import { useRef, useState } from "react";
import { FileImage, ImagePlus, Trash2, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { MediaKind, MediaRef } from "@/domain/types";
import { addMedia, useMediaUrl } from "@/store/media";

const KINDS: { kind: MediaKind; label: string; accept: string; icon: typeof Video }[] = [
  { kind: "photo", label: "Add photos", accept: "image/*", icon: ImagePlus },
  { kind: "video", label: "Add a video", accept: "video/*", icon: Video },
  { kind: "floorplan", label: "Add a floor plan", accept: "image/*", icon: FileImage },
];

export function MediaManager({ media, onAdd, onRemove }: { media: MediaRef[]; onAdd: (m: MediaRef) => void; onRemove?: (id: string) => void }) {
  const [busy, setBusy] = useState(0);
  const [open, setOpen] = useState<MediaRef | null>(null);
  const take = async (files: FileList | null, kind: MediaKind) => {
    for (const f of Array.from(files ?? [])) {
      setBusy((n) => n + 1);
      try {
        onAdd(await addMedia(f, kind));
      } catch (e) {
        toast.error(e instanceof Error ? e.message : `${f.name} could not be added.`);
      } finally {
        setBusy((n) => n - 1);
      }
    }
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">{KINDS.map((k) => <Picker key={k.kind} {...k} disabled={busy > 0} onPick={(f) => take(f, k.kind)} />)}{busy > 0 && <span role="status" className="self-center text-muted">Adding…</span>}</div>
      <p className="mt-2 text-xs text-muted">Stored in this browser only. Large photos are resized.</p>
      {media.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {media.map((m) => (
            <li key={m.id} className="relative">
              <button type="button" onClick={() => setOpen(m)} className="block w-full overflow-hidden rounded-lg border border-line" aria-label={`Open ${m.name}`}><Media m={m} className="aspect-[4/3] w-full object-cover" /></button>
              {m.kind !== "photo" && <span className="pointer-events-none absolute top-1.5 left-1.5 rounded bg-navy px-1.5 py-0.5 text-xs text-white">{m.kind === "video" ? "Video" : "Floor plan"}</span>}
              {onRemove && <Button size="icon-sm" className="absolute top-1.5 right-1.5" aria-label={`Remove ${m.name}`} onClick={() => onRemove(m.id)}><Trash2 /></Button>}
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)} title={open?.name ?? ""} wide>{open && <Media m={open} controls className="max-h-[70dvh] w-full rounded-md object-contain" />}</Dialog>
    </div>
  );
}

function Picker({ label, accept, icon: Icon, kind, disabled, onPick }: { label: string; accept: string; icon: typeof Video; kind: MediaKind; disabled: boolean; onPick: (f: FileList | null) => Promise<void> }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button disabled={disabled} onClick={() => ref.current?.click()}><Icon />{label}</Button>
      <input ref={ref} data-kind={kind} type="file" hidden accept={accept} multiple={kind === "photo"} aria-label={label} onChange={async (e) => { const el = e.currentTarget; await onPick(el.files); el.value = ""; }} />
    </>
  );
}

function Media({ m, className, controls }: { m: MediaRef; className?: string; controls?: boolean }) {
  const url = useMediaUrl(m.id);
  if (url === null) return <span className="grid aspect-[4/3] place-items-center bg-raised p-2 text-xs text-muted">This file is no longer in the browser’s storage.</span>;
  if (!url) return <span className="block aspect-[4/3] bg-raised" />;
  if (m.kind === "video") return <video src={url} controls={controls} muted={!controls} preload="metadata" className={className} />;
  // eslint-disable-next-line @next/next/no-img-element -- local blob, nothing to optimise
  return <img src={url} alt={m.name} className={className} />;
}
