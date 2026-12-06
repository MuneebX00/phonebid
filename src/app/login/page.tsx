"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/session";
import { roleHome } from "@/lib/labels";
import { Alert } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const { refresh, profile, loading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && profile) router.replace(roleHome(profile.role));
  }, [authLoading, profile, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/login", { body: { email: email.trim(), password } });
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
      return;
    }
    const p = await refresh();
    if (!p) {
      setError("Could not load your account. Please try again.");
      setLoading(false);
      return;
    }
    router.replace(roleHome(p.role));
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">Log in to see your requests and offers.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required className="input" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required className="input" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
          </div>
          {error && <Alert type="error">{error}</Alert>}
          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            <LogIn className="h-4 w-4" /> {loading ? "Logging in..." : "Log in"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          New to PhoneBid? <Link href="/signup" className="font-semibold text-indigo-600 hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
