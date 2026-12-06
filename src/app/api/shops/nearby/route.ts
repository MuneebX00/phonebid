import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { CITIES } from "@/lib/labels";
import { DEFAULT_RADIUS_KM, isAllowedRadius, matchShop, roundKm, validCoords } from "@/lib/geo";

/**
 * Customer preview: approved shops a request would reach.
 * ?lat=&lng=&radius=  (GPS)   or   ?city=  (manual city search)
 */
export const GET = handle(async (req: Request) => {
  await requireRole("customer");
  const q = new URL(req.url).searchParams;
  const city = q.get("city");
  const radius = Number(q.get("radius") ?? DEFAULT_RADIUS_KM);
  let virtual;
  if (city) {
    if (!(CITIES as readonly string[]).includes(city)) throw new HttpError(400, "Unknown city.");
    virtual = { city, location_mode: "city" };
  } else {
    const p = validCoords(q.get("lat"), q.get("lng"));
    if (!p) throw new HttpError(400, "Invalid coordinates.");
    if (!isAllowedRadius(radius)) throw new HttpError(400, "Radius must be 5, 10, 15 or 25 km.");
    virtual = { city: "", location_mode: "gps", latitude: p.lat, longitude: p.lng, search_radius_km: radius };
  }
  const shops = readDb()
    .shops.map((s) => ({ s, m: matchShop(s, virtual) }))
    .filter(({ m }) => m.ok)
    .map(({ s, m }) => ({
      id: s.id, shop_name: s.shop_name, city: s.city, address: s.address, rating: s.rating,
      latitude: s.latitude ?? null, longitude: s.longitude ?? null, location_is_demo: !!s.location_is_demo,
      distance_km: m.distanceKm === null ? null : roundKm(m.distanceKm),
    }))
    .sort((a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || b.rating - a.rating);
  return Response.json({ shops });
});
