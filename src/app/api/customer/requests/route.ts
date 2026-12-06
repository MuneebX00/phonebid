import { handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  const user = await requireRole("customer");
  const db = readDb();
  const requests = db.requests
    .filter((r) => r.customer_id === user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((r) => ({
      ...r,
      phones: db.phones.find((p) => p.id === r.phone_id) ?? null,
      offer_count: db.offers.filter((o) => o.request_id === r.id).length,
    }));
  const deals = db.deals.filter((d) => d.customer_id === user.id).length;
  return Response.json({ requests, deals });
});
