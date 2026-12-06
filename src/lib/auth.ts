import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { readDb, type UserRow } from "./db";
import type { Role } from "./types";

export const COOKIE = "uid";
const SECRET = process.env.AUTH_SECRET || "phonebid-demo-secret-change-me";

const sign = (id: string) => createHmac("sha256", SECRET).update(id).digest("hex");

/** Cookie value is "<userId>.<hmac>" so it can't be forged by editing the id. */
export const cookieValue = (id: string) => `${id}.${sign(id)}`;

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 7,
};

export async function getUser(): Promise<UserRow | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [id, mac] = raw.split(".");
  if (!id || !mac) return null;
  const a = Buffer.from(mac);
  const b = Buffer.from(sign(id));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return readDb().users.find((u) => u.id === id) ?? null;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function requireRole(...roles: Role[]): Promise<UserRow> {
  const user = await getUser();
  if (!user) throw new HttpError(401, "Please log in.");
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, "Not allowed.");
  return user;
}

/** Wraps a route handler: turns HttpError into JSON { error } with its status. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    await connection(); // always dynamic: per-user data, never prerendered
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return Response.json({ error: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "Something went wrong." }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new HttpError(400, "Invalid request body.");
  }
}
