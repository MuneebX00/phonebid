"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Phone as PhoneIcon, Tag, User } from "lucide-react";
import { useRequireRole } from "@/lib/auth";
import { useMyShop } from "@/lib/useMyShop";
import { getSupabase } from "@/lib/supabase";
import { conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo, warrantyLabel } from "@/lib/labels";
import type { Deal, Offer, PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import PendingBanner from "@/components/PendingBanner";
import { Alert, EmptyState, PageHeader, Spinner } from "@/components/ui";

type OfferRow = Offer & { requests: PhoneRequest | null };
type DealRow = Deal & { profiles: { full_name: string; phone: string | null } | null };

export default function MyOffersPage() {
  const { ready, user } = useRequireRole("shop");
  const { shop, loading: shopLoading } = useMyShop(user?.id);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [deals, setDeals] = useState<Record<string, DealRow>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!shop) return;
    const sb = getSupabase();
    const [o, d] = await Promise.all([
      sb.from("offers").select("*, requests(*, phones(*))").eq("shop_id", shop.id).order("created_at", { ascending: false }),
      sb.from("deals").select("*, profiles(full_name, phone)").eq("shop_id", shop.id),
    ]);
    if (o.error) setMsg({ type: "error", text: o.error.message });
    setOffers((o.data as OfferRow[]) ?? []);
    const map: Record<string, DealRow> = {};
    ((d.data as DealRow[]) ?? []).forEach((x) => (map[x.offer_id] = x));
    setDeals(map);
    setLoading(false);
  }, [shop]);

  useEffect(() => {
    if (!ready || !shop) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, shop, load]);

  async function confirm(deal: DealRow) {
    setBusy(deal.id);
    setMsg(null);
    const { error } = await getSupabase().from("deals").update({ status: "confirmed" }).eq("id", deal.id);
    if (error) setMsg({ type: "error", text: error.message });
    else setMsg({ type: "success", text: "Availability confirmed. The customer can now see the deal is confirmed." });
    await load();
    setBusy(null);
  }

  if (!ready || shopLoading) return <Spinner />;
  if (shop && shop.status !== "approved") {
    return <div className="mx-auto max-w-3xl px-4 py-8"><PendingBanner shop={shop} /></div>;
  }
  if (loading) return <Spinner />;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageHeader title="My offers" subtitle="Track every offer you've sent and confirm accepted deals." />
      {msg && <div className="mb-4"><Alert type={msg.type}>{msg.text}</Alert></div>}

      {offers.length === 0 ? (
        <EmptyState icon={Tag} title="No offers yet" text="Browse open requests and send your first offer."
          action={<Link href="/shop" className="btn-primary">Browse requests</Link>} />
      ) : (
        <div className="space-y-3">
          {offers.map((o) => {
            const deal = deals[o.id];
            return (
              <div key={o.id} className={`card p-4 ${o.status === "accepted" ? "border-emerald-300 ring-1 ring-emerald-200" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/shop/requests/${o.request_id}`} className="font-semibold text-slate-900 hover:text-indigo-600">
                      {phoneName(o.requests?.phones)} · {o.requests?.storage}
                    </Link>
                    <p className="mt-1 text-sm text-slate-500">
                      {conditionLabel(o.condition)} · {ptaLabel(o.pta_status)} · {warrantyLabel(o.warranty_type, o.warranty_months)}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{o.requests?.city} · sent {timeAgo(o.created_at)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">{formatPrice(o.price)}</p>
                    <StatusBadge status={o.status} />
                  </div>
                </div>

                {o.status === "accepted" && deal && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl bg-emerald-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1 text-sm">
                      <p className="font-semibold text-emerald-800">🎉 Offer accepted! Contact the customer:</p>
                      <p className="flex items-center gap-1.5 text-slate-700"><User className="h-4 w-4" /> {deal.profiles?.full_name || "Customer"}</p>
                      {deal.profiles?.phone && (
                        <a href={`tel:${deal.profiles.phone}`} className="flex items-center gap-1.5 text-indigo-700 hover:underline">
                          <PhoneIcon className="h-4 w-4" /> {deal.profiles.phone}
                        </a>
                      )}
                      <div className="pt-1"><StatusBadge status={deal.status} /></div>
                    </div>
                    {deal.status === "awaiting_confirmation" ? (
                      <button onClick={() => confirm(deal)} disabled={busy === deal.id} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> {busy === deal.id ? "Confirming..." : "Confirm availability"}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Availability confirmed
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
