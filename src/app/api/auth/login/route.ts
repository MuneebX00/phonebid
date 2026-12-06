import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { COOKIE, HttpError, body, cookieOptions, cookieValue, handle } from "@/lib/auth";
import { publicUser, readDb } from "@/lib/db";

export const POST = handle(async (req: Request) => {
  const b = await body<{ email?: string; password?: string }>(req);
  const email = (b.email ?? "").trim().toLowerCase();
  const user = readDb().users.find((u) => u.email === email);
  if (!user || !(await bcrypt.compare(b.password ?? "", user.password_hash))) {
    throw new HttpError(401, "Wrong email or password.");
  }
  const res = NextResponse.json({ user: publicUser(user) });
  res.cookies.set(COOKIE, cookieValue(user.id), cookieOptions);
  return res;
});
