"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { HoNotice } from "@/components/hotel/HotelOwnerUi";
import { friendlyFetchError, responseError, safeReadJson } from "@/lib/hotel-owner-error";

export function HotelOwnerPasswordForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setOk("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirm password don't match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/hotel-owner/staff", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": readBrowserCookie("rqm_staff_csrf"),
        },
        body: JSON.stringify({
          slug,
          action: "change_own_password",
          currentPassword,
          newPassword,
        }),
      });
      const data = await safeReadJson<object>(response);
      if (!response.ok || !data?.ok) {
        setError(responseError(response, data, "Couldn't change your password right now. Please try again."));
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setOk("Password changed. Sign in again.");
      window.setTimeout(() => {
        router.replace(`/login?venue=hotel&next=${encodeURIComponent(`/hotel-owner?slug=${slug}`)}`);
        router.refresh();
      }, 800);
    } catch (err) {
      setError(friendlyFetchError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(event) => void save(event)} className="ho-card p-5">
      <h2 className="text-lg font-semibold tracking-tight">Your password</h2>
      <p className="mt-1 text-sm text-[#8b93a7]">Change the owner login password. Staff resets stay on each staff row.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-sm text-[#5d6578]">
          Current password
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
            minLength={8}
            maxLength={200}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-sm text-[#5d6578]">
          New password
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            required
            minLength={10}
            maxLength={200}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
        <label className="block text-sm text-[#5d6578]">
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
            minLength={10}
            maxLength={200}
            className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] px-3 text-sm"
          />
        </label>
      </div>
      {error ? (
        <div className="mt-3">
          <HoNotice tone="error">{error}</HoNotice>
        </div>
      ) : null}
      {ok ? (
        <div className="mt-3">
          <HoNotice tone="ok">{ok}</HoNotice>
        </div>
      ) : null}
      <button type="submit" disabled={busy} className="ho-btn mt-4">
        {busy ? "Saving…" : "Change password"}
      </button>
    </form>
  );
}

function readBrowserCookie(name: string) {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const index = part.indexOf("=");
    if (index === -1) continue;
    if (part.slice(0, index) === name) return decodeURIComponent(part.slice(index + 1));
  }
  return "";
}
