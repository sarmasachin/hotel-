"use client";

import { useState } from "react";

export function usePagination<T>(items: T[], defaultSize: number, resetKey = "") {
  const [state, setState] = useState({ page: 1, size: defaultSize, key: resetKey });
  const activePage = state.key === resetKey ? state.page : 1;
  const pageSize = state.size;
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(activePage, totalPages));
  const start = (page - 1) * pageSize;
  const paged = items.slice(start, start + pageSize);

  const setPage = (next: number) => {
    setState((prev) => ({ page: Math.max(1, Math.min(next, totalPages)), size: prev.size, key: resetKey }));
  };
  const setPageSize = (nextSize: number) => {
    setState({ page: 1, size: nextSize, key: resetKey });
  };

  return { paged, page, pageSize, total, totalPages, setPage, setPageSize };
}

function pageTokens(current: number, totalPages: number): (number | "dots")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | "dots")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(totalPages - 1, current + 1);
  if (start > 2) pages.push("dots");
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages - 1) pages.push("dots");
  pages.push(totalPages);
  return pages;
}

export function HoPagination({
  page,
  pageSize,
  total,
  totalPages,
  pageSizeOptions = [10, 20, 50],
  onPage,
  onPageSize,
  itemLabel = "items",
  tone = "owner",
}: {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  pageSizeOptions?: number[];
  onPage: (next: number) => void;
  onPageSize: (next: number) => void;
  itemLabel?: string;
  tone?: "owner" | "desk";
}) {
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const tokens = pageTokens(page, totalPages);
  const showControls = totalPages > 1;
  const sizeChoices = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  const shellCls =
    tone === "desk"
      ? "mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e6ebf4] bg-white px-4 py-3 text-xs text-[#5d6578]"
      : "mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e8ecf4] bg-[#fbfcfe] px-4 py-3 text-xs text-[#64748b] shadow-[0_4px_14px_rgba(19,22,43,0.03)]";

  return (
    <nav className={shellCls} aria-label={`${itemLabel} pagination`}>
      <p className="font-medium tabular-nums">
        Showing <span className="font-bold text-[#13162b]">{start}–{end}</span> of{" "}
        <span className="font-bold text-[#13162b]">{total}</span> {itemLabel}
      </p>

      {showControls ? (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPage(page - 1)}
            aria-label="Previous page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe2ee] bg-white text-sm font-bold text-[#334155] transition hover:bg-[#f1f5f9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            ‹
          </button>

          <span className="px-2 text-xs font-semibold tabular-nums text-[#334155] sm:hidden">
            {page} / {totalPages}
          </span>

          <div className="hidden items-center gap-1 sm:flex">
            {tokens.map((token, idx) =>
              token === "dots" ? (
                <span key={`dots-${idx}`} className="px-1.5 text-xs font-semibold text-[#94a3b8]">
                  …
                </span>
              ) : (
                <button
                  key={token}
                  type="button"
                  aria-current={token === page ? "page" : undefined}
                  onClick={() => onPage(token)}
                  className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-bold tabular-nums transition ${
                    token === page
                      ? "bg-gradient-to-r from-[#6d5efc] to-[#4f46e5] text-white shadow-[0_6px_14px_rgba(109,94,252,0.28)]"
                      : "border border-[#e2e8f2] bg-white text-[#475569] hover:border-[#cbd5e1] hover:bg-[#f4f6fb]"
                  }`}
                >
                  {token}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPage(page + 1)}
            aria-label="Next page"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#dbe2ee] bg-white text-sm font-bold text-[#334155] transition hover:bg-[#f1f5f9] disabled:cursor-not-allowed disabled:opacity-40"
          >
            ›
          </button>
        </div>
      ) : null}

      <label className="inline-flex items-center gap-2 font-medium text-[#64748b]">
        <span className="hidden sm:inline">Per page</span>
        <select
          value={pageSize}
          aria-label={`Rows per page for ${itemLabel}`}
          onChange={(event) => onPageSize(Number(event.target.value))}
          className="h-8 rounded-lg border border-[#dbe2ee] bg-white px-2 text-xs font-bold tabular-nums text-[#13162b] outline-none focus:border-[#6d5efc]"
        >
          {sizeChoices.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
    </nav>
  );
}
