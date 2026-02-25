"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { TopNav } from "@/components/top-nav";
import { clearBootstrapCache, getBootstrap } from "@/lib/client-bootstrap";
import { money, titleizeMethod } from "@/lib/format";
import { canRoleSell } from "@/lib/permissions";
import { BootstrapPayload, ProductDto } from "@/lib/types";

const fulfillmentOptions = ["DELIVERY", "PICKUP", "SITE_DROPOFF", "EXPRESS_DELIVERY"] as const;
const unitOptions = ["BAG", "TON", "M3", "PIECE", "ROLL"] as const;

type Feedback = {
  type: "success" | "error";
  text: string;
} | null;

export default function SellerPage() {
  const router = useRouter();
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null | undefined>(undefined);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [loading, setLoading] = useState(true);
  const [publishLoading, setPublishLoading] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    categoryId: "",
    unit: "BAG",
    unitPrice: 0,
    stockQuantity: 0,
    minOrderQuantity: 1,
    imageUrl: "",
    fulfillmentMethods: ["DELIVERY"],
  });

  const loadProducts = useCallback(async () => {
    const response = await fetch("/api/products");
    if (!response.ok) {
      throw new Error("Unable to load inventory");
    }

    const payload = await response.json();
    setProducts(payload.products);
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const payload = await getBootstrap();
        if (!payload) {
          clearBootstrapCache();
          router.push("/login");
          return;
        }

        setBootstrap(payload);
        setForm((current) => current.categoryId
          ? current
          : {
              ...current,
              categoryId: payload.categories[0]?.id || "",
            });

        await loadProducts();
      } catch (error) {
        setFeedback({
          type: "error",
          text: error instanceof Error ? error.message : "Failed to load seller workspace",
        });
      } finally {
        setLoading(false);
      }
    };

    init();
  }, [loadProducts, router]);

  const canSell = bootstrap ? canRoleSell(bootstrap.user.role) : false;

  const sellerProducts = useMemo(() => {
    if (!bootstrap) return [];
    return products.filter((product) => product.seller.userId === bootstrap.user.id);
  }, [products, bootstrap]);

  const canPublish = canSell
    && form.title.trim().length >= 4
    && form.description.trim().length >= 12
    && form.categoryId.length > 0
    && form.unitPrice > 0
    && form.stockQuantity > 0
    && form.minOrderQuantity > 0
    && form.fulfillmentMethods.length > 0;

  if (loading || bootstrap === undefined) {
    return <main className="p-8">Loading seller workspace...</main>;
  }

  if (!bootstrap) {
    return null;
  }

  const submitProduct = async () => {
    if (!canPublish || publishLoading) {
      return;
    }

    setPublishLoading(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error?.formErrors?.[0] || payload.error || "Failed to create product");
      }

      setFeedback({ type: "success", text: "Product published successfully" });
      setForm((current) => ({
        ...current,
        title: "",
        description: "",
        unitPrice: 0,
        stockQuantity: 0,
        minOrderQuantity: 1,
        imageUrl: "",
      }));
      await loadProducts();
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to create product",
      });
    } finally {
      setPublishLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,_#ecfeff_0%,_#ffffff_35%,_#f8fafc_100%)]">
      <TopNav user={bootstrap.user} />

      <main className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[380px_1fr]">
        {canSell ? (
          <section className="h-fit rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold text-zinc-900">Seller Inventory Console</h2>

            {feedback ? (
              <p className={`mt-3 rounded-lg border p-3 text-sm ${feedback.type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
                {feedback.text}
              </p>
            ) : null}

            <div className="mt-4 space-y-3">
              <input placeholder="Product title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="w-full rounded border border-zinc-300 px-3 py-2" />
              <textarea placeholder="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="h-24 w-full rounded border border-zinc-300 px-3 py-2" />
              <select value={form.categoryId} onChange={(event) => setForm({ ...form, categoryId: event.target.value })} className="w-full rounded border border-zinc-300 px-3 py-2">
                {bootstrap.categories.map((category) => (<option key={category.id} value={category.id}>{category.name}</option>))}
              </select>
              <select value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} className="w-full rounded border border-zinc-300 px-3 py-2">
                {unitOptions.map((unit) => <option key={unit} value={unit}>{unit}</option>)}
              </select>
              <input type="number" placeholder="Unit price" value={form.unitPrice} onChange={(event) => setForm({ ...form, unitPrice: Number(event.target.value) })} className="w-full rounded border border-zinc-300 px-3 py-2" />
              <input type="number" placeholder="Stock quantity" value={form.stockQuantity} onChange={(event) => setForm({ ...form, stockQuantity: Number(event.target.value) })} className="w-full rounded border border-zinc-300 px-3 py-2" />
              <input type="number" placeholder="Minimum order quantity" value={form.minOrderQuantity} onChange={(event) => setForm({ ...form, minOrderQuantity: Number(event.target.value) })} className="w-full rounded border border-zinc-300 px-3 py-2" />
              <input placeholder="Image URL" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} className="w-full rounded border border-zinc-300 px-3 py-2" />

              <div>
                <p className="mb-2 text-sm font-medium text-zinc-700">Fulfillment options</p>
                <div className="flex flex-wrap gap-2">
                  {fulfillmentOptions.map((option) => (
                    <button key={option} type="button" onClick={() => {
                      const exists = form.fulfillmentMethods.includes(option);
                      setForm({ ...form, fulfillmentMethods: exists ? form.fulfillmentMethods.filter((item) => item !== option) : [...form.fulfillmentMethods, option] });
                    }} className={`rounded-full px-3 py-1 text-xs font-semibold ${form.fulfillmentMethods.includes(option) ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700"}`}>
                      {titleizeMethod(option)}
                    </button>
                  ))}
                </div>
              </div>

              <button type="button" disabled={!canPublish || publishLoading} onClick={submitProduct} className="w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-zinc-300">
                {publishLoading ? "Publishing..." : "Publish Product"}
              </button>
            </div>
          </section>
        ) : (
          <section className="h-fit rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <h2 className="text-xl font-semibold text-zinc-900">Seller Access Required</h2>
            <p className="mt-3 text-sm text-zinc-600">
              Your current role is `{bootstrap.user.role}`. Publishing inventory is available only for seller-enabled accounts.
            </p>
            <Link href="/catalog" className="mt-4 inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100">
              Browse Catalog
            </Link>
          </section>
        )}

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-semibold text-zinc-900">Active Inventory</h2>
          <p className="text-sm text-zinc-500">Live catalog entries available for buyers.</p>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(canSell ? sellerProducts : products).map((product) => (
              <article key={product.id} className="rounded-xl border border-zinc-200 p-4">
                <p className="text-xs uppercase tracking-[0.15em] text-zinc-500">{product.category.name}</p>
                <h3 className="mt-2 font-semibold text-zinc-900">{product.title}</h3>
                <p className="mt-1 text-sm text-zinc-600">{product.stockQuantity} {product.unit} in stock</p>
                <p className="text-sm font-semibold text-zinc-900">{money(product.unitPrice)} / {product.unit}</p>
                <p className="mt-2 text-xs text-zinc-500">{product.fulfillmentMethods.map(titleizeMethod).join(" | ")}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
