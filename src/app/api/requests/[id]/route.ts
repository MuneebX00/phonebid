import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async (_req: Request, ctx: RouteContext<"/api/requests/[id]">) => {
  const user = await requireRole("customer", "shop", "admin");
  const { id } = await ctx.params;
  const db = readDb();
  const r = db.requests.find((x) => x.id === id);
  if (!r) throw new HttpError(404, "Request not found.");
  // No customer contact info is included here.
  const request = { ...r, phones: db.phones.find((p) => p.id === r.phone_id) ?? null };

  if (user.role === "shop") {
    const shop = db.shops.find((s) => s.owner_id === user.id);
    const myOffer = shop ? db.offers.find((o) => o.request_id === id && o.shop_id === shop.id) ?? null : null;
    return Response.json({ request, myOffer });
  }
  if (user.role === "customer" && r.customer_id !== user.id) throw new HttpError(403, "Not your request.");
  const offers = db.offers
    .filter((o) => o.request_id === id)
    .map((o) => {
      const s = db.shops.find((x) => x.id === o.shop_id);
      return { ...o, shops: s ? { shop_name: s.shop_name, city: s.city, rating: s.rating } : null };
    });
  const deal = db.deals.find((d) => d.request_id === id) ?? null;
  return Response.json({ request, offers, deal });
});
