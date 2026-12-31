"use client";

import { useCallback, useEffect, useState } from "react";
import { formatRupee } from "@/lib/format-rupee";
import type { OwnerReport } from "@/lib/owner-reports";
import { startClientPoll } from "@/lib/client-poll";
import { safeReadJson } from "@/lib/app-error";

export function OwnerCustomersPanel({ slug, report }: { slug: string; report: OwnerReport }) {
  const [points, setPoints] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const response = await fetch(`/api/owner/features?slug=${encodeURIComponent(slug)}`, {
      cache: "no-store",
      credentials: "same-origin",
    });
    const data = await safeReadJson<{ loyalty?: { phone: string; points: number }[] }>(response);
    if (!response.ok || !data?.ok) return;
    const next: Record<string, number> = {};
    for (const row of data.loyalty || []) next[row.phone] = row.points;
    setPoints(next);
  }, [slug]);

  useEffect(() => startClientPoll(load, 10000), [load]);

  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
      <h2 className="text-lg font-semibold">Customers</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Guests from table and takeaway orders, with visit count, paid spend, and loyalty points.</p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs text-[#8b93a7]">
            <tr>
              <th className="pb-3 font-medium">Name</th>
              <th className="pb-3 font-medium">Phone</th>
              <th className="pb-3 font-medium">Visits</th>
              <th className="pb-3 font-medium">Paid spend</th>
              <th className="pb-3 font-medium">Points</th>
              <th className="pb-3 font-medium">Last visit</th>
            </tr>
          </thead>
          <tbody>
            {report.customers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-[#8b93a7]">No customers yet.</td>
              </tr>
            ) : (
              report.customers.map((customer) => (
                <tr key={customer.key} className="border-t border-[#f0f2f7]">
                  <td className="py-3 font-semibold">{customer.name}</td>
                  <td className="py-3">{customer.phone || "—"}</td>
                  <td className="py-3">{customer.visits}</td>
                  <td className="py-3 font-semibold">{formatRupee(customer.spent)}</td>
                  <td className="py-3 font-semibold">{customer.phone ? points[customer.phone] || 0 : 0}</td>
                  <td className="py-3 text-[#8b93a7]">
                    {new Date(customer.lastVisit).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
