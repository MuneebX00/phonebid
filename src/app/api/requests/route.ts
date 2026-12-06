import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { newId, notify, now, phoneLabel, rs, updateDb } from "@/lib/db";
import { CITIES, STORAGES } from "@/lib/labels";
import { DEFAULT_RADIUS_KM, areaLabel, isAllowedRadius, matchShop, nearestCity, round3, validCoords } from "@/lib/geo";

interface NewRequest {
  phone_id?: number; storage?: string; condition?: string; pta_status?: string;
  min_warranty_months?: number; max_budget?: number; city?: string; notes?: string;
  location_mode?: string; latitude?: unknown; longitude?: unknown; search_radius_km?: number;
}

export const POST = handle(async (req: Request) => {
  const user = await requireRole("customer");
  const b = await body<NewRequest>(req);
  const budget = Math.round(Number(b.max_budget));
  const warranty = Math.round(Number(b.min_warranty_months ?? 0));
  if (!(STORAGES as readonly string[]).includes(b.storage ?? "")) throw new HttpError(400, "Invalid storage.");
  if (!["new", "used", "open_box", "any"].includes(b.condition ?? "")) throw new HttpError(400, "Invalid condition.");
  if (!["pta", "non_pta", "any"].includes(b.pta_status ?? "")) throw new HttpError(400, "Invalid PTA status.");
  if (!(CITIES as readonly string[]).includes(b.city ?? "")) throw new HttpError(400, "Invalid city.");
  if (!budget || budget < 1000) throw new HttpError(400, "Please enter a realistic budget (at least Rs. 1,000).");
  if (isNaN(warranty) || warranty < 0 || warranty > 36) throw new HttpError(400, "Warranty must be between 0 and 36 months.");

  // Location: GPS (validated coordinates + allowed radius) or manual city search.
  const mode = b.location_mode === "gps" ? "gps" : "city";
  let point: { lat: number; lng: number } | null = null;
  let radius = DEFAULT_RADIUS_KM;
  if (mode === "gps") {
    const raw = validCoords(b.latitude, b.longitude);
    if (!raw) throw new HttpError(400, "Your location could not be read. Try again or search by city.");
    // Store customer GPS at 3 decimals (~100 m): enough for distance, less precise personal data.
    point = { lat: round3(raw.lat), lng: round3(raw.lng) };
    radius = Number(b.search_radius_km ?? DEFAULT_RADIUS_KM);
    if (!isAllowedRadius(radius)) throw new HttpError(400, "Radius must be 5, 10, 15 or 25 km.");
  }

  const result = updateDb((db) => {
    if (!db.phones.some((p) => p.id === Number(b.phone_id))) throw new HttpError(400, "Please choose a phone model.");
    const r = {
      id: newId(), customer_id: user.id, phone_id: Number(b.phone_id), storage: b.storage!,
      condition: b.condition as "new", pta_status: b.pta_status as "pta", min_warranty_months: warranty,
      max_budget: budget,
      city: point ? nearestCity(point)?.city ?? b.city! : b.city!,
      notes: (b.notes ?? "").trim() || null, status: "active" as const, created_at: now(),
      location_mode: mode as "gps" | "city",
      latitude: point?.lat ?? null,
      longitude: point?.lng ?? null,
      search_radius_km: radius,
      area_label: point ? areaLabel(point) : b.city!,
    };
    db.requests.push(r);
    // Notify only the approved shops this request actually reaches.
    const reached = db.shops.filter((s) => matchShop(s, r).ok);
    const msg = `New buying request: ${phoneLabel(db, r.phone_id)} ${r.storage}, budget ${rs(budget)}, ${r.area_label}`;
    reached.forEach((s) => notify(db, s.owner_id, "New nearby request", msg));
    return { id: r.id, reached: reached.length };
  });
  return Response.json(result);
});
