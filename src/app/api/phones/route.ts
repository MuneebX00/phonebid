import { handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  await requireRole();
  const phones = [...readDb().phones].sort((a, b) => a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model));
  return Response.json({ phones });
});
