"use client";
import { useEffect } from "react";
import { useEditor } from "../editor-store";

export function useShortcuts() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useEditor.getState();
      if ((e.target as HTMLElement).closest?.("input,textarea,select,[role=slider],[role=dialog],[role=alertdialog],[role=menu]")) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "z") {
        e.preventDefault();
        return e.shiftKey ? s.redo() : s.undo();
      }
      if (mod && key === "y") {
        e.preventDefault();
        return s.redo();
      }
      if (s.camera === "walk") {
        if (e.key === "Escape") s.ui({ camera: "orbit" });
        return;
      }
      if (key === "f" && !mod) return s.frame();
      const sel = s.selection;
      if (!sel || s.tool !== "select") return;
      if (e.key === "Escape") return s.ui({ selection: null });
      if ((e.key === "Delete" || e.key === "Backspace") && sel.type !== "room") {
        e.preventDefault();
        return s.remove(sel);
      }
      if (sel.type !== "object") return;
      const o = s.layout.objects.find((x) => x.id === sel.id);
      if (!o) return;
      if (mod && key === "d") {
        e.preventDefault();
        return s.duplicate(o.id);
      }
      if (mod || o.locked) return;
      if (key === "r") return s.moveObject(o.id, { rot: o.rot + ((e.shiftKey ? -1 : 1) * Math.PI) / 4 });
      const step = e.shiftKey ? 0.01 : 0.05;
      const arrows: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      const a = arrows[e.key];
      if (a) {
        e.preventDefault();
        s.moveObject(o.id, { x: o.x + a[0], z: o.z + a[1] }, !e.repeat);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);
}
