"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { Building2, Crosshair, List, Loader2, MapPin, Map as MapIcon, SearchX, Store } from "lucide-react";
import { api } from "@/lib/api";
import { CITIES } from "@/lib/labels";
import { RADII, areaLabel, formatKm } from "@/lib/geo";
import { Stars } from "./ui";

const NearbyMap = dynamic(() => import("./NearbyMap"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-2xl bg-slate-100 sm:h-80" />,
});

export interface LocationValue {
  mode: "gps" | "city";
  lat: number | null;
  lng: number | null;
  radius: number;
  city: string;
}

interface NearbyShop {
  id: string;
  shop_name: string;
  city: string;
  address: string | null;
  rating: number;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  location_is_demo: boolean;
}

type GeoState = "idle" | "locating" | "granted" | "denied" | "unavailable";

export default function LocationPanel({
  value,
  onChange,
}: {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
}) {
  const [geo, setGeo] = useState<GeoState>("idle");
  const [geoMsg, setGeoMsg] = useState("");
  const [shops, setShops] = useState<NearbyShop[] | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const [error, setError] = useState("");

  // One-shot location read, only when the customer presses the button. No watchPosition / tracking.
  function locate() {
    if (!("geolocation" in navigator)) {
      setGeo("unavailable");
      setGeoMsg("Your browser doesn't support location. Choose your city instead.");
      onChange({ ...value, mode: "city" });
      return;
    }
    setGeo("locating");
    setGeoMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeo("granted");
        onChange({ ...value, mode: "gps", lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setGeo(denied ? "denied" : "unavailable");
        setGeoMsg(
          denied
            ? "Location permission was denied. You can still search by city below, or allow location in your browser settings."
            : "We couldn't read your location. Choose your city instead or try again."
        );
        onChange({ ...value, mode: "city" });
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60 * 1000 }
    );
  }

  const queryUrl = useMemo(() => {
    if (value.mode === "gps" && value.lat !== null && value.lng !== null) {
      return `/api/shops/nearby?lat=${value.lat}&lng=${value.lng}&radius=${value.radius}`;
    }
    if (value.mode === "city") return `/api/shops/nearby?city=${encodeURIComponent(value.city)}`;
    return null;
  }, [value]);

  useEffect(() => {
    if (!queryUrl) return;
    let cancelled = false;
    api<{ shops: NearbyShop[] }>(queryUrl)
      .then((r) => {
        if (cancelled) return;
        setShops(r.shops);
        setError("");
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [queryUrl]);

  const center = value.mode === "gps" && value.lat !== null && value.lng !== null ? { lat: value.lat, lng: value.lng } : null;
  const mapShops = useMemo(
    () =>
      (shops ?? [])
        .filter((s) => s.latitude !== null && s.longitude !== null)
        .map((s) => ({
          id: s.id,
          name: s.shop_name,
          lat: s.latitude!,
          lng: s.longitude!,
          subtitle: `${s.distance_km !== null ? formatKm(s.distance_km) + " away · " : ""}★ ${Number(s.rating).toFixed(1)}${s.location_is_demo ? " · demo location" : ""}`,
        })),
    [shops]
  );
  const nextRadius = RADII.find((r) => r > value.radius);
  const shown = queryUrl ? shops : null;

  return (
    <div className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-indigo-800">
          <MapPin className="h-4 w-4" /> Where are you buying?
        </p>
        <div className="flex rounded-lg bg-white p-0.5 text-xs font-semibold ring-1 ring-slate-200">
          <button type="button" onClick={() => (center ? onChange({ ...value, mode: "gps" }) : locate())}
            className={`rounded-md px-2.5 py-1 ${value.mode === "gps" ? "bg-indigo-600 text-white" : "text-slate-600"}`}>
            Near me
          </button>
          <button type="button" onClick={() => onChange({ ...value, mode: "city" })}
            className={`rounded-md px-2.5 py-1 ${value.mode === "city" ? "bg-indigo-600 text-white" : "text-slate-600"}`}>
            By city
          </button>
        </div>
      </div>

      {value.mode === "gps" ? (
        center ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-700">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-60" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-indigo-600" />
              </span>
              <span>
                <b>{areaLabel(center)}</b>
                <span className="block text-xs text-slate-500">Only distance is shared with shops, never your exact location.</span>
              </span>
            </div>
            <button type="button" onClick={locate} className="text-xs font-semibold text-indigo-600 hover:underline">
              Update location
            </button>
          </div>
        ) : (
          <div className="text-center">
            <button type="button" onClick={locate} disabled={geo === "locating"} className="btn-primary">
              {geo === "locating" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Crosshair className="h-4 w-4" />}
              {geo === "locating" ? "Finding you..." : "Use my current location"}
            </button>
            <p className="mt-2 text-xs text-slate-500">We read your location once to find shops nearby. We don&apos;t track you.</p>
          </div>
        )
      ) : (
        <div>
          {geoMsg && <p className="mb-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">{geoMsg}</p>}
          <label className="label" htmlFor="loc-city">Your city</label>
          <select id="loc-city" className="input" value={value.city} onChange={(e) => onChange({ ...value, city: e.target.value })}>
            {CITIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          {geo !== "denied" && geo !== "unavailable" && !center && (
            <button type="button" onClick={locate} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline">
              <Crosshair className="h-3.5 w-3.5" /> Use my current location instead
            </button>
          )}
        </div>
      )}

      {value.mode === "gps" && center && (
        <div>
          <p className="label">Search radius</p>
          <div className="grid grid-cols-4 gap-2">
            {RADII.map((r) => (
              <button key={r} type="button" onClick={() => onChange({ ...value, radius: r })}
                className={`rounded-xl py-2 text-sm font-semibold ring-1 transition ${
                  value.radius === r ? "bg-indigo-600 text-white ring-indigo-600" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50"
                }`}>
                {r} km
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="text-sm text-rose-600">{error}</p>}

      {shown && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-slate-800">
              {shown.length} verified shop{shown.length === 1 ? "" : "s"} {value.mode === "gps" ? `within ${value.radius} km` : `in ${value.city}`}
            </p>
            {shown.length > 0 && mapShops.length > 0 && (
              <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                <button type="button" aria-label="List view" onClick={() => setView("list")}
                  className={`rounded-md p-1.5 ${view === "list" ? "bg-slate-100 text-slate-900" : "text-slate-500"}`}>
                  <List className="h-4 w-4" />
                </button>
                <button type="button" aria-label="Map view" onClick={() => setView("map")}
                  className={`rounded-md p-1.5 ${view === "map" ? "bg-slate-100 text-slate-900" : "text-slate-500"}`}>
                  <MapIcon className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {shown.length === 0 ? (
            <div className="rounded-xl bg-white p-5 text-center ring-1 ring-slate-200">
              <SearchX className="mx-auto h-6 w-6 text-slate-400" />
              <p className="mt-2 text-sm font-medium text-slate-800">No verified shops {value.mode === "gps" ? `within ${value.radius} km` : `in ${value.city}`} yet</p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {value.mode === "gps" && nextRadius && (
                  <button type="button" className="btn-secondary py-1.5" onClick={() => onChange({ ...value, radius: nextRadius })}>
                    Expand to {nextRadius} km
                  </button>
                )}
                {value.mode === "gps" && (
                  <button type="button" className="btn-secondary py-1.5" onClick={() => onChange({ ...value, mode: "city" })}>
                    <Building2 className="h-4 w-4" /> Search by city
                  </button>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">You can still post; shops that join later will see it.</p>
            </div>
          ) : view === "map" ? (
            <NearbyMap center={center} radiusKm={center ? value.radius : undefined} shops={mapShops} />
          ) : (
            <ul className="space-y-2">
              {shown.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200">
                  <span className="rounded-lg bg-indigo-50 p-2 text-indigo-600"><Store className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">{s.shop_name}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <Stars rating={s.rating} />
                      <span className="truncate">{s.address || s.city}</span>
                      {s.location_is_demo && <span className="rounded bg-slate-100 px-1.5 text-[10px] font-medium uppercase text-slate-500">demo location</span>}
                    </div>
                  </div>
                  {s.distance_km !== null && (
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{formatKm(s.distance_km)}</span>
                  )}
                </li>
              ))}
              {shown.length > 6 && <li className="text-center text-xs text-slate-500">+{shown.length - 6} more</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
