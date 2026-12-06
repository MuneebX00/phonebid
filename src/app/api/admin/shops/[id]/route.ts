import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { notify, updateDb } from "@/lib/db";

export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/admin/shops/[id]">) => {
  await requireRole("admin");
  const { id } = await ctx.params;
  const { status } = await body<{ status?: string }>(req);
  if (status !== "approved" && status !== "rejected") throw new HttpError(400, "Status must be approved or rejected.");
  updateDb((db) => {
    const shop = db.shops.find((s) => s.id === id);
    if (!shop) throw new HttpError(404, "Shop not found.");
    if (shop.status !== status) {
      shop.status = status;
      notify(db, shop.owner_id, `Shop ${status}`, `Your shop "${shop.shop_name}" is now ${status}.`);
    }
  });
  return Response.json({ ok: true });
});
