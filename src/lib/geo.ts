// Location helpers shared by the API (eligibility) and the UI (labels, radius options).

export const RADII = [5, 10, 15, 25] as const;
export const DEFAULT_RADIUS_KM = 10;
export const DEFAULT_SERVICE_RADIUS_KM = 15;
export const SERVICE_RADII = [5, 10, 15, 25, 50] as const;

/** Approximate city-centre points, used only to label "Near <city>" without a geocoding service. */
export const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  Lahore: { lat: 31.5204, lng: 74.3587 },
  Karachi: { lat: 24.8607, lng: 67.0011 },
  Islamabad: { lat: 33.6844, lng: 73.0479 },
  Rawalpindi: { lat: 33.5651, lng: 73.0169 },
  Faisalabad: { lat: 31.4504, lng: 73.135 },
  Multan: { lat: 30.1575, lng: 71.5249 },
  Peshawar: { lat: 34.0151, lng: 71.5249 },
};

export interface LatLng {
  lat: number;
  lng: number;
}

/** Returns validated coordinates, or null if either value is missing or out of range. */
export function validCoords(lat: unknown, lng: unknown): LatLng | null {
  if (lat === null || lat === undefined || lat === "" || lng === null || lng === undefined || lng === "") return null;
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a < -90 || a > 90 || b < -180 || b > 180) return null;
  if (a === 0 && b === 0) return null; // "null island": almost always a bad reading
  return { lat: a, lng: b };
}

/** Great-circle distance in km (Haversine). */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const roundKm = (km: number) => Math.round(km * 10) / 10;

/** 3 decimal places (~110 m): precision used when storing customer coordinates. */
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

export function formatKm(km: number | null | undefined) {
  if (km === null || km === undefined) return "";
  return km < 1 ? `${Math.max(100, Math.round((km * 1000) / 100) * 100)} m` : `${roundKm(km)} km`;
}

/** Nearest known city within 60 km, for a human-readable area label. */
export function nearestCity(p: LatLng): { city: string; km: number } | null {
  let best: { city: string; km: number } | null = null;
  for (const [city, c] of Object.entries(CITY_CENTERS)) {
    const km = haversineKm(p, c);
    if (!best || km < best.km) best = { city, km };
  }
  return best && best.km <= 60 ? best : null;
}

export function areaLabel(p: LatLng) {
  const n = nearestCity(p);
  if (!n) return `${p.lat.toFixed(3)}, ${p.lng.toFixed(3)}`;
  return n.km < 3 ? `Central ${n.city}` : `${n.city} (${roundKm(n.km)} km from centre)`;
}

export const isAllowedRadius = (r: number) => (RADII as readonly number[]).includes(r);

interface ShopLoc {
  status: string;
  city: string | null;
  latitude?: number | null;
  longitude?: number | null;
  service_radius_km?: number;
}
interface RequestLoc {
  city: string;
  location_mode?: string;
  latitude?: number | null;
  longitude?: number | null;
  search_radius_km?: number;
}

/**
 * Can this shop see / bid on this request?
 * - Only approved shops.
 * - GPS requests: the shop needs a valid location, and the distance must be within BOTH the
 *   customer's search radius and the shop's own service radius.
 * - City requests (or old requests without coordinates): same city.
 * Returns { ok, distanceKm } where distanceKm is null for city matches.
 */
export function matchShop(shop: ShopLoc, req: RequestLoc): { ok: boolean; distanceKm: number | null } {
  if (shop.status !== "approved") return { ok: false, distanceKm: null };
  const reqPoint = req.location_mode === "gps" ? validCoords(req.latitude, req.longitude) : null;
  if (!reqPoint) return { ok: shop.city === req.city, distanceKm: null };
  const shopPoint = validCoords(shop.latitude, shop.longitude);
  if (!shopPoint) return { ok: false, distanceKm: null };
  const d = haversineKm(reqPoint, shopPoint);
  const limit = Math.min(req.search_radius_km ?? DEFAULT_RADIUS_KM, shop.service_radius_km ?? DEFAULT_SERVICE_RADIUS_KM);
  return { ok: d <= limit, distanceKm: d };
}
