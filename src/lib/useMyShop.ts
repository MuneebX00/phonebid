"use client";

import { useAuth } from "./session";

/** The logged-in shop owner's shop, loaded by /api/auth/me. */
export function useMyShop(userId: string | undefined) {
  const { shop, loading, refresh } = useAuth();
  return { shop: userId ? shop : null, loading, reload: refresh };
}
