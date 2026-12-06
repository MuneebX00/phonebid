"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { Map as LeafletMap, LayerGroup } from "leaflet";

export interface MapShop {
  id: string;
  name: string;
  lat: number;
  lng: number;
  subtitle?: string;
  highlight?: boolean;
}

interface Props {
  center?: { lat: number; lng: number } | null;
  /** customer search radius circle, km */
  radiusKm?: number;
  shops: MapShop[];
  /** when set, clicking the map picks a point (shop location editor) */
  onPick?: (p: { lat: number; lng: number }) => void;
  picked?: { lat: number; lng: number } | null;
  className?: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** OpenStreetMap + Leaflet (free, no API key). Loaded client-side only. */
export default function NearbyMap({ center, radiusKm, shops, onPick, picked, className }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const layer = useRef<LayerGroup | null>(null);
  const pickRef = useRef(onPick);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  // create once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !el.current || map.current) return;
      const m = L.map(el.current, { scrollWheelZoom: false }).setView([31.5204, 74.3587], 12);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(m);
      m.on("click", (e) => pickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
      map.current = m;
      layer.current = L.layerGroup().addTo(m);
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, []);

  // redraw markers whenever data changes
  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const L = (await import("leaflet")).default;
      const m = map.current;
      const g = layer.current;
      if (cancelled || !m || !g) return;
      g.clearLayers();
      const bounds: [number, number][] = [];
      const dot = (bg: string, size: number, ring: string) =>
        L.divIcon({
          className: "",
          html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:3px solid ${ring};box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
      if (center) {
        L.marker([center.lat, center.lng], { icon: dot("#4f46e5", 18, "#fff") })
          .bindTooltip("Your location", { direction: "top" })
          .addTo(g);
        if (radiusKm) {
          L.circle([center.lat, center.lng], {
            radius: radiusKm * 1000, color: "#6366f1", weight: 1, fillColor: "#6366f1", fillOpacity: 0.06,
          }).addTo(g);
        }
        bounds.push([center.lat, center.lng]);
      }
      shops.forEach((s) => {
        L.marker([s.lat, s.lng], { icon: dot(s.highlight ? "#059669" : "#f59e0b", 16, "#fff") })
          .bindPopup(`<strong>${esc(s.name)}</strong>${s.subtitle ? `<br/>${esc(s.subtitle)}` : ""}`)
          .addTo(g);
        bounds.push([s.lat, s.lng]);
      });
      if (picked) {
        L.marker([picked.lat, picked.lng], { icon: dot("#e11d48", 18, "#fff") })
          .bindTooltip("Shop location", { direction: "top" })
          .addTo(g);
        bounds.push([picked.lat, picked.lng]);
      }
      if (center && radiusKm) {
        m.fitBounds(L.latLng(center.lat, center.lng).toBounds(radiusKm * 2000), { padding: [16, 16] });
      } else if (bounds.length > 1) {
        m.fitBounds(bounds, { padding: [32, 32], maxZoom: 15 });
      } else if (bounds.length === 1) {
        m.setView(bounds[0], 14);
      }
    };
    if (map.current) draw();
    else {
      // map not created yet: retry shortly
      const t = setInterval(() => {
        if (map.current) {
          clearInterval(t);
          draw();
        }
      }, 100);
      return () => {
        cancelled = true;
        clearInterval(t);
      };
    }
    return () => {
      cancelled = true;
    };
  }, [center, radiusKm, shops, picked]);

  return (
    <div
      ref={el}
      className={`relative z-0 w-full overflow-hidden rounded-2xl border border-slate-200 ${className ?? "h-72 sm:h-80"}`}
    />
  );
}
