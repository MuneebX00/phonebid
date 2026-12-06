"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Store, User, UserPlus } from "lucide-react";
import { getSupabase } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { CITIES, roleHome } from "@/lib/labels";
import { Alert } from "@/components/ui";

type SignupRole = "customer" | "shop";

export default function SignupPage() {
  const router = useRouter();
  const { refresh, profile, loading: authLoading } = useAuth();
  const [role, setRole] = useState<SignupRole>("customer");
  const [form, setForm] = useState({
    full_name: "", phone: "", email: "", password: "", shop_name: "", city: "Lahore", address: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  useEffect(() => {
    if (!authLoading && profile) router.replace(roleHome(profile.role));
  }, [authLoading, profile, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    if (form.full_name.trim().length < 2) return setError("Please enter your full name.");
    if (form.password.length < 6) return setError("Password must be at least 6 characters.");
    if (role === "shop" && form.shop_name.trim().length < 2) return setError("Please enter your shop name.");

    setLoading(true);
    const data: Record<string, string> = {
      role,
      full_name: form.full_name.trim(),
      phone: form.phone.trim(),
    };
    if (role === "shop") {
      data.shop_name = form.shop_name.trim();
      data.city = form.city;
      data.address = form.address.trim();
    }
    const { data: res, error } = await getSupabase().auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    if (!res.session) {
      setInfo("Account created! Check your email to confirm, then log in. (Tip: disable email confirmation in Supabase for the demo.)");
      setLoading(false);
      return;
    }
    const p = await refresh();
    router.replace(roleHome(p?.role ?? role));
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-10">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">Join as a buyer, or register your shop to start bidding.</p>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
          {([
            { v: "customer", label: "Customer", icon: User },
            { v: "shop", label: "Shop", icon: Store },
          ] as const).map((o) => (
            <button key={o.v} type="button" onClick={() => setRole(o.v)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition ${
                role === o.v ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}>
              <o.icon className="h-4 w-4" /> {o.label}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="full_name">Full name</label>
              <input id="full_name" required className="input" value={form.full_name} onChange={set("full_name")} placeholder="Ali Khan" />
            </div>
            <div>
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" type="tel" className="input" value={form.phone} onChange={set("phone")} placeholder="0300 1234567" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required className="input" value={form.email} onChange={set("email")} placeholder="you@example.com" autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required minLength={6} className="input" value={form.password} onChange={set("password")} placeholder="At least 6 characters" autoComplete="new-password" />
          </div>

          {role === "shop" && (
            <div className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
              <p className="text-sm font-semibold text-indigo-700">Shop details</p>
              <div>
                <label className="label" htmlFor="shop_name">Shop name</label>
                <input id="shop_name" required className="input" value={form.shop_name} onChange={set("shop_name")} placeholder="Hafeez Mobiles" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="city">City</label>
                  <select id="city" className="input" value={form.city} onChange={set("city")}>
                    {CITIES.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="address">Address</label>
                  <input id="address" className="input" value={form.address} onChange={set("address")} placeholder="Hall Road, Shop 12" />
                </div>
              </div>
              <p className="text-xs text-slate-500">An admin will verify your shop before you can send offers.</p>
            </div>
          )}

          {error && <Alert type="error">{error}</Alert>}
          {info && <Alert type="success">{info}</Alert>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            <UserPlus className="h-4 w-4" /> {loading ? "Creating account..." : role === "shop" ? "Register shop" : "Create account"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account? <Link href="/login" className="font-semibold text-indigo-600 hover:underline">Log in</Link>
        </p>
      </div>
    </div>
  );
}
