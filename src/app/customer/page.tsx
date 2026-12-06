"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, ClipboardList, Handshake, MapPin, Plus, Tag } from "lucide-react";
import { useRequireRole } from "@/lib/session";
import { api } from "@/lib/api";
import { conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo } from "@/lib/labels";
import type { PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import { Alert, EmptyState, PageHeader, Spinner, StatCard } from "@/components/ui";

type Row = PhoneRequest & { offer_count: number };

export default function CustomerDashboard() {
  const { ready, user, profile } = useRequireRole("customer");
  const [rows, setRows] = useState<Row[]>([]);
  const [deals, setDeals] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const res = await api<{ requests: Row[]; deals: number }>("/api/customer/requests");
      setRows(res.requests);
      setDeals(res.deals);
    } catch (err) {
      setError((err as Error).message);
    }
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, load]);

  if (!ready || loading) return <Spinner />;

  const active = rows.filter((r) => r.status === "active" || r.status === "offers_received").length;
  const offerTotal = rows.reduce((s, r) => s + (r.offer_count), 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <PageHeader
        title={`Hi${profile?.full_name ? ", " + profile.full_name.split(" ")[0] : ""} 👋`}
        subtitle="Post what you want and let shops compete for you."
        action={<Link href="/customer/new" className="btn-primary"><Plus className="h-4 w-4" /> Post a request</Link>}
      />

      <div className="grid grid-cols-3 gap-3">
        <StatCard icon={ClipboardList} label="Active requests" value={active} />
        <StatCard icon={Tag} label="Offers received" value={offerTotal} tone="violet" />
        <StatCard icon={Handshake} label="Deals" value={deals} tone="emerald" />
      </div>

      <h2 className="mb-3 mt-8 text-lg font-semibold text-slate-900">My requests</h2>
      {error && <div className="mb-3"><Alert type="error">{error}</Alert></div>}
      {rows.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No requests yet"
          text="Post your first buying request and verified shops will send you offers."
          action={<Link href="/customer/new" className="btn-primary"><Plus className="h-4 w-4" /> Post a request</Link>} />
      ) : (
        <div className="space-y-3">
          {rows.map((r) => {
            const n = r.offer_count;
            return (
              <Link key={r.id} href={`/customer/requests/${r.id}`}
                className="card flex items-center gap-4 p-4 transition hover:border-indigo-200 hover:shadow-md">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">{phoneName(r.phones)} · {r.storage}</p>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="mt-1 text-sm text-slate-500">
                    {conditionLabel(r.condition)} · {ptaLabel(r.pta_status)} · Budget {formatPrice(r.max_budget)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                    <MapPin className="h-3 w-3" /> {r.city} · {timeAgo(r.created_at)}
                  </p>
                </div>
                <div className="text-center">
                  <p className={`text-xl font-bold ${n ? "text-indigo-600" : "text-slate-300"}`}>{n}</p>
                  <p className="text-xs text-slate-500">offer{n === 1 ? "" : "s"}</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
