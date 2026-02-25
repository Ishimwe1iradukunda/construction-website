"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { clearBootstrapCache } from "@/lib/client-bootstrap";
import { canRoleBuy, canRoleSell, canRoleViewOrders } from "@/lib/permissions";

type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  companyName: string | null;
};

type Props = {
  user: CurrentUser;
};

export function TopNav({ user }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const [logoutLoading, setLogoutLoading] = useState(false);
  const canBuy = canRoleBuy(user.role);
  const canSell = canRoleSell(user.role);
  const canViewOrders = canRoleViewOrders(user.role);

  const logout = async () => {
    if (logoutLoading) {
      return;
    }

    setLogoutLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      clearBootstrapCache();
      router.push("/login");
      router.refresh();
    } finally {
      setLogoutLoading(false);
    }
  };

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">BuildExchange Pro</p>
          <h1 className="text-lg font-semibold text-zinc-900">Construction Materials Marketplace</h1>
        </div>

        <nav className="flex items-center gap-2">
          <Link className={`rounded-full px-3 py-2 text-sm ${pathname === "/" ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`} href="/">Home</Link>
          {canBuy ? (
            <Link className={`rounded-full px-3 py-2 text-sm ${pathname === "/catalog" ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`} href="/catalog">Buy</Link>
          ) : null}
          {canSell ? (
            <Link className={`rounded-full px-3 py-2 text-sm ${pathname === "/seller" ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`} href="/seller">Sell</Link>
          ) : null}
          {canViewOrders ? (
            <Link className={`rounded-full px-3 py-2 text-sm ${pathname === "/orders" ? "bg-zinc-900 text-white" : "text-zinc-700 hover:bg-zinc-100"}`} href="/orders">Orders</Link>
          ) : null}
        </nav>

        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-sm font-semibold text-zinc-900">{user.name}</p>
            <p className="text-xs text-zinc-500">{user.role} {user.companyName ? `- ${user.companyName}` : ""}</p>
          </div>
          <button type="button" onClick={logout} disabled={logoutLoading} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400">
            {logoutLoading ? "Logging out..." : "Logout"}
          </button>
        </div>
      </div>
    </header>
  );
}
