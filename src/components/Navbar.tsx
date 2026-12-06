"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { LogOut, Menu, Smartphone, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import NotificationBell from "./NotificationBell";

const LINKS: Record<string, { href: string; label: string }[]> = {
  customer: [
    { href: "/customer", label: "My Requests" },
    { href: "/customer/new", label: "Post Request" },
  ],
  shop: [
    { href: "/shop", label: "Open Requests" },
    { href: "/shop/offers", label: "My Offers" },
  ],
  admin: [{ href: "/admin", label: "Dashboard" }],
};

const noopSubscribe = () => () => {};

/** false during SSR and hydration, true after: keeps the first client render identical to the server HTML. */
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export default function Navbar() {
  const { user, profile, loading, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const hydrated = useHydrated();
  // Auth state can resolve before this Suspense-wrapped Navbar hydrates, so treat
  // "not hydrated yet" exactly like the server's initial loading state.
  const authReady = hydrated && !loading;
  const links = authReady && profile ? LINKS[profile.role] ?? [] : [];

  async function logout() {
    setMenuOpen(false);
    await signOut();
    router.push("/");
  }

  const linkCls = (href: string) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${
      pathname === href ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="rounded-xl bg-indigo-600 p-1.5">
            <Smartphone className="h-5 w-5 text-white" />
          </span>
          <span className="text-lg font-bold tracking-tight text-slate-900">
            Phone<span className="text-indigo-600">Bid</span>
          </span>
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkCls(l.href)}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {!authReady ? null : user ? (
            <>
              <NotificationBell userId={user.id} />
              <span className="hidden max-w-[140px] truncate text-sm text-slate-600 lg:inline">
                {profile?.full_name || user.email}
              </span>
              <button onClick={logout} className="hidden items-center gap-1.5 btn-secondary md:inline-flex">
                <LogOut className="h-4 w-4" /> Logout
              </button>
              <button
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="Menu"
              >
                {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-secondary">Login</Link>
              <Link href="/signup" className="btn-primary">Sign up</Link>
            </>
          )}
        </div>
      </nav>

      {authReady && menuOpen && user && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className={linkCls(l.href)} onClick={() => setMenuOpen(false)}>
                {l.label}
              </Link>
            ))}
            <button onClick={logout} className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50">
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
