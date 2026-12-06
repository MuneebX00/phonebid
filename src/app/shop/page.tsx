"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronRight, ClipboardList, Handshake, MapPin, Search, Tag, Wallet } from "lucide-react";
import { useRequireRole } from "@/lib/session";
import { useMyShop } from "@/lib/useMyShop";
import { api } from "@/lib/api";
import { CITIES, conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo } from "@/lib/labels";
import type { PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import PendingBanner from "@/components/PendingBanner";
import ShopLocationCard from "@/components/ShopLocationCard";
import { formatKm } from "@/lib/geo";
import { EmptyState, PageHeader, Spinner, StatCard } from "@/components/ui";

export default function ShopDashboard() {
  const { ready, user } = useRequireRole("shop");
  const { shop, loading: shopLoading, reload } = useMyShop(user?.id);
  const [requests, setRequests] = useState<PhoneRequest[]>([]);
  const [offeredOn, setOfferedOn] = useState<Set<string>>(new Set());
  const [stats, setStats] = useState({ offers: 0, deals: 0, value: 0 });
  const [hasLocation, setHasLocation] = useState(true);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState("all");
  const [brand, setBrand] = useState("all");

  const approved = shop?.status === "approved";

  const load = useCallback(async () => {
    if (!shop) return;
    try {
      const res = await api<{
        requests: PhoneRequest[];
        offeredOn: string[];
        hasLocation: boolean;
        stats: { offers: number; deals: number; value: number };
      }>("/api/shop/requests");
      setRequests(res.requests);
      setOfferedOn(new Set(res.offeredOn));
      setStats(res.stats);
      setHasLocation(res.hasLocation);
    } catch {
      setRequests([]);
    }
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
      <PageHeader title={shop.shop_name} subtitle={[shop.city, shop.address].filter(Boolean).join(" · ") || "Location not set"}
        action={<StatusBadge status={shop.status} />} />

      <div className="mb-6">
        <ShopLocationCard key={shop.location_updated_at ?? "none"} shop={shop} onSaved={reload} />
      </div>

      {!approved ? (
        <PendingBanner shop={shop} />
      ) : loading ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={ClipboardList} label="Nearby requests" value={requests.length} />
            <StatCard icon={Tag} label="My offers" value={stats.offers} tone="violet" />
            <StatCard icon={Handshake} label="Accepted deals" value={stats.deals} tone="emerald" />
            <StatCard icon={Wallet} label="Est. deal value" value={formatPrice(stats.value)} tone="amber" />
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Nearby requests</h2>
              <p className="text-xs text-slate-500">Customers within your {shop.service_radius_km ?? 15} km service area, closest first.</p>
            </div>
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
            {!hasLocation && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                Set your shop location above to receive requests from customers near you. Until then you only see requests posted by city.
              </div>
            )}
            {filtered.length === 0 ? (
              <EmptyState icon={Search} title={requests.length ? "No matching requests" : "No nearby requests right now"}
                text={requests.length ? "Try a different city or brand filter." : "When a customer near you posts a request, it shows up here and you get a notification. A larger service radius reaches more buyers."} />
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
                      <MapPin className="h-3 w-3" /> {r.area_label ?? r.city}
                      {r.distance_km !== null && r.distance_km !== undefined && <span className="font-semibold text-emerald-700 sm:hidden"> · {formatKm(r.distance_km)}</span>}
                      {" "}· {timeAgo(r.created_at)}
                    </p>
                  </div>
                  {r.distance_km !== null && r.distance_km !== undefined && (
                    <span className="hidden shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 sm:inline">
                      {formatKm(r.distance_km)} away
                    </span>
                  )}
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
