import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { COOKIE, HttpError, body, cookieOptions, cookieValue, handle } from "@/lib/auth";
import { EMPTY_SHOP_LOCATION, newId, now, publicUser, updateDb } from "@/lib/db";
import { CITIES } from "@/lib/labels";

interface SignupBody {
  role?: string; full_name?: string; phone?: string; email?: string; password?: string;
  shop_name?: string; city?: string; address?: string;
}

export const POST = handle(async (req: Request) => {
  const b = await body<SignupBody>(req);
  const role = b.role === "shop" ? "shop" : "customer"; // never admin
  const email = (b.email ?? "").trim().toLowerCase();
  const full_name = (b.full_name ?? "").trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, "Please enter a valid email.");
  if (full_name.length < 2) throw new HttpError(400, "Please enter your full name.");
  if ((b.password ?? "").length < 6) throw new HttpError(400, "Password must be at least 6 characters.");
  if (role === "shop" && (b.shop_name ?? "").trim().length < 2) throw new HttpError(400, "Please enter your shop name.");
  const password_hash = await bcrypt.hash(b.password!, 10);

  const user = updateDb((db) => {
    if (db.users.some((u) => u.email === email)) throw new HttpError(409, "An account with this email already exists.");
    const u = {
      id: newId(), full_name, phone: (b.phone ?? "").trim() || null, email, password_hash, role, created_at: now(),
    } as const;
    db.users.push({ ...u });
    if (role === "shop") {
      // Every new shop carries all location fields and starts WITHOUT coordinates.
      // City/address keep what the shop typed at signup (validated), otherwise null.
      db.shops.push({
        id: newId(), owner_id: u.id, shop_name: b.shop_name!.trim(),
        city: (CITIES as readonly string[]).includes(b.city ?? "") ? b.city! : null,
        address: (b.address ?? "").trim().slice(0, 200) || null,
        status: "pending", rating: 4.0, created_at: now(),
        ...EMPTY_SHOP_LOCATION,
      });
    }
    return u;
  });

  const res = NextResponse.json({ user: publicUser({ ...user }) });
  res.cookies.set(COOKIE, cookieValue(user.id), cookieOptions);
  return res;
});
