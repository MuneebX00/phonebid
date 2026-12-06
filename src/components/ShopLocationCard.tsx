"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { ChevronDown, Crosshair, Loader2, MapPin, Save } from "lucide-react";
import { api } from "@/lib/api";
import { CITIES } from "@/lib/labels";
import { DEFAULT_SERVICE_RADIUS_KM, SERVICE_RADII, validCoords } from "@/lib/geo";
import type { Shop } from "@/lib/types";
import { Alert } from "./ui";

const NearbyMap = dynamic(() => import("./NearbyMap"), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-2xl bg-slate-100" />,
});

/** Shop owner sets their own shop location (map click, GPS, or typed coordinates). */
export default function ShopLocationCard({ shop, onSaved }: { shop: Shop; onSaved: () => void }) {
  const hasLoc = !!validCoords(shop.latitude, shop.longitude);
  const [open, setOpen] = useState(!hasLoc);
  const [form, setForm] = useState({
    latitude: shop.latitude?.toString() ?? "",
    longitude: shop.longitude?.toString() ?? "",
    address: shop.address ?? "",
    city: shop.city ?? "Lahore",
    service_radius_km: String(shop.service_radius_km ?? DEFAULT_SERVICE_RADIUS_KM),
  });
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const picked = validCoords(form.latitude, form.longitude);
  const setPoint = (p: { lat: number; lng: number }) =>
    setForm((f) => ({ ...f, latitude: p.lat.toFixed(6), longitude: p.lng.toFixed(6) }));

  function useGps() {
    if (!("geolocation" in navigator)) return setMsg({ type: "error", text: "Location is not supported in this browser." });
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        setLocating(false);
        setMsg({
          type: "error",
          text: err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Click your shop on the map or type the coordinates."
            : "Couldn't read your location. Click your shop on the map instead.",
        });
      },
      { timeout: 15000 }
    );
  }

  async function save() {
    setMsg(null);
    if (!picked) return setMsg({ type: "error", text: "Pick your shop on the map or enter a valid latitude and longitude." });
    setSaving(true);
    try {
      await api("/api/shop/location", {
        method: "PATCH",
        body: { ...form, latitude: picked.lat, longitude: picked.lng, service_radius_km: Number(form.service_radius_km) },
      });
      setMsg({ type: "success", text: "Shop location saved. You'll now see requests near you." });
      onSaved();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
    setSaving(false);
  }

  return (
    <div className="card p-5">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-3 text-left">
        <div className="flex items-center gap-3">
          <span className={`rounded-xl p-2.5 ${hasLoc ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
            <MapPin className="h-5 w-5" />
          </span>
          <div>
            <p className="font-semibold text-slate-900">Shop location</p>
            <p className="text-sm text-slate-500">
              {hasLoc
                ? `${shop.address || shop.city || "Location"} · serving ${shop.service_radius_km ?? DEFAULT_SERVICE_RADIUS_KM} km${shop.location_is_demo ? " · demo location" : ""}`
                : "Set your location to receive nearby buying requests."}
            </p>
          </div>
        </div>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <p className="text-xs text-slate-500">Click your shop&apos;s position on the map, use your current location, or type the coordinates.</p>
          <NearbyMap shops={[]} picked={picked} onPick={setPoint} className="h-64" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="lat">Latitude</label>
              <input id="lat" inputMode="decimal" className="input" value={form.latitude}
                onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} placeholder="31.5686" />
            </div>
            <div>
              <label className="label" htmlFor="lng">Longitude</label>
              <input id="lng" inputMode="decimal" className="input" value={form.longitude}
                onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} placeholder="74.3175" />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="addr">Address</label>
              <input id="addr" className="input" value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} placeholder="Hall Road, Shop 12" />
            </div>
            <div>
              <label className="label" htmlFor="scity">City</label>
              <select id="scity" className="input" value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}>
                {CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="srad">Service radius</label>
              <select id="srad" className="input" value={form.service_radius_km}
                onChange={(e) => setForm((f) => ({ ...f, service_radius_km: e.target.value }))}>
                {SERVICE_RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
              </select>
            </div>
          </div>
          {msg && <Alert type={msg.type}>{msg.text}</Alert>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={useGps} disabled={locating} className="btn-secondary">
              {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />} Use my current location
            </button>
            <button type="button" onClick={save} disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save location"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
