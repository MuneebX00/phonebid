"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, MapPin, Send } from "lucide-react";
import { useRequireRole } from "@/lib/session";
import { useMyShop } from "@/lib/useMyShop";
import { api } from "@/lib/api";
import { availabilityLabel, conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo, warrantyLabel } from "@/lib/labels";
import { formatKm } from "@/lib/geo";
import type { Offer, PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import PendingBanner from "@/components/PendingBanner";
import { Alert, EmptyState, Spinner } from "@/components/ui";

function ShopRequestView() {
  const { id } = useParams<{ id: string }>();
  const { ready, user } = useRequireRole("shop");
  const { shop, loading: shopLoading } = useMyShop(user?.id);
  const [req, setReq] = useState<PhoneRequest | null>(null);
  const [myOffer, setMyOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    price: "", condition: "new", pta_status: "pta", warranty_type: "official", warranty_months: "12", notes: "", availability: "in_stock",
  });
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const load = useCallback(async () => {
    if (!shop) return;
    let request: PhoneRequest | null = null;
    try {
      const res = await api<{ request: PhoneRequest; myOffer: Offer | null }>(`/api/requests/${id}`);
      request = res.request;
      setMyOffer(res.myOffer ?? null);
    } catch {
      request = null;
    }
    setReq(request);
    if (request) {
      setForm((f) => ({
        ...f,
        condition: request.condition === "any" ? "new" : request.condition,
        pta_status: request.pta_status === "any" ? "pta" : request.pta_status,
      }));
    }
    setLoading(false);
  }, [id, shop]);

  useEffect(() => {
    if (!ready || !shop) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, shop, load]);

  const set = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!shop || !req) return;
    const price = parseInt(form.price.replace(/[^0-9]/g, ""), 10);
    const months = form.warranty_type === "none" ? 0 : parseInt(form.warranty_months || "0", 10);
    if (!price || price < 1000) return setError("Please enter a valid price.");
    if (isNaN(months) || months < 0 || months > 36) return setError("Warranty must be between 0 and 36 months.");
    if (!confirmed) return setError("Please confirm the offer is accurate.");

    setSaving(true);
    try {
      await api("/api/offers", {
        body: {
          request_id: req.id,
          price,
          condition: form.condition,
          pta_status: form.pta_status,
          warranty_type: form.warranty_type,
          warranty_months: months,
          availability: form.availability,
          notes: form.notes.trim() || null,
        },
      });
    } catch (err) {
      setSaving(false);
      setError((err as Error).message); // 409 → "You already sent an offer on this request."
      return;
    }
    setSaving(false);
    setSuccess("Offer sent! The customer has been notified.");
    load();
  }

  if (!ready || shopLoading) return <Spinner />;
  if (shop && shop.status !== "approved") {
    return <div className="mx-auto max-w-3xl px-4 py-8"><PendingBanner shop={shop} /></div>;
  }
  if (loading) return <Spinner />;
  if (!req) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <EmptyState title="Request not available" text="It may be closed, removed, or outside your service area."
          action={<Link href="/shop" className="btn-secondary">Back to requests</Link>} />
      </div>
    );
  }

  const open = req.status === "active" || req.status === "offers_received";
  const overBudget = Number(form.price) > req.max_budget;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link href="/shop" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to requests
      </Link>

      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{phoneName(req.phones)} · {req.storage}</h1>
            <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5" /> {req.area_label ?? req.city} · posted {timeAgo(req.created_at)}
              {req.distance_km !== null && req.distance_km !== undefined && (
                <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{formatKm(req.distance_km)} from your shop</span>
              )}
            </p>
          </div>
          <StatusBadge status={req.status} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-slate-500">Budget</dt><dd className="font-semibold text-slate-900">{formatPrice(req.max_budget)}</dd></div>
          <div><dt className="text-slate-500">Condition</dt><dd className="font-semibold text-slate-900">{conditionLabel(req.condition)}</dd></div>
          <div><dt className="text-slate-500">PTA</dt><dd className="font-semibold text-slate-900">{ptaLabel(req.pta_status)}</dd></div>
          <div><dt className="text-slate-500">Min. warranty</dt><dd className="font-semibold text-slate-900">{req.min_warranty_months ? `${req.min_warranty_months} months` : "Not required"}</dd></div>
        </dl>
        {req.notes && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">“{req.notes}”</p>}
      </div>

      <div className="mt-6">
        {myOffer ? (
          <div className="card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h2 className="text-lg font-semibold text-slate-900">You offered {formatPrice(myOffer.price)}</h2>
              </div>
              <StatusBadge status={myOffer.status} />
            </div>
            <p className="mt-2 text-sm text-slate-500">
              {conditionLabel(myOffer.condition)} · {ptaLabel(myOffer.pta_status)} · {warrantyLabel(myOffer.warranty_type, myOffer.warranty_months)} · {availabilityLabel(myOffer.availability)}
            </p>
            {success && <div className="mt-4"><Alert type="success">{success}</Alert></div>}
            <Link href="/shop/offers" className="btn-secondary mt-4">View my offers</Link>
          </div>
        ) : !open ? (
          <Alert type="info">This request is no longer accepting offers.</Alert>
        ) : (
          <form onSubmit={onSubmit} className="card space-y-4 p-6">
            <h2 className="text-lg font-semibold text-slate-900">Send your offer</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="price">Price (Rs.)</label>
                <input id="price" inputMode="numeric" required className="input" value={form.price} onChange={set("price")} placeholder="385000" />
                {overBudget && <p className="mt-1 text-xs text-amber-600">Above the customer&apos;s budget of {formatPrice(req.max_budget)}.</p>}
              </div>
              <div>
                <label className="label" htmlFor="condition">Condition</label>
                <select id="condition" className="input" value={form.condition} onChange={set("condition")}>
                  <option value="new">New</option>
                  <option value="open_box">Open Box</option>
                  <option value="used">Used</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="pta">PTA status</label>
                <select id="pta" className="input" value={form.pta_status} onChange={set("pta_status")}>
                  <option value="pta">PTA Approved</option>
                  <option value="non_pta">Non-PTA</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="wtype">Warranty type</label>
                <select id="wtype" className="input" value={form.warranty_type} onChange={set("warranty_type")}>
                  <option value="official">Official</option>
                  <option value="shop">Shop</option>
                  <option value="none">No Warranty</option>
                </select>
              </div>
              {form.warranty_type !== "none" && (
                <div>
                  <label className="label" htmlFor="wmonths">Warranty months</label>
                  <input id="wmonths" type="number" min={0} max={36} className="input" value={form.warranty_months} onChange={set("warranty_months")} />
                </div>
              )}
              <div>
                <label className="label" htmlFor="avail">Availability</label>
                <select id="avail" className="input" value={form.availability} onChange={set("availability")}>
                  <option value="in_stock">In stock today</option>
                  <option value="1_2_days">Available in 1-2 days</option>
                  <option value="3_7_days">Available in 3-7 days</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="notes">Notes (optional)</label>
              <textarea id="notes" rows={3} className="input" value={form.notes} onChange={set("notes")}
                placeholder="e.g. Box packed, available for pickup today, free screen protector" />
            </div>
            <label className="flex items-start gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600" />
              I confirm this offer is accurate and the phone is available.
            </label>
            {error && <Alert type="error">{error}</Alert>}
            <button type="submit" disabled={saving || !confirmed} className="btn-primary w-full py-2.5">
              <Send className="h-4 w-4" /> {saving ? "Sending..." : "Send offer"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ShopRequestPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <ShopRequestView />
    </Suspense>
  );
}
