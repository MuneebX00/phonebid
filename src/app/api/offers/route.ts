import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { newId, notify, now, phoneLabel, rs, updateDb } from "@/lib/db";
import { matchShop } from "@/lib/geo";

interface NewOffer {
  request_id?: string; price?: number; condition?: string; pta_status?: string;
  warranty_type?: string; warranty_months?: number; notes?: string; availability?: string;
}

export const POST = handle(async (req: Request) => {
  const user = await requireRole("shop");
  const b = await body<NewOffer>(req);
  const price = Math.round(Number(b.price));
  const wtype = b.warranty_type ?? "";
  const months = wtype === "none" ? 0 : Math.round(Number(b.warranty_months ?? 0));
  if (!price || price < 1000) throw new HttpError(400, "Please enter a valid price.");
  if (!["new", "used", "open_box"].includes(b.condition ?? "")) throw new HttpError(400, "Invalid condition.");
  if (!["pta", "non_pta"].includes(b.pta_status ?? "")) throw new HttpError(400, "Invalid PTA status.");
  if (!["official", "shop", "none"].includes(wtype)) throw new HttpError(400, "Invalid warranty type.");
  if (isNaN(months) || months < 0 || months > 36) throw new HttpError(400, "Warranty must be between 0 and 36 months.");
  const availability = b.availability ?? "in_stock";
  if (!["in_stock", "1_2_days", "3_7_days"].includes(availability)) throw new HttpError(400, "Invalid availability.");

  const id = updateDb((db) => {
    const shop = db.shops.find((s) => s.owner_id === user.id);
    if (!shop || shop.status !== "approved") throw new HttpError(403, "Only approved shops can send offers.");
    const r = db.requests.find((x) => x.id === b.request_id);
    if (!r) throw new HttpError(404, "Request not found.");
    if (r.status !== "active" && r.status !== "offers_received") throw new HttpError(400, "This request is no longer accepting offers.");
    if (!matchShop(shop, r).ok) throw new HttpError(403, "This request is outside your service area.");
    if (db.offers.some((o) => o.request_id === r.id && o.shop_id === shop.id)) {
      throw new HttpError(409, "You already sent an offer on this request.");
    }
    const o = {
      id: newId(), request_id: r.id, shop_id: shop.id, price, condition: b.condition as "new",
      pta_status: b.pta_status as "pta", warranty_type: wtype as "official", warranty_months: months,
      notes: (b.notes ?? "").trim() || null, status: "pending" as const, created_at: now(),
      availability: availability as "in_stock",
    };
    db.offers.push(o);
    if (r.status === "active") r.status = "offers_received";
    notify(db, r.customer_id, "New offer received", `New offer received: ${rs(price)} for your ${phoneLabel(db, r.phone_id)}`);
    return o.id;
  });
  return Response.json({ id });
});
