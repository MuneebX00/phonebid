import { HttpError, handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  const user = await requireRole("shop");
  const db = readDb();
  const shop = db.shops.find((s) => s.owner_id === user.id);
  if (!shop) throw new HttpError(404, "Shop not found.");
  const offers = db.offers
    .filter((o) => o.shop_id === shop.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((o) => {
      const r = db.requests.find((x) => x.id === o.request_id);
      return { ...o, requests: r ? { ...r, phones: db.phones.find((p) => p.id === r.phone_id) ?? null } : null };
    });
  // Customer contact details only for this shop's own deals (i.e. accepted offers).
  const deals = db.deals
    .filter((d) => d.shop_id === shop.id)
    .map((d) => {
      const c = db.users.find((u) => u.id === d.customer_id);
      return { ...d, profiles: c ? { full_name: c.full_name, phone: c.phone } : null };
    });
  return Response.json({ offers, deals });
});
