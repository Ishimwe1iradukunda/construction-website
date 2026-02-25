"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TopNav } from "@/components/top-nav";
import { clearBootstrapCache, getBootstrap } from "@/lib/client-bootstrap";
import { money, titleizeMethod } from "@/lib/format";
import { canRoleBuy } from "@/lib/permissions";
import type { ProductReactionValue } from "@/lib/reactions";
import { BootstrapPayload, CartDto, ProductDto } from "@/lib/types";

const fulfillmentMethods = ["DELIVERY", "PICKUP", "SITE_DROPOFF", "EXPRESS_DELIVERY"];
const paymentMethods = ["CARD", "BANK_TRANSFER", "CASH_ON_DELIVERY", "CREDIT_LINE"];
const reactionOptions: Array<{ value: ProductReactionValue; label: string }> = [
  { value: "LIKE", label: "Like" },
  { value: "LOVE", label: "Love" },
  { value: "INTERESTED", label: "Interested" },
];

type SortValue = "newest" | "popular" | "price_asc" | "price_desc";

type CategoryOption = {
  id: string;
  name: string;
};

type ProductsPayload = {
  products: ProductDto[];
  categories: CategoryOption[];
};

type Feedback = {
  type: "success" | "error";
  text: string;
} | null;

export default function CatalogPage() {
  const router = useRouter();
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null | undefined>(undefined);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [cart, setCart] = useState<CartDto | null>(null);
  const [pendingQty, setPendingQty] = useState<Record<string, number>>({});
  const [categoryId, setCategoryId] = useState<string>("");
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<SortValue>("newest");
  const [fulfillmentMethod, setFulfillmentMethod] = useState("DELIVERY");
  const [paymentMethod, setPaymentMethod] = useState("CARD");
  const [addressId, setAddressId] = useState<string>("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [productsLoading, setProductsLoading] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [reactionBusy, setReactionBusy] = useState<Record<string, boolean>>({});
  const canBuy = bootstrap ? canRoleBuy(bootstrap.user.role) : false;
  const checkoutAllowed = useMemo(() => {
    if (!canBuy || !cart || cart.items.length === 0) return false;
    return cart.items.every((item) => item.fulfillmentMethods.includes(fulfillmentMethod));
  }, [canBuy, cart, fulfillmentMethod]);

  const loadProducts = useCallback(async (selectedCategoryId?: string, searchTerm?: string, selectedSort?: SortValue, isFilterAction = false) => {
    if (isFilterAction) {
      setFiltering(true);
    } else {
      setProductsLoading(true);
    }

    try {
      const params = new URLSearchParams();
      if (selectedCategoryId) params.set("categoryId", selectedCategoryId);
      if (searchTerm) params.set("q", searchTerm);
      if (selectedSort) params.set("sort", selectedSort);

      const response = await fetch(`/api/products?${params.toString()}`);
      if (!response.ok) {
        throw new Error("Unable to load catalog products");
      }

      const payload = (await response.json()) as ProductsPayload;
      setProducts(payload.products);
      setCategories(payload.categories);
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to load products",
      });
    } finally {
      setProductsLoading(false);
      setFiltering(false);
    }
  }, []);

  const loadCart = useCallback(async () => {
    setCartBusy(true);
    try {
      const response = await fetch("/api/cart");
      if (response.status === 401) {
        clearBootstrapCache();
        router.push("/login");
        return;
      }

      if (response.status === 403) {
        setCart(null);
        return;
      }

      if (!response.ok) {
        throw new Error("Unable to load cart");
      }

      const payload = await response.json();
      setCart(payload);
      setPendingQty(Object.fromEntries(payload.items.map((item: CartDto["items"][number]) => [item.id, item.quantity])));
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to load cart",
      });
    } finally {
      setCartBusy(false);
    }
  }, [router]);

  useEffect(() => {
    const init = async () => {
      const bootstrapPayload = await getBootstrap().catch(() => null);
      setBootstrap(bootstrapPayload);
      if (bootstrapPayload) {
        setAddressId(bootstrapPayload.user.addresses[0]?.id ?? "");
      }
      await loadProducts("", "", "newest");
    };

    init();
  }, [loadProducts]);

  useEffect(() => {
    if (!bootstrap) {
      setCart(null);
      setPendingQty({});
      return;
    }

    if (canRoleBuy(bootstrap.user.role)) {
      loadCart();
    } else {
      setCart(null);
      setPendingQty({});
    }
  }, [bootstrap, loadCart]);

  if (bootstrap === undefined || productsLoading) {
    return <main className="p-8">Loading catalog...</main>;
  }

  const user = bootstrap?.user ?? null;
  const buyerUser = canBuy && bootstrap ? bootstrap.user : null;

  const addToCart = async (product: ProductDto) => {
    if (!canBuy || cartBusy) {
      return;
    }

    setCartBusy(true);
    setFeedback(null);

    try {
      const quantity = Math.max(product.minOrderQuantity, 1);
      const response = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: product.id, quantity }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Unable to add item");
      }

      await loadCart();
      setFeedback({ type: "success", text: `${product.title} added to cart` });
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to add item",
      });
    } finally {
      setCartBusy(false);
    }
  };

  const setProductReaction = async (product: ProductDto, reaction: ProductReactionValue) => {
    if (reactionBusy[product.id]) {
      return;
    }

    const nextReaction = product.myReaction === reaction ? null : reaction;
    setReactionBusy((current) => ({ ...current, [product.id]: true }));
    setFeedback(null);

    try {
      const response = await fetch(`/api/products/${product.id}/reaction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reaction: nextReaction }),
      });

      const payload = (await response.json()) as {
        reactions?: ProductDto["reactions"];
        myReaction?: ProductDto["myReaction"];
        error?: string;
      };

      if (!response.ok || !payload.reactions) {
        throw new Error(payload.error || "Unable to save reaction");
      }

      setProducts((current) =>
        current.map((entry) =>
          entry.id === product.id
            ? {
                ...entry,
                reactions: payload.reactions!,
                myReaction: payload.myReaction ?? null,
              }
            : entry,
        ),
      );
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to save reaction",
      });
    } finally {
      setReactionBusy((current) => ({ ...current, [product.id]: false }));
    }
  };

  const updateItemQty = async (itemId: string, quantity: number) => {
    if (!canBuy || cartBusy || !Number.isFinite(quantity) || quantity <= 0) {
      return;
    }

    setCartBusy(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/cart/items/${itemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error || "Unable to update quantity");
      }

      await loadCart();
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to update quantity",
      });
    } finally {
      setCartBusy(false);
    }
  };

  const removeItem = async (itemId: string) => {
    if (!canBuy || cartBusy) {
      return;
    }

    setCartBusy(true);
    setFeedback(null);

    try {
      const response = await fetch(`/api/cart/items/${itemId}`, { method: "DELETE" });
      if (!response.ok && response.status !== 204) {
        throw new Error("Unable to remove cart item");
      }

      await loadCart();
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Unable to remove cart item",
      });
    } finally {
      setCartBusy(false);
    }
  };

  const checkout = async () => {
    if (!canBuy || !checkoutAllowed || checkoutLoading) {
      return;
    }

    setCheckoutLoading(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fulfillmentMethod,
          paymentMethod,
          addressId: fulfillmentMethod === "PICKUP" ? undefined : addressId,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Checkout failed");
      }

      setFeedback({ type: "success", text: `Order ${payload.order.id.slice(0, 8)} created successfully` });
      await Promise.all([loadCart(), loadProducts(categoryId, q, sortBy)]);
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Checkout failed",
      });
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(140deg,_#f5f3ff,_#ffffff_35%,_#fff7ed_75%)]">
      {user ? (
        <TopNav user={user} />
      ) : (
        <header className="border-b border-zinc-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">BuildExchange Pro</p>
              <h1 className="text-lg font-semibold text-zinc-900">Construction Materials Marketplace</h1>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/login" className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700">
                Sign In
              </Link>
              <Link href="/register" className="rounded-full border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">
                Create Account
              </Link>
            </div>
          </div>
        </header>
      )}

      <main className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-8 lg:grid-cols-[1fr_360px]">
        <section>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search cement, steel, cable..." className="w-72 rounded-lg border border-zinc-300 bg-white px-3 py-2" />
            <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)} className="rounded-lg border border-zinc-300 bg-white px-3 py-2">
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <select value={sortBy} onChange={(event) => setSortBy(event.target.value as SortValue)} className="rounded-lg border border-zinc-300 bg-white px-3 py-2">
              <option value="newest">Newest</option>
              <option value="popular">Most Reacted</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
            <button type="button" onClick={() => loadProducts(categoryId, q, sortBy, true)} disabled={filtering} className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-zinc-400">{filtering ? "Filtering..." : "Apply filters"}</button>
          </div>

          {feedback ? (
            <p className={`mb-4 rounded-lg border p-3 text-sm ${feedback.type === "error" ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
              {feedback.text}
            </p>
          ) : null}

          {!user ? (
            <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
              You are browsing as a guest. Product reactions are enabled. Sign in to add products to cart and checkout.
            </p>
          ) : null}

          {!canBuy && user ? (
            <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Your role is `{user.role}`. Catalog browsing is available, but purchasing actions are disabled for this role.
            </p>
          ) : null}

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <article key={product.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                <Image src={product.imageUrl || "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=1200&q=80"} alt={product.title} width={640} height={256} className="h-40 w-full object-cover" sizes="(max-width: 768px) 100vw, 33vw" />
                <div className="space-y-3 p-4">
                  <p className="text-xs font-medium uppercase tracking-[0.15em] text-zinc-500">{product.category.name}</p>
                  <h3 className="text-lg font-semibold text-zinc-900">{product.title}</h3>
                  <p className="text-sm text-zinc-600">{product.description}</p>
                  <p className="text-sm text-zinc-600">Seller: <span className="font-semibold text-zinc-800">{product.seller.tradeName}</span></p>
                  <p className="text-sm text-zinc-600">Min order: {product.minOrderQuantity} {product.unit}</p>
                  <p className="text-xs text-zinc-500">Listed: {new Date(product.createdAt).toLocaleDateString()}</p>
                  <div className="flex items-center justify-between">
                    <p className="text-xl font-bold text-zinc-900">{money(product.unitPrice)}</p>
                    <button onClick={() => addToCart(product)} type="button" disabled={!canBuy || cartBusy} className="rounded-full bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-zinc-300">
                      {canBuy ? "Add to Cart" : "View Only"}
                    </button>
                  </div>
                  <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                      Reactions ({product.reactions.total})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {reactionOptions.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() => setProductReaction(product, option.value)}
                          disabled={Boolean(reactionBusy[product.id])}
                          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${product.myReaction === option.value ? "bg-zinc-900 text-white" : "border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"} disabled:cursor-not-allowed disabled:opacity-70`}
                        >
                          {option.label} ({product.reactions[option.value]})
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-zinc-500">{product.fulfillmentMethods.map(titleizeMethod).join(" | ")}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {canBuy ? (
          <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm lg:sticky lg:top-24">
            <h2 className="text-xl font-semibold text-zinc-900">Cart & Checkout</h2>
            <p className="text-sm text-zinc-500">Buyer: {buyerUser!.name}</p>

            <div className="mt-4 space-y-3">
              {cart?.items.length ? cart.items.map((item) => (
                <div key={item.id} className="rounded-xl border border-zinc-200 p-3">
                  <p className="font-medium text-zinc-900">{item.productTitle}</p>
                  <p className="text-sm text-zinc-600">{money(item.unitPrice)} / {item.unit}</p>
                  <div className="mt-2 flex items-center gap-2">
                    <input type="number" min={1} value={pendingQty[item.id] ?? item.quantity} onChange={(event) => setPendingQty((current) => ({ ...current, [item.id]: Number(event.target.value) }))} onBlur={() => {
                      const next = pendingQty[item.id] ?? item.quantity;
                      if (next !== item.quantity) updateItemQty(item.id, next);
                    }} disabled={cartBusy} className="w-20 rounded border border-zinc-300 px-2 py-1 disabled:bg-zinc-100" />
                    <button type="button" onClick={() => removeItem(item.id)} disabled={cartBusy} className="text-xs font-semibold text-red-600 disabled:text-zinc-400">Remove</button>
                  </div>
                </div>
              )) : <p className="text-sm text-zinc-500">No items yet.</p>}
            </div>

            <div className="mt-5 space-y-3 border-t border-zinc-200 pt-4">
              <label className="block text-sm font-medium text-zinc-700">Fulfillment
                <select value={fulfillmentMethod} onChange={(event) => setFulfillmentMethod(event.target.value)} className="mt-1 w-full rounded border border-zinc-300 px-3 py-2">
                  {fulfillmentMethods.map((method) => <option key={method} value={method}>{titleizeMethod(method)}</option>)}
                </select>
              </label>

              <label className="block text-sm font-medium text-zinc-700">Payment
                <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)} className="mt-1 w-full rounded border border-zinc-300 px-3 py-2">
                  {paymentMethods.map((method) => <option key={method} value={method}>{titleizeMethod(method)}</option>)}
                </select>
              </label>

              {fulfillmentMethod !== "PICKUP" ? (
                <label className="block text-sm font-medium text-zinc-700">Delivery address
                  <select value={addressId} onChange={(event) => setAddressId(event.target.value)} className="mt-1 w-full rounded border border-zinc-300 px-3 py-2">
                    {buyerUser!.addresses.map((address) => (
                      <option key={address.id} value={address.id}>{address.label} - {address.city}, {address.state}</option>
                    ))}
                  </select>
                </label>
              ) : null}

              <p className="text-sm font-semibold text-zinc-900">Subtotal: {money(cart?.subtotal ?? 0)}</p>
              {!checkoutAllowed ? (<p className="text-xs text-red-600">Some items do not support the selected fulfillment method.</p>) : null}
              <button type="button" onClick={checkout} disabled={!checkoutAllowed || checkoutLoading || cartBusy} className="w-full rounded-lg bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-zinc-300">
                {checkoutLoading ? "Placing order..." : "Place order"}
              </button>
            </div>
          </aside>
        ) : (
          <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
            {!user ? (
              <>
                <h2 className="text-xl font-semibold text-zinc-900">Guest Actions</h2>
                <p className="mt-2 text-sm text-zinc-600">
                  Sign in or create an account to unlock cart, checkout, and order tracking.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link href="/login" className="inline-flex rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700">
                    Sign In
                  </Link>
                  <Link href="/register" className="inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100">
                    Create Account
                  </Link>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold text-zinc-900">Buyer Actions</h2>
                <p className="mt-2 text-sm text-zinc-600">
                  Purchasing actions are available only for buyer-enabled accounts. Your current role is `{user.role}`.
                </p>
                <Link href="/seller" className="mt-4 inline-flex rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100">
                  Open Seller Console
                </Link>
              </>
            )}
          </aside>
        )}
      </main>
    </div>
  );
}
