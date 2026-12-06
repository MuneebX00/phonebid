"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardList, Handshake, Store, Tag, Users, X, Clock } from "lucide-react";
import { useRequireRole } from "@/lib/session";
import { api } from "@/lib/api";
import { formatPrice, phoneName, timeAgo } from "@/lib/labels";
import type { PhoneRequest, Shop, ShopStatus } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import { Alert, EmptyState, PageHeader, Spinner, StatCard } from "@/components/ui";

type ShopRow = Shop & { profiles: { full_name: string; phone: string | null } | null };
type ReqRow = PhoneRequest & { profiles: { full_name: string } | null };

const FILTERS = ["all", "pending", "approved", "rejected"] as const;

export default function AdminPage() {
  const { ready } = useRequireRole("admin");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [shops, setShops] = useState<ShopRow[]>([]);
  const [requests, setRequests] = useState<ReqRow[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("pending");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api<{ counts: Record<string, number>; shops: ShopRow[]; requests: ReqRow[] }>("/api/admin");
      setCounts(res.counts);
      setShops(res.shops);
      setRequests(res.requests);
    } catch (err) {
      setMsg({ type: "error", text: (err as Error).message });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, load]);

  async function setStatus(shop: ShopRow, status: ShopStatus) {
    setBusy(shop.id);
    setMsg(null);
    try {
      await api(`/api/admin/shops/${shop.id}`, { method: "PATCH", body: { status } });
      setMsg({ type: "success", text: `"${shop.shop_name}" is now ${status}.` });
    } catch (err) {
      setMsg({ type: "error", text: (err as Error).message });
    }
    await load();
    setBusy(null);
  }

  if (!ready || loading) return <Spinner />;

  const visible = filter === "all" ? shops : shops.filter((s) => s.status === filter);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader title="Admin dashboard" subtitle="Verify shops and keep an eye on marketplace activity." />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <StatCard icon={Users} label="Users" value={counts.users} />
        <StatCard icon={Clock} label="Pending shops" value={counts.pending} tone="amber" />
        <StatCard icon={Store} label="Approved shops" value={counts.approved} tone="emerald" />
        <StatCard icon={ClipboardList} label="Requests" value={counts.requests} tone="sky" />
        <StatCard icon={Tag} label="Offers" value={counts.offers} tone="violet" />
        <StatCard icon={Handshake} label="Deals" value={counts.deals} tone="rose" />
      </div>

      <section className="mt-8">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Shops</h2>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f} onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${
                  filter === f ? "bg-indigo-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                }`}>
                {f}
              </button>
            ))}
          </div>
        </div>
        {msg && <div className="mb-3"><Alert type={msg.type}>{msg.text}</Alert></div>}

        {visible.length === 0 ? (
          <EmptyState icon={Store} title="No shops here" text={`There are no ${filter === "all" ? "" : filter + " "}shops right now.`} />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Shop</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Rating</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{s.shop_name}</p>
                      <p className="text-xs text-slate-500">{s.address || "No address"}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700">{s.profiles?.full_name || "—"}</p>
                      <p className="text-xs text-slate-500">{s.profiles?.phone || ""}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{s.city ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-700">{Number(s.rating).toFixed(1)}</td>
                    <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {s.status !== "approved" && (
                          <button disabled={busy === s.id} onClick={() => setStatus(s, "approved")}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">
                            <Check className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {s.status !== "rejected" && (
                          <button disabled={busy === s.id} onClick={() => setStatus(s, "rejected")}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 disabled:opacity-50">
                            <X className="h-3.5 w-3.5" /> Reject
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Recent requests</h2>
        {requests.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No requests yet" text="Customer buying requests will show up here." />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-slate-100 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Budget</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Posted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{phoneName(r.phones)} · {r.storage}</td>
                    <td className="px-4 py-3 text-slate-700">{r.profiles?.full_name || "—"}</td>
                    <td className="px-4 py-3 text-slate-700">{formatPrice(r.max_budget)}</td>
                    <td className="px-4 py-3 text-slate-700">{r.city}</td>
                    <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                    <td className="px-4 py-3 text-slate-500">{timeAgo(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
