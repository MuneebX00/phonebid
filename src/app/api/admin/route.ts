import { handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  await requireRole("admin");
  const db = readDb();
  const counts = {
    users: db.users.length,
    pending: db.shops.filter((s) => s.status === "pending").length,
    approved: db.shops.filter((s) => s.status === "approved").length,
    requests: db.requests.length,
    offers: db.offers.length,
    deals: db.deals.length,
  };
  const name = (id: string) => db.users.find((u) => u.id === id);
  const shops = [...db.shops]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((s) => ({ ...s, profiles: name(s.owner_id) ? { full_name: name(s.owner_id)!.full_name, phone: name(s.owner_id)!.phone } : null }));
  const requests = [...db.requests]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .slice(0, 10)
    .map((r) => ({
      ...r,
      phones: db.phones.find((p) => p.id === r.phone_id) ?? null,
      profiles: name(r.customer_id) ? { full_name: name(r.customer_id)!.full_name } : null,
    }));
  return Response.json({ counts, shops, requests });
});
