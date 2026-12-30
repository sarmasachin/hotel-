"use client";

import Link from "next/link";

export function Gate({
  title,
  detail,
  href,
  action,
}: {
  title: string;
  detail: string;
  href: string;
  action: string;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#f4f6fb] px-6 py-16 text-[#1f2430]">
      <div className="w-full max-w-md rounded-2xl bg-white px-6 py-10 text-center shadow-[0_8px_24px_rgba(31,36,48,0.04)]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7c5cfc]">Hotel OS</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-[#8b93a7]">{detail}</p>
        <Link href={href} className="mt-8 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#7c5cfc] text-sm font-semibold text-white">
          {action}
        </Link>
      </div>
    </div>
  );
}

export function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
