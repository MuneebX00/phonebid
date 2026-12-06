import { HttpError, handle, requireRole } from "@/lib/auth";
import { newId, notify, now, rs, updateDb } from "@/lib/db";

export const POST = handle(async (_req: Request, ctx: RouteContext<"/api/offers/[id]/accept">) => {
  const user = await requireRole("customer");
  const { id } = await ctx.params;
  const dealId = updateDb((db) => {
    const offer = db.offers.find((o) => o.id === id);
    if (!offer) throw new HttpError(404, "Offer not found.");
    const r = db.requests.find((x) => x.id === offer.request_id);
    if (!r || r.customer_id !== user.id) throw new HttpError(403, "Not your request.");
    if (r.status !== "active" && r.status !== "offers_received") throw new HttpError(400, "Request already closed.");
    if (offer.status !== "pending") throw new HttpError(400, "Offer no longer available.");

    offer.status = "accepted";
    const losers = db.offers.filter((o) => o.request_id === r.id && o.id !== offer.id);
    losers.forEach((o) => { if (o.status === "pending") o.status = "rejected"; });
    r.status = "offer_accepted";
    const deal = {
      id: newId(), request_id: r.id, offer_id: offer.id, customer_id: r.customer_id, shop_id: offer.shop_id,
      agreed_price: offer.price, status: "awaiting_confirmation" as const, created_at: now(),
    };
    db.deals.push(deal);
    const owner = (shopId: string) => db.shops.find((s) => s.id === shopId)?.owner_id;
    const winner = owner(offer.shop_id);
    if (winner) notify(db, winner, "Offer accepted!", `Offer accepted! Your offer of ${rs(offer.price)} was accepted. Please confirm availability.`);
    losers.forEach((o) => {
      const u = owner(o.shop_id);
      if (u) notify(db, u, "Offer not selected", "The customer chose another shop for this request.");
    });
    return deal.id;
  });
  return Response.json({ id: dealId });
});
