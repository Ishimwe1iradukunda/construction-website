"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { TopNav } from "@/components/top-nav";
import { getBootstrap } from "@/lib/client-bootstrap";
import { money } from "@/lib/format";
import { canRoleBuy, canRoleSell, canRoleViewOrders } from "@/lib/permissions";
import type { ProductReactionValue } from "@/lib/reactions";
import { BootstrapPayload, ProductDto } from "@/lib/types";

const reactionOptions: Array<{ value: ProductReactionValue; label: string }> = [
  { value: "LIKE", label: "Like" },
  { value: "LOVE", label: "Love" },
  { value: "INTERESTED", label: "Interested" },
];

type Feedback = {
  type: "error";
  text: string;
} | null;

export default function Home() {
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null | undefined>(undefined);
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [reactionBusy, setReactionBusy] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const init = async () => {
      setProductsLoading(true);
      try {
        const [workspace, productsResponse] = await Promise.all([
          getBootstrap().catch(() => null),
          fetch("/api/products"),
        ]);

        if (!productsResponse.ok) {
          throw new Error("Unable to load products");
        }

        const payload = (await productsResponse.json()) as { products: ProductDto[] };
        setBootstrap(workspace);
        setProducts(payload.products);
      } catch (error) {
        setBootstrap(null);
        setProducts([]);
        setFeedback({
          type: "error",
          text: error instanceof Error ? error.message : "Failed to load products",
        });
      } finally {
        setProductsLoading(false);
      }
    };

    init();
  }, []);

  const reactToProduct = async (product: ProductDto, reaction: ProductReactionValue) => {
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
        reactions: ProductDto["reactions"];
        myReaction: ProductDto["myReaction"];
      };

      if (!response.ok) {
        throw new Error("Unable to save reaction");
      }

      setProducts((current) =>
        current.map((entry) =>
          entry.id === product.id
            ? {
                ...entry,
                reactions: payload.reactions,
                myReaction: payload.myReaction,
              }
            : entry,
        ),
      );
    } catch (error) {
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "Failed to save reaction",
      });
    } finally {
      setReactionBusy((current) => ({ ...current, [product.id]: false }));
    }
  };

  if (bootstrap === undefined || productsLoading) {
    return <main className="p-8">Loading workspace...</main>;
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_#fed7aa,_#fff7ed_45%,_#ffffff_75%)]">
      {bootstrap ? (
        <TopNav user={bootstrap.user} />
      ) : (
        <header className="border-b border-zinc-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3">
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

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8">
        <section className="rounded-3xl border border-orange-200 bg-white/80 p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">
            {bootstrap ? "Welcome Back" : "B2B Construction Trade Hub"}
          </p>
          <h2 className="mt-3 max-w-2xl text-4xl font-bold tracking-tight text-zinc-900">
            {bootstrap
              ? `${bootstrap.user.name}, manage your construction trading operations.`
              : "Browse live construction materials before creating your account."}
          </h2>
          <p className="mt-4 max-w-3xl text-zinc-700">
            {bootstrap
              ? "Use buyer and seller modules with secure account access and role-based operations."
              : "Guest browsing is open on the home page. You can react to products, then sign in to place orders."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {!bootstrap ? (
              <>
                <Link href="/login" className="rounded-full bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700">
                  Sign In To Buy
                </Link>
                <Link href="/register" className="rounded-full border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">
                  Create Account
                </Link>
              </>
            ) : null}
            {bootstrap && canRoleBuy(bootstrap.user.role) ? (
              <Link href="/catalog" className="rounded-full bg-zinc-900 px-5 py-3 text-sm font-semibold text-white hover:bg-zinc-700">
                Start Buying
              </Link>
            ) : null}
            {bootstrap && canRoleSell(bootstrap.user.role) ? (
              <Link href="/seller" className="rounded-full border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">
                Manage Seller Inventory
              </Link>
            ) : null}
            {bootstrap && canRoleViewOrders(bootstrap.user.role) ? (
              <Link href="/orders" className="rounded-full border border-zinc-300 px-5 py-3 text-sm font-semibold text-zinc-800 hover:bg-zinc-100">
                Track Orders
              </Link>
            ) : null}
          </div>
        </section>

        {feedback ? (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {feedback.text}
          </p>
        ) : null}

        <section className="rounded-3xl border border-zinc-200 bg-white/85 p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h3 className="text-2xl font-semibold text-zinc-900">Products</h3>
            <p className="text-sm text-zinc-600">
              {bootstrap ? "React to any product below." : "Guest mode: browsing and reactions are enabled."}
            </p>
          </div>

          {products.length === 0 ? (
            <p className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
              No products available yet.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {products.map((product) => (
                <article key={product.id} className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
                  <Image src={product.imageUrl || "https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=1200&q=80"} alt={product.title} width={640} height={256} className="h-44 w-full object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
                  <div className="space-y-2 p-4">
                    <p className="text-xs font-medium uppercase tracking-[0.15em] text-zinc-500">{product.category.name}</p>
                    <h4 className="text-lg font-semibold text-zinc-900">{product.title}</h4>
                    <p className="text-sm text-zinc-600">{product.description}</p>
                    <p className="text-sm text-zinc-600">
                      Seller: <span className="font-semibold text-zinc-800">{product.seller.tradeName}</span>
                    </p>
                    <div className="flex items-center justify-between pt-1">
                      <p className="text-xl font-bold text-zinc-900">{money(product.unitPrice)}</p>
                      <p className="text-xs text-zinc-500">Min order: {product.minOrderQuantity} {product.unit}</p>
                    </div>
                    <div className="pt-2">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">
                        Reactions ({product.reactions.total})
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {reactionOptions.map((option) => (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() => reactToProduct(product, option.value)}
                            disabled={Boolean(reactionBusy[product.id])}
                            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${product.myReaction === option.value ? "bg-zinc-900 text-white" : "border border-zinc-300 text-zinc-700 hover:bg-zinc-100"} disabled:cursor-not-allowed disabled:opacity-70`}
                          >
                            {option.label} ({product.reactions[option.value]})
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
