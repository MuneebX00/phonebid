"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Send } from "lucide-react";
import { useRequireRole } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";
import { CITIES, STORAGES } from "@/lib/labels";
import type { Phone } from "@/lib/types";
import { Alert, Spinner } from "@/components/ui";

export default function NewRequestPage() {
  const { ready, user } = useRequireRole("customer");
  const router = useRouter();
  const [phones, setPhones] = useState<Phone[]>([]);
  const [form, setForm] = useState({
    phone_id: "", storage: "256GB", condition: "new", pta_status: "pta",
    min_warranty_months: "0", max_budget: "", city: "Lahore", notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready) return;
    getSupabase().from("phones").select("*").order("brand").order("model").then(({ data, error }) => {
      if (error) setError(error.message);
      setPhones((data as Phone[]) ?? []);
    });
  }, [ready]);

  const grouped = useMemo(() => {
    const g: Record<string, Phone[]> = {};
    phones.forEach((p) => (g[p.brand] ||= []).push(p));
    return g;
  }, [phones]);

  const set = (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const budget = parseInt(form.max_budget.replace(/[^0-9]/g, ""), 10);
    const warranty = parseInt(form.min_warranty_months || "0", 10);
    if (!form.phone_id) return setError("Please choose a phone model.");
    if (!budget || budget < 1000) return setError("Please enter a realistic budget (at least Rs. 1,000).");
    if (isNaN(warranty) || warranty < 0 || warranty > 36) return setError("Warranty must be between 0 and 36 months.");
    if (!user) return;

    setSaving(true);
    const { data, error } = await getSupabase()
      .from("requests")
      .insert({
        customer_id: user.id,
        phone_id: Number(form.phone_id),
        storage: form.storage,
        condition: form.condition,
        pta_status: form.pta_status,
        min_warranty_months: warranty,
        max_budget: budget,
        city: form.city,
        notes: form.notes.trim() || null,
      })
      .select("id")
      .single();
    if (error || !data) {
      setError(error?.message ?? "Could not post the request.");
      setSaving(false);
      return;
    }
    router.push(`/customer/requests/${data.id}`);
  }

  if (!ready) return <Spinner />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link href="/customer" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" /> Back to my requests
      </Link>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Post a buying request</h1>
        <p className="mt-1 text-sm text-slate-500">Verified shops will compete to give you the best deal.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="phone">Phone model</label>
            <select id="phone" className="input" value={form.phone_id} onChange={set("phone_id")} required>
              <option value="">{phones.length ? "Choose a phone" : "Loading phones..."}</option>
              {Object.entries(grouped).map(([brand, list]) => (
                <optgroup key={brand} label={brand}>
                  {list.map((p) => <option key={p.id} value={p.id}>{p.model}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="storage">Storage</label>
              <select id="storage" className="input" value={form.storage} onChange={set("storage")}>
                {STORAGES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="condition">Condition</label>
              <select id="condition" className="input" value={form.condition} onChange={set("condition")}>
                <option value="new">New</option>
                <option value="open_box">Open Box</option>
                <option value="used">Used</option>
                <option value="any">Any</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pta">PTA status</label>
              <select id="pta" className="input" value={form.pta_status} onChange={set("pta_status")}>
                <option value="pta">PTA Approved</option>
                <option value="non_pta">Non-PTA</option>
                <option value="any">Any</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="warranty">Min. warranty (months)</label>
              <input id="warranty" type="number" min={0} max={36} className="input" value={form.min_warranty_months} onChange={set("min_warranty_months")} />
            </div>
            <div>
              <label className="label" htmlFor="budget">Max budget (Rs.)</label>
              <input id="budget" inputMode="numeric" required className="input" value={form.max_budget} onChange={set("max_budget")} placeholder="400000" />
            </div>
            <div>
              <label className="label" htmlFor="city">City</label>
              <select id="city" className="input" value={form.city} onChange={set("city")}>
                {CITIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="notes">Notes (optional)</label>
            <textarea id="notes" rows={3} className="input" value={form.notes} onChange={set("notes")}
              placeholder="e.g. Prefer Desert Titanium colour, need it this week" />
          </div>
          {error && <Alert type="error">{error}</Alert>}
          <button type="submit" disabled={saving} className="btn-primary w-full py-2.5">
            <Send className="h-4 w-4" /> {saving ? "Posting..." : "Post request"}
          </button>
        </form>
      </div>
    </div>
  );
}
