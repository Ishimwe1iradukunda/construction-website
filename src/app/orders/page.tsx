"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TopNav } from "@/components/top-nav";
import { clearBootstrapCache, getBootstrap } from "@/lib/client-bootstrap";
import { money, titleizeMethod } from "@/lib/format";
import { BootstrapPayload, OrderDto } from "@/lib/types";

export default function OrdersPage() {
  const router = useRouter();
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null | undefined>(undefined);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [error, setError] = useState("");
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    getBootstrap().then((payload) => {
      if (!payload) {
        router.push("/login");
        return;
      }

      setBootstrap(payload);
    });
  }, [router]);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const response = await fetch("/api/orders");
      if (response.status === 401) {
        clearBootstrapCache();
        router.push("/login");
        return;
      }

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Failed to load orders");
      }

      setOrders(payload.orders);
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load orders");
    } finally {
      setLoadingOrders(false);
    }
  }, [router]);

  useEffect(() => {
    if (!bootstrap) return;
    loadOrders();
  }, [bootstrap, loadOrders]);

  if (bootstrap === undefined) {
    return <main className="p-8">Loading order center...</main>;
  }

  if (!bootstrap) {
    return null;
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(170deg,_#eef2ff,_#ffffff_40%,_#f8fafc)]">
      <TopNav user={bootstrap.user} />
      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-zinc-900">Order Timeline</h2>
            <p className="text-sm text-zinc-600">View all purchase orders for your account.</p>
          </div>
          <button type="button" onClick={loadOrders} disabled={loadingOrders} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-400">
            {loadingOrders ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error ? <p className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

        <div className="mt-5 space-y-4">
          {orders.length ? orders.map((order) => (
            <article key={order.id} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-zinc-900">Order #{order.id.slice(0, 10)}</h3>
                <p className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">{titleizeMethod(order.status)}</p>
              </div>

              <p className="mt-2 text-sm text-zinc-600">
                {new Date(order.createdAt).toLocaleString()} | {titleizeMethod(order.fulfillmentMethod)} | {titleizeMethod(order.paymentMethod)}
              </p>

              <div className="mt-4 space-y-2 rounded-xl bg-zinc-50 p-3">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                    <p className="text-zinc-700">{item.title} ({item.quantity} {item.unit})</p>
                    <p className="font-semibold text-zinc-900">{money(item.lineTotal)}</p>
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-zinc-700">
                <p>Subtotal: <span className="font-semibold text-zinc-900">{money(order.subtotalAmount)}</span></p>
                <p>Delivery: <span className="font-semibold text-zinc-900">{money(order.deliveryFee)}</span></p>
                <p>Total: <span className="font-semibold text-zinc-900">{money(order.totalAmount)}</span></p>
              </div>
            </article>
          )) : <p className="rounded-xl border border-zinc-200 bg-white p-5 text-sm text-zinc-600">No orders yet. Place one from the Buy page.</p>}
        </div>
      </main>
    </div>
  );
}
