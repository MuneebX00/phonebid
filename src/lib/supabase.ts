import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Placeholders keep `next build` from crashing when env vars are not set yet.
const directUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

/** Same-origin path that next.config.ts rewrites to the Supabase project URL. */
export const SUPABASE_PROXY_PATH = "/supabase";

// Proxy is on for production builds, off for `next dev`.
// Override with NEXT_PUBLIC_SUPABASE_PROXY=true|false.
const proxyFlag = process.env.NEXT_PUBLIC_SUPABASE_PROXY;
const useProxy = proxyFlag ? proxyFlag === "true" : process.env.NODE_ENV === "production";

// Keep the session key tied to the real project ref, not the app's hostname,
// so sessions stay the same with or without the proxy.
const storageKey = `sb-${new URL(directUrl).hostname.split(".")[0]}-auth-token`;

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (!client) {
    const url =
      useProxy && typeof window !== "undefined"
        ? `${window.location.origin}${SUPABASE_PROXY_PATH}`
        : directUrl;
    client = createBrowserClient(url, key, { auth: { storageKey } });
  }
  return client;
}

export const supabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
);
