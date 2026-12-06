import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { now, persistAll, updateDb } from "@/lib/db";
import { CITIES } from "@/lib/labels";
import { SERVICE_RADII, validCoords } from "@/lib/geo";

interface LocationBody {
  latitude?: unknown; longitude?: unknown; address?: string; city?: string; service_radius_km?: unknown;
}

/** A shop owner updates THEIR OWN shop's location (shop resolved from the session, never from the body). */
export const PATCH = handle(async (req: Request) => {
  const user = await requireRole("shop");
  const b = await body<LocationBody>(req);
  const p = validCoords(b.latitude, b.longitude);
  if (!p) throw new HttpError(400, "Please provide a valid latitude and longitude.");
  const radius = Number(b.service_radius_km);
  if (!(SERVICE_RADII as readonly number[]).includes(radius)) throw new HttpError(400, "Invalid service radius.");
  if (!(CITIES as readonly string[]).includes(b.city ?? "")) throw new HttpError(400, "Invalid city.");
  const shop = updateDb((db) => {
    const s = db.shops.find((x) => x.owner_id === user.id);
    if (!s) throw new HttpError(404, "Shop not found.");
    s.latitude = p.lat;
    s.longitude = p.lng;
    s.city = b.city!;
    s.address = (b.address ?? "").trim().slice(0, 200) || null;
    s.service_radius_km = radius;
    s.location_updated_at = now();
    s.location_is_demo = false;
    persistAll(s); // explicit update: save every location field
    return s;
  });
  return Response.json({ shop });
});
