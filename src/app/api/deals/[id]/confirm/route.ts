import { HttpError, handle, requireRole } from "@/lib/auth";
import { notify, rs, updateDb } from "@/lib/db";

export const POST = handle(async (_req: Request, ctx: RouteContext<"/api/deals/[id]/confirm">) => {
  const user = await requireRole("shop");
  const { id } = await ctx.params;
  updateDb((db) => {
    const deal = db.deals.find((d) => d.id === id);
    const shop = db.shops.find((s) => s.owner_id === user.id);
    if (!deal || !shop || deal.shop_id !== shop.id) throw new HttpError(404, "Deal not found.");
    if (deal.status !== "awaiting_confirmation") throw new HttpError(400, "Deal already confirmed.");
    deal.status = "confirmed";
    notify(db, deal.customer_id, "Deal confirmed", `${shop.shop_name} confirmed your phone is available at ${rs(deal.agreed_price)}. Visit them to complete the purchase.`);
  });
  return Response.json({ ok: true });
});
