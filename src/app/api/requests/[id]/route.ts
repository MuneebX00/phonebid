import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { matchShop, roundKm, validCoords, haversineKm } from "@/lib/geo";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/requests/[id]">) => {
  const user = await requireRole("customer", "shop", "admin");
  const { id } = await ctx.params;
  const db = readDb();
  const r = db.requests.find((x) => x.id === id);
  if (!r) throw new HttpError(404, "Request not found.");
  const phones = db.phones.find((p) => p.id === r.phone_id) ?? null;

  if (user.role === "shop") {
    const shop = db.shops.find((s) => s.owner_id === user.id);
    if (!shop) throw new HttpError(404, "Shop not found.");
    const myOffer = db.offers.find((o) => o.request_id === id && o.shop_id === shop.id) ?? null;
    const m = matchShop(shop, r);
    // Shops only see requests in their area (or ones they already bid on).
    if (!m.ok && !myOffer) throw new HttpError(403, "This request is outside your service area.");
    // Never send the customer's id or coordinates to a shop: only area + rounded distance.
    const { customer_id: _c, latitude: _la, longitude: _lo, ...safe } = r;
    void _c; void _la; void _lo;
    return Response.json({
      request: { ...safe, phones, distance_km: m.distanceKm === null ? null : roundKm(m.distanceKm) },
      myOffer,
    });
  }

  if (user.role === "customer" && r.customer_id !== user.id) throw new HttpError(403, "Not your request.");
  const reqPoint = r.location_mode === "gps" ? validCoords(r.latitude, r.longitude) : null;
  const offers = db.offers
    .filter((o) => o.request_id === id)
    .map((o) => {
      const s = db.shops.find((x) => x.id === o.shop_id);
      const sp = s ? validCoords(s.latitude, s.longitude) : null;
      return {
        ...o,
        shops: s
          ? {
              shop_name: s.shop_name, city: s.city, rating: s.rating,
              latitude: sp?.lat ?? null, longitude: sp?.lng ?? null, location_is_demo: !!s.location_is_demo,
              distance_km: reqPoint && sp ? roundKm(haversineKm(reqPoint, sp)) : null,
            }
          : null,
      };
    });
  const deal = db.deals.find((d) => d.request_id === id) ?? null;
  const reach = db.shops.filter((s) => matchShop(s, r).ok).length;
  return Response.json({ request: { ...r, phones }, offers, deal, reach });
});
