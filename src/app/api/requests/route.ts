import { HttpError, body, handle, requireRole } from "@/lib/auth";
import { newId, notify, now, phoneLabel, rs, updateDb } from "@/lib/db";
import { CITIES, STORAGES } from "@/lib/labels";

interface NewRequest {
  phone_id?: number; storage?: string; condition?: string; pta_status?: string;
  min_warranty_months?: number; max_budget?: number; city?: string; notes?: string;
}

export const POST = handle(async (req: Request) => {
  const user = await requireRole("customer");
  const b = await body<NewRequest>(req);
  const budget = Math.round(Number(b.max_budget));
  const warranty = Math.round(Number(b.min_warranty_months ?? 0));
  if (!(STORAGES as readonly string[]).includes(b.storage ?? "")) throw new HttpError(400, "Invalid storage.");
  if (!["new", "used", "open_box", "any"].includes(b.condition ?? "")) throw new HttpError(400, "Invalid condition.");
  if (!["pta", "non_pta", "any"].includes(b.pta_status ?? "")) throw new HttpError(400, "Invalid PTA status.");
  if (!(CITIES as readonly string[]).includes(b.city ?? "")) throw new HttpError(400, "Invalid city.");
  if (!budget || budget < 1000) throw new HttpError(400, "Please enter a realistic budget (at least Rs. 1,000).");
  if (isNaN(warranty) || warranty < 0 || warranty > 36) throw new HttpError(400, "Warranty must be between 0 and 36 months.");

  const id = updateDb((db) => {
    if (!db.phones.some((p) => p.id === Number(b.phone_id))) throw new HttpError(400, "Please choose a phone model.");
    const r = {
      id: newId(), customer_id: user.id, phone_id: Number(b.phone_id), storage: b.storage!,
      condition: b.condition as "new", pta_status: b.pta_status as "pta", min_warranty_months: warranty,
      max_budget: budget, city: b.city!, notes: (b.notes ?? "").trim() || null, status: "active" as const, created_at: now(),
    };
    db.requests.push(r);
    const msg = `New buying request: ${phoneLabel(db, r.phone_id)} ${r.storage}, budget ${rs(budget)}, ${r.city}`;
    db.shops.filter((s) => s.status === "approved").forEach((s) => notify(db, s.owner_id, "New buying request", msg));
    return r.id;
  });
  return Response.json({ id });
});
