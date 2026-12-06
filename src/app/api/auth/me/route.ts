import { getUser, handle } from "@/lib/auth";
import { publicUser, readDb } from "@/lib/db";

export const GET = handle(async () => {
  const user = await getUser();
  if (!user) return Response.json({ user: null, shop: null });
  const shop = user.role === "shop" ? readDb().shops.find((s) => s.owner_id === user.id) ?? null : null;
  return Response.json({ user: publicUser(user), shop });
});
