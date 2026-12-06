import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { matchShop, roundKm, validCoords } from "@/lib/geo";

/** Open requests that reach this shop (by distance, or same city for city-search requests). */
export const GET = handle(async () => {
  const user = await requireRole("shop");
  const db = readDb();
  const shop = db.shops.find((s) => s.owner_id === user.id);
  if (!shop) throw new HttpError(404, "Shop not found.");
  if (shop.status !== "approved") throw new HttpError(403, "Your shop is not approved yet.");
  const requests = db.requests
    .filter((r) => r.status === "active" || r.status === "offers_received")
    .map((r) => ({ r, m: matchShop(shop, r) }))
    .filter(({ m }) => m.ok)
    .map(({ r, m }) => {
      const { customer_id: _c, latitude: _la, longitude: _lo, ...safe } = r;
      void _c; void _la; void _lo;
      return {
        ...safe,
        phones: db.phones.find((p) => p.id === r.phone_id) ?? null,
        distance_km: m.distanceKm === null ? null : roundKm(m.distanceKm),
      };
    })
    .sort((a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || b.created_at.localeCompare(a.created_at));
  const mine = db.offers.filter((o) => o.shop_id === shop.id);
  const deals = db.deals.filter((d) => d.shop_id === shop.id);
  return Response.json({
    requests,
    offeredOn: mine.map((o) => o.request_id),
    hasLocation: !!validCoords(shop.latitude, shop.longitude),
    stats: { offers: mine.length, deals: deals.length, value: deals.reduce((s, d) => s + d.agreed_price, 0) },
  });
});
