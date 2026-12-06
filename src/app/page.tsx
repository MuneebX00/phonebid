import Link from "next/link";
import {
  ArrowRight, BadgeCheck, Megaphone, ShieldCheck, Sparkles, Store, Trophy, Users, Send, Wallet,
} from "lucide-react";

const steps = [
  { icon: Send, title: "Post request", text: "Tell us the phone, storage, condition, PTA status, budget and city. Takes 30 seconds." },
  { icon: Store, title: "Shops compete", text: "Verified shops in your city send their best price, warranty and condition." },
  { icon: Trophy, title: "Pick the best deal", text: "Our Smart Score weighs price, warranty, rating and match, with an AI explanation." },
];

const shopPerks = [
  { icon: Users, title: "Ready buyers", text: "Every request is a customer who already knows what they want and has a budget." },
  { icon: Wallet, title: "Cheaper than ads", text: "No boosting, no marketplace ads. Just send an offer on the requests you can fulfil." },
  { icon: BadgeCheck, title: "Verified badge", text: "Admin-approved shops earn trust and stand out against random sellers." },
];

export default function Home() {
  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-b from-indigo-50 via-white to-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700">
              <Sparkles className="h-3.5 w-3.5" /> Reverse marketplace for phones in Pakistan
            </span>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Your Phone. <span className="text-indigo-600">Multiple Shops.</span> One Best Deal.
            </h1>
            <p className="mt-4 max-w-lg text-lg text-slate-600">
              Stop walking from shop to shop. Post what you want once and let verified shops
              compete for you with real prices and warranties.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary px-6 py-3 text-base">
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="btn-secondary px-6 py-3 text-base">Login</Link>
            </div>
            <div className="mt-6 flex items-center gap-2 text-sm text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Only admin-verified shops can bid
            </div>
          </div>

          <div className="card mx-auto w-full max-w-md p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Request</p>
            <p className="mt-1 font-semibold text-slate-900">iPhone 16 Pro Max · 256GB · New · PTA</p>
            <p className="text-sm text-slate-500">Budget Rs. 400,000 · Lahore</p>
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border-2 border-indigo-500 bg-indigo-50/50 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">Hafeez Mobiles</span>
                  <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-semibold text-white">Recommended · 99</span>
                </div>
                <p className="text-sm text-slate-600">Rs. 385,000 · 12 months official warranty · ★ 4.8</p>
              </div>
              <div className="rounded-xl border border-slate-200 p-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">City Phone Hub</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">Score 71</span>
                </div>
                <p className="text-sm text-slate-600">Rs. 380,000 · No warranty · ★ 3.9</p>
              </div>
            </div>
            <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
              Only Rs. 5,000 more than the cheapest, but you get 12 months official warranty and a 4.8 rated shop.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">How it works</h2>
        <p className="mt-2 text-center text-slate-500">Three steps from wishlist to the best deal in town.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="card p-6">
              <div className="flex items-center gap-3">
                <span className="rounded-xl bg-indigo-600 p-2.5 text-white"><s.icon className="h-5 w-5" /></span>
                <span className="text-sm font-semibold text-indigo-600">Step {i + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold text-slate-900">{s.title}</h3>
              <p className="mt-1 text-sm text-slate-600">{s.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-slate-900 py-16 text-white">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                <Megaphone className="h-3.5 w-3.5" /> For shops
              </span>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">Sell to buyers who are ready today</h2>
              <p className="mt-2 max-w-xl text-slate-300">
                Register your shop, get approved, and start sending offers on live buying requests.
              </p>
            </div>
            <Link href="/signup" className="btn-primary self-start px-6 py-3 text-base md:self-auto">
              Register your shop <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {shopPerks.map((p) => (
              <div key={p.title} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p.icon className="h-6 w-6 text-indigo-300" />
                <h3 className="mt-3 text-lg font-semibold">{p.title}</h3>
                <p className="mt-1 text-sm text-slate-300">{p.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 text-center">
        <h2 className="text-2xl font-bold text-slate-900">Ready to find your next phone?</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/signup" className="btn-primary px-6 py-3">Sign up free</Link>
          <Link href="/login" className="btn-secondary px-6 py-3">I have an account</Link>
        </div>
      </section>
    </div>
  );
}
