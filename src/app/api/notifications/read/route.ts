import { handle, requireRole } from "@/lib/auth";
import { updateDb } from "@/lib/db";

export const POST = handle(async () => {
  const user = await requireRole();
  updateDb((db) => db.notifications.forEach((n) => { if (n.user_id === user.id) n.is_read = true; }));
  return Response.json({ ok: true });
});
