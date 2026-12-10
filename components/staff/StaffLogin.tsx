"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { staffHomePath } from "@/lib/paths";

type DemoAccount = {
  email: string;
  password: string;
  role: string;
  name: string;
  venue?: string;
  slug?: string;
};

type VenueTab = "restaurant" | "hotel";

export function StaffLogin({ defaultSlug = "annapurna" }: { defaultSlug?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demos, setDemos] = useState<DemoAccount[]>([]);
  const [venueTab, setVenueTab] = useState<VenueTab>("restaurant");

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/staff/demo-hints", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { ok?: boolean; accounts?: DemoAccount[] } | null) => {
        if (cancelled || !data?.ok || !Array.isArray(data.accounts)) return;
        setDemos(data.accounts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const visibleDemos = useMemo(
    () => demos.filter((entry) => (entry.venue || "restaurant") === venueTab),
    [demos, venueTab],
  );

  const highlight = useMemo(() => {
    return visibleDemos.find((entry) => entry.role === "reception") || visibleDemos[0];
  }, [visibleDemos]);

  useEffect(() => {
    if (!highlight) return;
    setEmail(highlight.email);
    setPassword(highlight.password);
  }, [highlight]);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/staff/login", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        user?: {
          slug: string;
          role: "kitchen" | "reception" | "owner";
          venue?: "restaurant" | "hotel";
        };
      };
      if (!response.ok || !data.ok || !data.user) {
        setError(data.error || "Could not sign in.");
        setBusy(false);
        return;
      }
      const venue = data.user.venue || "restaurant";
      router.replace(staffHomePath(data.user.role, data.user.slug || defaultSlug, venue));
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
    }
  }

  function fill(account: DemoAccount) {
    setEmail(account.email);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="min-h-dvh bg-white text-neutral-900">
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 py-10">
        <p className="text-sm text-neutral-500">Staff only</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          Pick restaurant or hotel, then sign in. Guests use table / room QR — never this page.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2" role="tablist" aria-label="Venue">
          {(
            [
              ["restaurant", "Restaurant"],
              ["hotel", "Hotel"],
            ] as const
          ).map(([id, label]) => {
            const selected = venueTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setVenueTab(id)}
                className={`h-11 rounded-full text-sm font-semibold ${
                  selected ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <form onSubmit={onSubmit} className="mt-8 space-y-4" autoComplete="on">
          <label className="block text-sm text-neutral-600">
            Email / ID
            <input
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              type="email"
              name="email"
              autoComplete="username"
              required
              maxLength={120}
              spellCheck={false}
              className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
            />
          </label>
          <label className="block text-sm text-neutral-600">
            Password
            <input
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              name="password"
              autoComplete="current-password"
              required
              minLength={8}
              maxLength={200}
              className="mt-1 h-12 w-full rounded-xl border border-neutral-300 px-3 text-base text-neutral-900"
            />
          </label>
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
          <button
            type="submit"
            disabled={busy}
            className="h-12 w-full rounded-full bg-neutral-900 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>

        {/* TEMP: remove this block later */}
        {highlight ? (
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            <p className="font-semibold capitalize">
              {venueTab} {highlight.role} login (temporary)
            </p>
            <p className="mt-1 break-all">
              <span className="font-medium">ID:</span> {highlight.email}
            </p>
            <p className="mt-1 break-all">
              <span className="font-medium">Password:</span> {highlight.password}
            </p>
            <button
              type="button"
              onClick={() => fill(highlight)}
              className="mt-3 h-10 w-full rounded-full border border-amber-300 bg-white text-sm font-semibold"
            >
              Fill ID / password
            </button>
          </div>
        ) : null}

        {/* TEMP: remove this staff list later */}
        {visibleDemos.length > 0 ? (
          <div className="mt-6 rounded-3xl border border-neutral-200 px-5 py-5">
            <p className="text-sm font-semibold text-neutral-900">
              {venueTab === "hotel" ? "Hotel" : "Restaurant"} staff (temporary)
            </p>
            <ul className="mt-3 space-y-3 text-sm text-neutral-600">
              {visibleDemos.map((account) => (
                <li key={account.email}>
                  <button
                    type="button"
                    onClick={() => fill(account)}
                    className="w-full rounded-2xl border border-neutral-200 px-3 py-3 text-left hover:bg-neutral-50"
                  >
                    <span className="block font-semibold capitalize text-neutral-900">
                      {account.role}
                      {account.slug ? ` · ${account.slug}` : ""}
                    </span>
                    <span className="mt-0.5 block break-all">ID: {account.email}</span>
                    <span className="mt-0.5 block break-all">Password: {account.password}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
