import { handle, requireRole } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const GET = handle(async () => {
  const user = await requireRole();
  const mine = readDb().notifications.filter((n) => n.user_id === user.id);
  const items = [...mine].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 10);
  return Response.json({ items, unread: mine.filter((n) => !n.is_read).length });
});
