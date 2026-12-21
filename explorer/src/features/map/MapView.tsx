"use client";
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { cn } from "@/lib/utils";

export interface Pin {
  id: string;
  lat: number;
  lng: number;
  label: string;
  title: string;
  exact: boolean;
}

/** OpenStreetMap needs no key. When tiles can't load the pins still work on a plain ground. */
export default function MapView({ pins, active, onSelect, onHover, draggable, onMove, className, center, zoom = 13 }: {
  pins: Pin[]; active?: string | null; onSelect?: (id: string) => void; onHover?: (id: string | null) => void; draggable?: boolean; onMove?: (lat: number, lng: number) => void; className?: string; center?: [number, number]; zoom?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const [offline, setOffline] = useState(false);
  const cb = useRef({ onSelect, onHover, onMove });
  useEffect(() => {
    cb.current = { onSelect, onHover, onMove };
  });

  useEffect(() => {
    const m = L.map(el.current!, { zoomControl: true, scrollWheelZoom: true }).setView([35.6969, -0.6331], 12);
    m.attributionControl.setPrefix(false);
    let ok = false;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' })
      .on("tileload", () => {
        ok = true;
        setOffline(false);
      })
      .on("tileerror", () => !ok && setOffline(true))
      .addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current!);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, []);

  const key = pins.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.label}:${p.title}`).join("|");
  useEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    // Pins that share a neighbourhood centre are stacked instead of hiding each other.
    const seen = new Map<string, number>();
    for (const p of pins) {
      const at = `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
      const n = seen.get(at) ?? 0;
      seen.set(at, n + 1);
      if (!p.exact && !draggable && n === 0) L.circle([p.lat, p.lng], { radius: 450, color: "#2a4dff", weight: 1, fillOpacity: 0.07, interactive: false }).addTo(g);
      const tag = document.createElement("span");
      tag.textContent = p.label;
      const mk = L.marker([p.lat, p.lng], {
        draggable, keyboard: true, title: p.title, alt: p.title,
        icon: L.divIcon({ className: "map-pin", html: tag, iconSize: [120, 28], iconAnchor: [60, 14 + n * 32] }),
      }).addTo(g);
      mk.getElement()?.setAttribute("data-pin", p.id);
      mk.on("click", () => cb.current.onSelect?.(p.id));
      mk.on("keypress", (e) => (e as unknown as { originalEvent: KeyboardEvent }).originalEvent.key === "Enter" && cb.current.onSelect?.(p.id));
      mk.on("mouseover", () => cb.current.onHover?.(p.id));
      mk.on("mouseout", () => cb.current.onHover?.(null));
      mk.on("dragend", () => {
        const { lat, lng } = mk.getLatLng();
        cb.current.onMove?.(lat, lng);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` covers what is drawn
  }, [key, draggable]);

  // Re-frame when the set of pins changes, not when one is highlighted.
  const ids = pins.map((p) => p.id).join();
  const [clat, clng] = center ?? [];
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (clat !== undefined && clng !== undefined) m.setView([clat, clng], zoom, { animate: false });
    else if (pins.length > 1) m.fitBounds(L.latLngBounds(pins.map((p) => [p.lat, p.lng])), { padding: [70, 50], maxZoom: 14, animate: false });
    else if (pins.length === 1) m.setView([pins[0].lat, pins[0].lng], 14, { animate: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, clat, clng, zoom]);

  useEffect(() => {
    layer.current?.eachLayer((l) => {
      const e = l instanceof L.Marker ? l.getElement() : null;
      if (!e) return;
      const on = e.getAttribute("data-pin") === active;
      e.dataset.active = String(on);
      (l as L.Marker).setZIndexOffset(on ? 1000 : 0);
    });
  }, [active, key]);

  return (
    <div className={cn("relative isolate overflow-hidden", className)}>
      <div ref={el} className="absolute inset-0" />
      {offline && <p className="absolute top-3 left-14 z-10 rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs text-muted">Map background unavailable offline. Pins are still placed correctly.</p>}
    </div>
  );
}
