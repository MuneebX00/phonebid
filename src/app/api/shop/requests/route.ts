import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  const user = await requireRole("shop");
  const db = readDb();
  const shop = db.shops.find((s) => s.owner_id === user.id);
  if (!shop) throw new HttpError(404, "Shop not found.");
  if (shop.status !== "approved") throw new HttpError(403, "Your shop is not approved yet.");
  const requests = db.requests
    .filter((r) => r.status === "active" || r.status === "offers_received")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => ({ ...r, phones: db.phones.find((p) => p.id === r.phone_id) ?? null }));
  const mine = db.offers.filter((o) => o.shop_id === shop.id);
  const deals = db.deals.filter((d) => d.shop_id === shop.id);
  return Response.json({
    requests,
    offeredOn: mine.map((o) => o.request_id),
    stats: { offers: mine.length, deals: deals.length, value: deals.reduce((s, d) => s + d.agreed_price, 0) },
  });
});
