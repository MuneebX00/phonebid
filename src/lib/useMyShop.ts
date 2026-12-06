"use client";

import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase";
import type { Shop } from "./types";

export function useMyShop(userId: string | undefined) {
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data } = await getSupabase().from("shops").select("*").eq("owner_id", userId).maybeSingle();
    setShop((data as Shop) ?? null);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  return { shop, loading, reload: load };
}
