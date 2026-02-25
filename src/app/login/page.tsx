"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { clearBootstrapCache } from "@/lib/client-bootstrap";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Login failed");
      }

      clearBootstrapCache();
      const next = typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("next") || "/"
        : "/";
      router.push(next);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Login failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,_#fff7ed,_#ffffff_45%,_#ecfeff)] px-4 py-10">
      <main className="mx-auto w-full max-w-md rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">BuildExchange Pro</p>
        <h1 className="mt-3 text-3xl font-bold text-zinc-900">Sign In</h1>
        <p className="mt-2 text-sm text-zinc-600">Access your buyer or seller workspace.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block text-sm font-medium text-zinc-700">Email
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Password
            <input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          {error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}

          <button type="submit" disabled={loading} className="w-full rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:bg-zinc-400">
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="mt-5 text-sm text-zinc-600">No account yet? <Link className="font-semibold text-zinc-900" href="/register">Create one</Link></p>
        <p className="mt-3 text-xs text-zinc-500">Demo login: `buyer@atlascontractors.com` / `Password@123`</p>
      </main>
    </div>
  );
}
