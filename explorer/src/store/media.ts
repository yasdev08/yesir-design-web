"use client";
import { useEffect, useState } from "react";
import { createStore, delMany, get, set } from "idb-keyval";
import type { MediaKind, MediaRef } from "@/domain/types";
import { uid } from "@/lib/utils";

/** Photos, videos and plans live in IndexedDB: far too big for localStorage. */
let store: ReturnType<typeof createStore> | null = null;
const db = () => (store ??= createStore("yesir-spaces-media", "blobs"));

export const MAX_MB = { photo: 25, floorplan: 25, video: 300 } as const;

export async function addMedia(file: File, kind: MediaKind): Promise<MediaRef> {
  const wanted = kind === "video" ? "video/" : "image/";
  if (!file.type.startsWith(wanted)) throw new Error(`${file.name} is not ${kind === "video" ? "a video" : "an image"}. ${kind === "floorplan" ? "Export PDF plans as PNG or JPG first." : ""}`.trim());
  if (file.size > MAX_MB[kind] * 1e6) throw new Error(`${file.name} is larger than ${MAX_MB[kind]} MB.`);
  const blob = kind === "video" ? file : await shrink(file, kind === "floorplan" ? 2600 : 1800);
  const id = uid("m");
  try {
    await set(id, blob, db());
  } catch {
    throw new Error("Your browser refused to store this file. Free some disk space or leave private browsing.");
  }
  return { id, kind, name: file.name, mime: blob.type, size: blob.size };
}

/** Phone photos are resized on import so dozens of them stay light. */
async function shrink(file: File, max: number): Promise<Blob> {
  if (file.type === "image/svg+xml" || file.type === "image/gif") return file;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} can't be read by this browser. Convert it to JPG first (iPhone HEIC photos need this).`);
  }
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (k === 1 && file.size < 1.5e6) return file;
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok) => c.toBlob((b) => ok(b ?? file), file.type === "image/png" ? "image/png" : "image/jpeg", 0.85));
}

export const getMedia = (id: string) => get<Blob>(id, db());
export const putMedia = (id: string, b: Blob) => set(id, b, db());
export const deleteMedia = async (ids: string[]) => {
  if (ids.length) await delMany(ids, db()).catch(() => {});
};

/** Object URL for a stored file; undefined while loading, null when missing. */
export function useMediaUrl(id: string | undefined) {
  const [state, setState] = useState<{ id: string; url: string | null }>();
  useEffect(() => {
    if (!id) return;
    let url: string | null = null;
    let live = true;
    getMedia(id)
      .then((b) => {
        if (!live) return;
        url = b ? URL.createObjectURL(b) : null;
        setState({ id, url });
      })
      .catch(() => live && setState({ id, url: null }));
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return state && state.id === id ? state.url : undefined;
}
