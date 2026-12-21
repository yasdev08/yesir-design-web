"use client";
import { cn } from "@/lib/utils";
import type { Property } from "@/domain/types";
import { PlanThumb } from "@/studio/ui/plan-svg";
import { useApp } from "@/store/app-store";
import { useMediaUrl } from "@/store/media";

export function Cover({ p, className }: { p: Property; className?: string }) {
  const photo = p.media.find((m) => m.kind === "photo");
  const url = useMediaUrl(photo?.id);
  const layout = useApp((s) => s.layouts[p.id]);
  if (photo && url !== null)
    // eslint-disable-next-line @next/next/no-img-element -- local blob, nothing to optimise
    return url ? <img src={url} alt={`Photo of ${p.name}`} className={cn("bg-raised object-cover", className)} /> : <div className={cn("bg-raised", className)} />;
  return <PlanThumb layout={layout} className={className} />;
}
