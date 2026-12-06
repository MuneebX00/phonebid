"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, Handshake, MapPin, Search, Tag, Wallet } from "lucide-react";
import { useRequireRole } from "@/lib/auth";
import { useMyShop } from "@/lib/useMyShop";
import { getSupabase } from "@/lib/supabase";
import { CITIES, conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo } from "@/lib/labels";
import type { PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import PendingBanner from "@/components/PendingBanner";
import { EmptyState, PageHeader, Spinner, StatCard } from "@/components/ui";

export default function ShopDashboard() {
  const { ready, user } = useRequireRole("shop");
  const { shop, loading: shopLoading } = useMyShop(user?.id);
  const [requests, setRequests] = useState<PhoneRequest[]>([]);
  const [offeredOn, setOfferedOn] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState({ offers: 0, deals: 0, value: 0 });
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState("all");
  const [brand, setBrand] = useState("all");

  const approved = shop?.status === "approved";

  const load = useCallback(async () => {
    if (!shop) return;
    const sb = getSupabase();
    const [reqs, offers, deals] = await Promise.all([
      sb.from("requests").select("*, phones(*)").in("status", ["active", "offers_received"]).order("created_at", { ascending: false }),
      sb.from("offers").select("request_id").eq("shop_id", shop.id),
      sb.from("deals").select("agreed_price").eq("shop_id", shop.id),
    ]);
    setRequests((reqs.data as PhoneRequest[]) ?? []);
    setOfferedOn(new Set((offers.data ?? []).map((o: { request_id: string }) => o.request_id)));
    const dealRows = (deals.data ?? []) as { agreed_price: number }[];
    setStats({
      offers: offers.data?.length ?? 0,
      deals: dealRows.length,
      value: dealRows.reduce((s, d) => s + d.agreed_price, 0),
    });
    setLoading(false);
  }, [shop]);

  useEffect(() => {
    if (!ready || !approved) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, approved, load]);

  const brands = useMemo(
    () => Array.from(new Set(requests.map((r) => r.phones?.brand).filter(Boolean) as string[])).sort(),
    [requests]
  );
  const filtered = requests.filter(
    (r) => (city === "all" || r.city === city) && (brand === "all" || r.phones?.brand === brand)
  );

  if (!ready || shopLoading) return <Spinner />;
  if (!shop) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <EmptyState title="Shop not found" text="Your account has no shop record. Please sign up again as a shop." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader title={shop.shop_name} subtitle={`${shop.city}${shop.address ? " · " + shop.address : ""}`}
        action={<StatusBadge status={shop.status} />} />

      {!approved ? (
        <PendingBanner shop={shop} />
      ) : loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={ClipboardList} label="Open requests" value={requests.length} />
            <StatCard icon={Tag} label="My offers" value={stats.offers} tone="violet" />
            <StatCard icon={Handshake} label="Accepted deals" value={stats.deals} tone="emerald" />
            <StatCard icon={Wallet} label="Est. deal value" value={formatPrice(stats.value)} tone="amber" />
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-lg font-semibold text-slate-900">Open buying requests</h2>
            <div className="flex gap-2">
              <select className="input py-2" value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city">
                <option value="all">All cities</option>
                {CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <select className="input py-2" value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Filter by brand">
                <option value="all">All brands</option>
                {brands.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {filtered.length === 0 ? (
              <EmptyState icon={Search} title="No matching requests"
                text={requests.length ? "Try a different city or brand filter." : "New buying requests will appear here. You'll get a notification too."} />
            ) : (
              filtered.map((r) => (
                <Link key={r.id} href={`/shop/requests/${r.id}`}
                  className="card flex items-center gap-4 p-4 transition hover:border-indigo-200 hover:shadow-md">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-slate-900">{phoneName(r.phones)} · {r.storage}</p>
                      {offeredOn.has(r.id) && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20">Offer sent</span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-500">
                      {conditionLabel(r.condition)} · {ptaLabel(r.pta_status)}
                      {r.min_warranty_months > 0 ? ` · ${r.min_warranty_months}+ mo warranty` : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                      <MapPin className="h-3 w-3" /> {r.city} · {timeAgo(r.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Budget</p>
                    <p className="font-bold text-slate-900">{formatPrice(r.max_budget)}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                </Link>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}
