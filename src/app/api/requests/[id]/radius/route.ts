import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { notify, phoneLabel, rs, updateDb } from "@/lib/db";
import { isAllowedRadius, matchShop } from "@/lib/geo";

/** Customer widens the search radius of their own open GPS request; newly reached shops are notified. */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/requests/[id]/radius">) => {
  const user = await requireRole("customer");
  const { id } = await ctx.params;
  const { search_radius_km } = await body<{ search_radius_km?: number }>(req);
  const radius = Number(search_radius_km);
  if (!isAllowedRadius(radius)) throw new HttpError(400, "Radius must be 5, 10, 15 or 25 km.");
  const reached = updateDb((db) => {
    const r = db.requests.find((x) => x.id === id);
    if (!r || r.customer_id !== user.id) throw new HttpError(404, "Request not found.");
    if (r.location_mode !== "gps") throw new HttpError(400, "This request uses city search.");
    if (r.status !== "active" && r.status !== "offers_received") throw new HttpError(400, "Request is closed.");
    if (radius <= (r.search_radius_km ?? 0)) throw new HttpError(400, "Choose a larger radius.");
    const before = new Set(db.shops.filter((s) => matchShop(s, r).ok).map((s) => s.id));
    r.search_radius_km = radius;
    const added = db.shops.filter((s) => !before.has(s.id) && matchShop(s, r).ok);
    const msg = `New buying request: ${phoneLabel(db, r.phone_id)} ${r.storage}, budget ${rs(r.max_budget)}, ${r.area_label ?? r.city}`;
    added.forEach((s) => notify(db, s.owner_id, "New nearby request", msg));
    return db.shops.filter((s) => matchShop(s, r).ok).length;
  });
  return Response.json({ ok: true, reached });
});
