"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, Award, CheckCircle2, Clock, Inbox, List, Map as MapIcon, MapPin, Navigation, PackageCheck, RefreshCw, Sparkles, Store,
} from "lucide-react";
import dynamic from "next/dynamic";
import { RADII, formatKm } from "@/lib/geo";

const NearbyMap = dynamic(() => import("@/components/NearbyMap"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-2xl bg-slate-100 sm:h-80" />,
});
import { useRequireRole } from "@/lib/session";
import { api } from "@/lib/api";
import { availabilityLabel, conditionLabel, formatPrice, phoneName, ptaLabel, timeAgo, warrantyLabel } from "@/lib/labels";
import { fallbackExplanation, scoreOffers, SCORE_MAX, type ScoreBreakdown } from "@/lib/score";
import type { Deal, Offer, PhoneRequest } from "@/lib/types";
import StatusBadge from "@/components/StatusBadge";
import { Alert, EmptyState, Spinner, Stars } from "@/components/ui";

const SEGMENTS: { key: keyof ScoreBreakdown; label: string; color: string }[] = [
  { key: "price", label: "Price", color: "bg-indigo-500" },
  { key: "warranty", label: "Warranty", color: "bg-emerald-500" },
  { key: "rating", label: "Rating", color: "bg-amber-400" },
  { key: "pta", label: "PTA", color: "bg-sky-500" },
  { key: "condition", label: "Condition", color: "bg-violet-500" },
  { key: "distance", label: "Distance", color: "bg-rose-400" },
];

function BreakdownBar({ b }: { b: ScoreBreakdown }) {
  return (
    <div>
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
        {SEGMENTS.map((s) => (
          <div key={s.key} className={s.color} style={{ width: `${b[s.key]}%` }} title={`${s.label}: ${b[s.key].toFixed(1)}`} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
        {SEGMENTS.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${s.color}`} />
            {s.label} {Math.round(b[s.key])}/{SCORE_MAX[s.key]}
          </span>
        ))}
      </div>
    </div>
  );
}

function RequestView() {
  const { id } = useParams<{ id: string }>();
  const { ready } = useRequireRole("customer");
  const [req, setReq] = useState<PhoneRequest | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [reach, setReach] = useState<number | null>(null);
  const [view, setView] = useState<"list" | "map">("list");
  const [expanding, setExpanding] = useState(false);
  const [deal, setDeal] = useState<Deal | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ai, setAi] = useState<{ key: string; text: string } | null>(null);
  const [confirmOffer, setConfirmOffer] = useState<Offer | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api<{ request: PhoneRequest; offers: Offer[]; deal: Deal | null; reach: number }>(`/api/requests/${id}`);
      setReach(res.reach ?? null);
      setReq(res.request);
      setOffers(res.offers ?? []);
      setDeal(res.deal ?? null);
    } catch {
      setReq(null);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [ready, load]);

  const scored = useMemo(() => {
    if (!req) return [];
    return scoreOffers(
      offers.map((o) => ({
        ...o,
        rating: Number(o.shops?.rating ?? 4),
        shop_name: o.shops?.shop_name ?? "Shop",
        distance_km: o.shops?.distance_km ?? null,
      })),
      req
    );
  }, [offers, req]);

  const isOpen = req?.status === "active" || req?.status === "offers_received";
  const aiKey = scored.slice(0, 3).map((o) => `${o.id}:${o.price}`).join("|");
  const wantAi = isOpen && scored.length >= 2;

  useEffect(() => {
    if (!wantAi || !req) return;
    let cancelled = false;
    const top = scored.slice(0, 3).map((o) => ({
      shop_name: o.shop_name, price: o.price, condition: o.condition, pta_status: o.pta_status,
      warranty_type: o.warranty_type, warranty_months: o.warranty_months, rating: o.rating, score: o.score,
      distance_km: o.distance_km,
    }));
    fetch("/api/explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: `${phoneName(req.phones)} ${req.storage}`, offers: top }),
    })
      .then((r) => r.json())
      .then((j: { text?: string }) => !cancelled && setAi({ key: aiKey, text: j.text ?? "" }))
      .catch(() => !cancelled && setAi({ key: aiKey, text: "" }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiKey, wantAi]);

  const reqCenter = useMemo(
    () => (req?.location_mode === "gps" && req.latitude != null && req.longitude != null ? { lat: req.latitude, lng: req.longitude } : null),
    [req]
  );
  const mapShops = useMemo(
    () =>
      scored
        .filter((o) => o.shops?.latitude != null && o.shops?.longitude != null)
        .map((o, i) => ({
          id: o.id,
          name: o.shop_name ?? "Shop",
          lat: o.shops!.latitude!,
          lng: o.shops!.longitude!,
          highlight: i === 0,
          subtitle: `${formatPrice(o.price)}${o.distance_km != null ? " · " + formatKm(o.distance_km) : ""}${o.shops?.location_is_demo ? " · demo location" : ""}`,
        })),
    [scored]
  );
  const nextRadius = RADII.find((r) => r > (req?.search_radius_km ?? 10));

  async function expand(radius: number) {
    setExpanding(true);
    setMsg(null);
    try {
      const r = await api<{ reached: number }>(`/api/requests/${id}/radius`, { body: { search_radius_km: radius } });
      setMsg({ type: "success", text: `Search expanded to ${radius} km. ${r.reached} verified shop${r.reached === 1 ? "" : "s"} can now see your request.` });
      await load();
    } catch (e) {
      setMsg({ type: "error", text: (e as Error).message });
    }
    setExpanding(false);
  }

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function accept() {
    if (!confirmOffer) return;
    setAccepting(true);
    setMsg(null);
    try {
      await api(`/api/offers/${confirmOffer.id}/accept`, { method: "POST" });
      setMsg({ type: "success", text: "Offer accepted! The shop has been notified and will confirm availability." });
    } catch (err) {
      setMsg({ type: "error", text: (err as Error).message });
    }
    setAccepting(false);
    setConfirmOffer(null);
    await load();
  }

  if (!ready || loading) return <Spinner />;
  if (!req) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8">
        <EmptyState title="Request not found" action={<Link href="/customer" className="btn-secondary">Back</Link>} />
      </div>
    );
  }

  const aiLoading = wantAi && ai?.key !== aiKey;
  const explanation = wantAi && ai?.key === aiKey && ai.text ? ai.text : fallbackExplanation(scored);
  const acceptedOffer = deal ? scored.find((o) => o.id === deal.offer_id) : undefined;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/customer" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to my requests
      </Link>

      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{phoneName(req.phones)} · {req.storage}</h1>
            <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5" /> {req.area_label ?? req.city}
              {req.location_mode === "gps" ? ` · within ${req.search_radius_km ?? 10} km` : " · city search"} · posted {timeAgo(req.created_at)}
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

      {msg && <div className="mt-4"><Alert type={msg.type}>{msg.text}</Alert></div>}

      {deal && acceptedOffer && (
        <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              <div>
                <p className="font-semibold text-emerald-900">Deal with {acceptedOffer.shop_name}</p>
                <p className="text-sm text-emerald-800">Agreed price {formatPrice(deal.agreed_price)}</p>
              </div>
            </div>
            <StatusBadge status={deal.status} />
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-800">
            {deal.status === "awaiting_confirmation" ? (
              <><Clock className="h-4 w-4" /> Waiting for the shop to confirm the phone is available. They will contact you shortly.</>
            ) : (
              <><Store className="h-4 w-4" /> The shop confirmed availability. Visit {acceptedOffer.shop_name}{acceptedOffer.shops?.city ? ` in ${acceptedOffer.shops.city}` : ""} to complete your purchase.</>
            )}
          </p>
        </div>
      )}

      <div className="mb-3 mt-8 flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">
          Offers <span className="text-slate-400">({scored.length})</span>
        </h2>
        <div className="flex items-center gap-2">
          {mapShops.length > 0 && (
            <div className="flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
              <button aria-label="List view" onClick={() => setView("list")}
                className={`rounded-md p-1.5 ${view === "list" ? "bg-slate-100 text-slate-900" : "text-slate-500"}`}>
                <List className="h-4 w-4" />
              </button>
              <button aria-label="Map view" onClick={() => setView("map")}
                className={`rounded-md p-1.5 ${view === "map" ? "bg-slate-100 text-slate-900" : "text-slate-500"}`}>
                <MapIcon className="h-4 w-4" />
              </button>
            </div>
          )}
          <button onClick={refresh} disabled={refreshing} className="btn-secondary py-1.5">
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {view === "map" && mapShops.length > 0 && (
        <div className="mb-4">
          <NearbyMap center={reqCenter} shops={mapShops} />
          <p className="mt-1 text-xs text-slate-500">
            Green = recommended offer. Locations marked &quot;demo&quot; are test coordinates for the sample shops.
          </p>
        </div>
      )}

      {scored.length === 0 ? (
        <EmptyState icon={Inbox} title="No offers yet"
          text={
            reach === 0
              ? req.location_mode === "gps"
                ? `No verified shops are within ${req.search_radius_km ?? 10} km yet. Expand your search to reach more shops.`
                : `No verified shops in ${req.city} yet. Shops that join will see your request.`
              : `${reach ?? "Nearby"} verified shop${reach === 1 ? " has" : "s have"} been notified. Offers usually arrive within minutes.`
          }
          action={
            isOpen && req.location_mode === "gps" && nextRadius ? (
              <button className="btn-secondary" disabled={expanding} onClick={() => expand(nextRadius)}>
                <Navigation className="h-4 w-4" /> {expanding ? "Expanding..." : `Expand to ${nextRadius} km`}
              </button>
            ) : undefined
          } />
      ) : (
        <div className="space-y-4">
          {scored.map((o, i) => {
            const top = i === 0 && isOpen;
            const chosen = deal?.offer_id === o.id;
            const dimmed = !!deal && !chosen;
            return (
              <div key={o.id}
                className={`card p-5 transition ${top ? "border-2 border-indigo-500 shadow-md" : ""} ${chosen ? "border-2 border-emerald-500" : ""} ${dimmed ? "opacity-55 grayscale" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {top && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                          <Award className="h-3.5 w-3.5" /> Recommended
                        </span>
                      )}
                      <p className="font-semibold text-slate-900">{o.shop_name}</p>
                      {(dimmed || o.status !== "pending") && <StatusBadge status={o.status} />}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                      <Stars rating={o.rating} />
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{o.shops?.city}</span>
                      {o.distance_km !== null && o.distance_km !== undefined && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">{formatKm(o.distance_km)} away</span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-slate-900">{formatPrice(o.price)}</p>
                    <p className={`text-sm font-semibold ${top ? "text-indigo-600" : "text-slate-500"}`}>
                      Score {o.score}<span className="text-slate-400">/100</span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">{conditionLabel(o.condition)}</span>
                  <span className={`rounded-full px-2.5 py-1 font-medium ${o.pta_status === "pta" ? "bg-sky-50 text-sky-700" : "bg-orange-50 text-orange-700"}`}>{ptaLabel(o.pta_status)}</span>
                  <span className={`rounded-full px-2.5 py-1 font-medium ${o.warranty_type === "none" ? "bg-slate-100 text-slate-500" : "bg-emerald-50 text-emerald-700"}`}>
                    {warrantyLabel(o.warranty_type, o.warranty_months)}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium ${(o.availability ?? "in_stock") === "in_stock" ? "bg-teal-50 text-teal-700" : "bg-amber-50 text-amber-700"}`}>
                    <PackageCheck className="h-3.5 w-3.5" /> {availabilityLabel(o.availability)}
                  </span>
                  {o.price > req.max_budget && <span className="rounded-full bg-rose-50 px-2.5 py-1 font-medium text-rose-700">Over budget</span>}
                </div>

                {o.notes && <p className="mt-3 text-sm text-slate-600">“{o.notes}”</p>}

                {top && (
                  <div className="mt-4 space-y-3">
                    <BreakdownBar b={o.breakdown} />
                    {aiLoading ? (
                      <div className="space-y-2 rounded-xl bg-indigo-50 p-3">
                        <div className="shimmer h-3 w-full rounded" />
                        <div className="shimmer h-3 w-2/3 rounded" />
                      </div>
                    ) : (
                      <p className="flex items-start gap-2 rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" /> {explanation}
                      </p>
                    )}
                  </div>
                )}

                {isOpen && o.status === "pending" && (
                  <div className="mt-4 flex justify-end">
                    <button onClick={() => setConfirmOffer(o)} className={top ? "btn-primary" : "btn-secondary"}>
                      <CheckCircle2 className="h-4 w-4" /> Accept offer
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {confirmOffer && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center" onClick={() => !accepting && setConfirmOffer(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-semibold text-slate-900">Accept this offer?</h3>
            <p className="mt-2 text-sm text-slate-600">
              You&apos;re accepting <b>{confirmOffer.shops?.shop_name}</b>&apos;s offer of <b>{formatPrice(confirmOffer.price)}</b>.
              All other offers will be declined and the shop will receive your contact details.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-secondary" disabled={accepting} onClick={() => setConfirmOffer(null)}>Cancel</button>
              <button className="btn-primary" disabled={accepting} onClick={accept}>
                {accepting ? "Accepting..." : "Yes, accept"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerRequestPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <RequestView />
    </Suspense>
  );
}
