"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { BackToWebsite } from "@/components/BackToWebsite";
import { RoomCheckinGate } from "@/components/hotel/RoomCheckinGate";
import { HotelGuestFeedback } from "@/components/hotel/HotelGuestFeedback";
import { HotelGuestRequests } from "@/components/hotel/HotelGuestRequests";
import { RoomServicePanel } from "@/components/hotel/RoomServicePanel";
import { clearHotelOrder, hotelScope } from "@/lib/hotel-cart";
import { clearHotelUnlock, getHotelUnlock, setHotelUnlock } from "@/lib/hotel-auth";
import { parseGuestContact } from "@/lib/hotel-contact";
import { type DemoHotel, type DemoHotelPublic } from "@/lib/demo-hotel";
import { getStayPhase, type StayPhase } from "@/lib/hotel-stay";
import { useHydrated } from "@/lib/use-guest-session";

type Tab = "service" | "wifi" | null;

export function RoomHome({ hotel }: { hotel: DemoHotelPublic }) {
  const [tab, setTab] = useState<Tab>(null);
  const [copied, setCopied] = useState(false);
  const motion = useHydrated();
  const [serviceReset, setServiceReset] = useState(0);
  const [privateHotel, setPrivateHotel] = useState<DemoHotel | null>(null);
  const [unlockSession, setUnlockSession] = useState("");
  const [authReady, setAuthReady] = useState(false);
  const [stayPhase, setStayPhase] = useState<StayPhase>("active");
  const [contact, setContact] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState("");
  /* --- OTP state (commented out — restore when enabling OTP later) ---
  const [otpOpen, setOtpOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpHint, setOtpHint] = useState("");
  const [demoCode, setDemoCode] = useState("");
  --- End OTP state --- */

  async function loadPrivate(sessionId: string): Promise<DemoHotel | null> {
    const res = await fetch("/api/hotel/room/private", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: hotel.slug,
        token: hotel.roomToken,
        unlockSession: sessionId,
      }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      hotel?: DemoHotel;
      stayPhase?: StayPhase;
    };
    if (data.stayPhase) setStayPhase(data.stayPhase);
    if (!res.ok || !data.ok || !data.hotel) {
      clearHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId);
      setUnlockSession("");
      setPrivateHotel(null);
      return null;
    }
    setPrivateHotel(data.hotel);
    setUnlockSession(sessionId);
    return data.hotel;
  }

  useEffect(() => {
    const start = window.setTimeout(() => {
      const phase = getStayPhase(hotel);
      setStayPhase(phase);
      if (phase !== "active") {
        clearHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId);
        setPrivateHotel(null);
        setUnlockSession("");
        setTab(null);
        setAuthReady(true);
        return;
      }
      const existing = getHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId);
      if (!existing) {
        setAuthReady(true);
        return;
      }
      void loadPrivate(existing).finally(() => setAuthReady(true));
    }, 0);
    return () => window.clearTimeout(start);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/token stay only
  }, [hotel.slug, hotel.roomToken, hotel.stayId, hotel.checkInAt, hotel.checkOutAt]);

  useEffect(() => {
    const tick = () => {
      const phase = getStayPhase(hotel);
      setStayPhase(phase);
      if (phase !== "active") {
        clearHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId);
        setPrivateHotel(null);
        setUnlockSession("");
        setTab(null);
        // setOtpOpen(false); // Restore when enabling OTP later
        setContact("");
      }
    };
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [hotel]);

  const unlocked = Boolean(privateHotel) && stayPhase === "active";

  async function copyPassword() {
    if (!privateHotel || !unlocked) return;
    try {
      await navigator.clipboard.writeText(privateHotel.wifiPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function openTab(next: Exclude<Tab, null>) {
    if (!unlocked) return;
    setTab((current) => (current === next ? null : next));
    setCopied(false);
  }

  async function openRoomService() {
    if (!unlocked || !privateHotel || !unlockSession) return;
    setCopied(false);
    if (tab === "service") {
      clearHotelOrder(hotelScope(privateHotel.slug, privateHotel.roomToken, privateHotel.stayId));
      setServiceReset((value) => value + 1);
      return;
    }
    // Refresh private payload so owner menu/control changes show live.
    const fresh = await loadPrivate(unlockSession);
    if (!fresh) return;
    if (fresh.roomServiceOpen === false) return;
    setTab("service");
  }

  async function sendCheckinOtp() {
    if (otpBusy || stayPhase !== "active") return;
    const checked = parseGuestContact(contact);
    if (!checked.ok) {
      setOtpError(checked.error);
      return;
    }
    setOtpBusy(true);
    setOtpError("");
    try {
      const res = await fetch("/api/hotel/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: hotel.slug,
          token: hotel.roomToken,
          purpose: "checkin",
          contact: contact.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        verified?: boolean;
        error?: string;
        emailedTo?: string;
        demoCode?: string;
        stayPhase?: StayPhase;
        unlockSession?: string;
      };
      if (data.stayPhase) setStayPhase(data.stayPhase);
      if (!res.ok || !data.ok) {
        setOtpError(data.error || "Could not verify your booking.");
        return;
      }
      if (data.verified && data.unlockSession) {
        setHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId, data.unlockSession);
        const loaded = await loadPrivate(data.unlockSession);
        if (!loaded) {
          setOtpError("Could not load room details.");
          return;
        }
        setContact("");
        setOtpError("");
        return;
      }
      setOtpError("Could not verify your booking.");
      /* --- OTP response handling (commented out — restore when enabling OTP later) ---
      setOtpHint(
        data.emailedTo ? `Code sent to ${data.emailedTo}` : "Code sent to your booking email.",
      );
      if (data.demoCode) setDemoCode(data.demoCode);
      setOtpOpen(true);
      --- End OTP response handling --- */
    } catch {
      setOtpError("Network error. Try again.");
    } finally {
      setOtpBusy(false);
    }
  }

  /* --- OTP confirm & change-contact handlers (commented out — restore when enabling OTP later) ---
  function changeContact() {
    setOtpOpen(false);
    setOtpCode("");
    setOtpError("");
    setOtpHint("");
    setDemoCode("");
  }

  async function confirmCheckinOtp() {
    if (otpBusy || stayPhase !== "active") return;
    setOtpBusy(true);
    setOtpError("");
    try {
      const res = await fetch("/api/hotel/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: hotel.slug,
          token: hotel.roomToken,
          purpose: "checkin",
          code: otpCode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        stayPhase?: StayPhase;
        unlockSession?: string;
      };
      if (data.stayPhase) setStayPhase(data.stayPhase);
      if (!res.ok || !data.ok || !data.unlockSession) {
        setOtpError(data.error || "Wrong OTP.");
        return;
      }
      setHotelUnlock(hotel.slug, hotel.roomToken, hotel.stayId, data.unlockSession);
      const loaded = await loadPrivate(data.unlockSession);
      if (!loaded) {
        setOtpError("Could not load room details.");
        return;
      }
      setOtpOpen(false);
      setContact("");
      setOtpCode("");
      setDemoCode("");
      setOtpHint("");
    } catch {
      setOtpError("Network error. Try again.");
    } finally {
      setOtpBusy(false);
    }
  }
  --- End OTP confirm & change-contact handlers --- */

  const serviceOpen = unlocked && tab === "service";
  const wifiOpen = unlocked && tab === "wifi";
  const displayName = unlocked && privateHotel ? privateHotel.guestName : hotel.guestNameMasked;

  if (!authReady) {
    return <div className="min-h-dvh bg-[#0f1419]" />;
  }

  return (
    <div
      className={`relative min-h-dvh bg-[#0f1419] text-[#f4efe6] ${
        serviceOpen ? "overflow-y-auto" : "overflow-hidden"
      }`}
    >
      <Image src={hotel.heroImage} alt="" fill priority sizes="100vw" className="object-cover" />
      <div
        className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/45 to-black/80"
        aria-hidden
      />

      <div className="relative z-10 mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-14">
        <BackToWebsite className="mb-4 text-sm font-semibold text-[#f4efe6] underline underline-offset-4" />
        <p
          className={`${motion ? "hotel-fade-up" : ""} text-[2.75rem] leading-none tracking-tight text-[#f4efe6]`}
          style={{ fontFamily: "var(--font-hotel-display), serif" }}
        >
          {hotel.name}
        </p>
        <h1
          className={`${motion ? "hotel-fade-up-delay-1" : ""} mt-5 text-3xl font-medium tracking-tight text-[#f4efe6]`}
          style={{ fontFamily: "var(--font-hotel-display), serif" }}
        >
          Welcome in
        </h1>
        <p
          className={`${motion ? "hotel-fade-up-delay-2" : ""} mt-3 max-w-xs text-sm leading-6 text-[#d8d0c4]`}
          style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
        >
          {unlocked && privateHotel
            ? `${privateHotel.roomLabel}${privateHotel.roomType ? ` · ${privateHotel.roomType}` : ""}`
            : "Guest room"}
          <span className="mx-2 text-[#8a8278]">·</span>
          Ask for anything from your phone
        </p>

        <p
          className={`${motion ? "hotel-fade-up-delay-3" : ""} mt-8 text-center text-2xl font-semibold tracking-tight text-white`}
          style={{
            fontFamily: "var(--font-hotel-display), serif",
            textShadow: "0 1px 8px rgba(0,0,0,0.75)",
            letterSpacing: unlocked ? undefined : "0.12em",
          }}
        >
          {displayName}
        </p>

        {!unlocked ? (
          <RoomCheckinGate
            stayPhase={stayPhase}
            contact={contact}
            otpBusy={otpBusy}
            otpError={otpError}
            onContact={(value) => {
              setContact(value);
              if (otpError) setOtpError("");
            }}
            onSendOtp={sendCheckinOtp}
            /* --- OTP props (commented out — restore when enabling OTP later) ---
            otpOpen={otpOpen}
            otpCode={otpCode}
            otpHint={otpHint}
            demoCode={demoCode}
            onConfirmOtp={confirmCheckinOtp}
            onOtpCode={setOtpCode}
            onChangeContact={changeContact}
            --- End OTP props --- */
          />
        ) : null}

        {unlocked && privateHotel ? (
          <div
            className="mt-5 flex flex-col gap-3"
            style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
          >
            {privateHotel.roomServiceOpen === false ? (
              <div className="rounded-2xl border border-[#f4efe6]/25 bg-black/30 px-4 py-4 text-center">
                <p className="text-sm font-semibold text-[#f4efe6]">Room service closed</p>
                <p className="mt-1 text-xs text-[#d8d0c4]">Please call reception for help.</p>
              </div>
            ) : (
              <button
                type="button"
                aria-expanded={serviceOpen}
                onClick={() => void openRoomService()}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[#c4a574] text-sm font-semibold text-[#1a1510]"
              >
                Room service
              </button>
            )}
            {!serviceOpen ? (
              <>
                <HotelGuestRequests slug={hotel.slug} token={hotel.roomToken} unlockSession={unlockSession} />
                <button
                  type="button"
                  aria-expanded={wifiOpen}
                  onClick={() => openTab("wifi")}
                  className="flex h-12 w-full items-center justify-center rounded-full border border-[#f4efe6]/35 bg-transparent text-sm font-semibold text-[#f4efe6]"
                >
                  Wi‑Fi
                </button>
              </>
            ) : null}
            {!serviceOpen ? (
              <HotelGuestFeedback slug={hotel.slug} token={hotel.roomToken} unlockSession={unlockSession} />
            ) : null}
          </div>
        ) : null}

        {serviceOpen && privateHotel && privateHotel.roomServiceOpen !== false ? (
          <RoomServicePanel
            hotel={privateHotel}
            unlockSession={unlockSession}
            resetKey={serviceReset}
            onBack={() => setTab(null)}
          />
        ) : null}

        {wifiOpen && privateHotel ? (
          <div
            className="mt-5 text-sm text-[#d8d0c4]"
            style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
          >
            <p>
              Network
              <span className="mt-1 block text-base font-semibold text-[#f4efe6]">
                {privateHotel.wifiName}
              </span>
            </p>
            <p className="mt-4">
              Password
              <span className="mt-1 block text-base font-semibold tracking-wide text-[#f4efe6]">
                {privateHotel.wifiPassword}
              </span>
            </p>
            <button
              type="button"
              onClick={copyPassword}
              className="mt-3 text-sm font-semibold text-[#c4a574] underline underline-offset-4"
            >
              {copied ? "Copied" : "Copy password"}
            </button>
          </div>
        ) : null}

        {!serviceOpen ? (
          <div
            className="mt-5 text-center text-sm text-[#d8d0c4]"
            style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
          >
            <p>
              Check-in
              <span className="mt-1 block text-base font-semibold text-[#f4efe6]">
                {unlocked && privateHotel ? privateHotel.checkIn : hotel.checkInMasked}
              </span>
            </p>
            <p className="mt-4">
              Check-out
              <span className="mt-1 block text-base font-semibold text-[#f4efe6]">
                {unlocked && privateHotel ? privateHotel.checkOut : hotel.checkOutMasked}
              </span>
            </p>
          </div>
        ) : null}

        <div
          className="mt-auto pt-12 text-sm text-[#b7aea0]"
          style={{ fontFamily: "var(--font-hotel-sans), sans-serif" }}
        >
          <p>{hotel.reception}</p>
        </div>
      </div>
    </div>
  );
}
