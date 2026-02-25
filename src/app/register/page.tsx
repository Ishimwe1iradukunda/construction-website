"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { clearBootstrapCache } from "@/lib/client-bootstrap";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "BUYER",
    companyName: "",
    phone: "",
    line1: "",
    city: "",
    state: "",
    postalCode: "",
  });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error?.formErrors?.[0] || payload.error || "Registration failed");
      }

      clearBootstrapCache();
      router.push("/");
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Registration failed");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[linear-gradient(160deg,_#ecfeff,_#ffffff_45%,_#fff7ed)] px-4 py-10">
      <main className="mx-auto w-full max-w-2xl rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-600">BuildExchange Pro</p>
        <h1 className="mt-3 text-3xl font-bold text-zinc-900">Create Account</h1>
        <p className="mt-2 text-sm text-zinc-600">Set up a secure buyer or seller account in minutes.</p>

        <form onSubmit={onSubmit} className="mt-6 grid gap-4 md:grid-cols-2">
          <label className="block text-sm font-medium text-zinc-700">Full name
            <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Business email
            <input type="email" required value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Password
            <input type="password" required minLength={8} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Account type
            <select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2">
              <option value="BUYER">Buyer</option>
              <option value="SELLER">Seller</option>
            </select>
          </label>

          <label className="block text-sm font-medium text-zinc-700">Company name
            <input value={form.companyName} onChange={(event) => setForm({ ...form, companyName: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Phone
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700 md:col-span-2">Address line
            <input required value={form.line1} onChange={(event) => setForm({ ...form, line1: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">City
            <input required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">State
            <input required value={form.state} onChange={(event) => setForm({ ...form, state: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          <label className="block text-sm font-medium text-zinc-700">Postal code
            <input required value={form.postalCode} onChange={(event) => setForm({ ...form, postalCode: event.target.value })} className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2" />
          </label>

          {error ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 md:col-span-2">{error}</p> : null}

          <button type="submit" disabled={loading} className="rounded-xl bg-zinc-900 px-4 py-3 text-sm font-semibold text-white disabled:bg-zinc-400 md:col-span-2">
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>

        <p className="mt-5 text-sm text-zinc-600">Already have an account? <Link className="font-semibold text-zinc-900" href="/login">Sign in</Link></p>
      </main>
    </div>
  );
}
