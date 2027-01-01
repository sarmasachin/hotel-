"use client";

export function RoomPausedCard({ reception }: { reception?: string }) {
  return (
    <section className="hr-sans mt-6 rounded-3xl border border-[#e7d0a4]/25 bg-[#121917]/90 p-6 text-center text-[#f4efe6] shadow-xl">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#e7d0a4]">Temporarily paused</p>
      <h2 className="mt-2 text-lg font-semibold">This room QR is paused</h2>
      <p className="mt-2 text-sm leading-6 text-[#d8d0c4]">
        Door QR access is currently disabled. Please contact {reception || "Reception"} for assistance.
      </p>
    </section>
  );
}

export function RoomWifiDetails({
  wifiName,
  wifiPassword,
  copied,
  onCopy,
}: {
  wifiName: string;
  wifiPassword: string;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <div className="hr-sans mt-5 text-sm text-[#d8d0c4]">
      <p>
        Network
        <span className="mt-1 block text-base font-semibold text-[#f4efe6]">{wifiName}</span>
      </p>
      <p className="mt-4">
        Password
        <span className="mt-1 block text-base font-semibold tracking-wide text-[#f4efe6]">{wifiPassword}</span>
      </p>
      <button type="button" onClick={onCopy} className="mt-3 text-sm font-semibold text-[#c4a574] underline underline-offset-4">
        {copied ? "Copied" : "Copy password"}
      </button>
    </div>
  );
}

export function RoomStayDates({ checkIn, checkOut }: { checkIn: string; checkOut: string }) {
  return (
    <div className="hr-sans mt-5 text-center text-sm text-[#d8d0c4]">
      <p>
        Check-in
        <span className="mt-1 block text-base font-semibold text-[#f4efe6]">{checkIn}</span>
      </p>
      <p className="mt-4">
        Check-out
        <span className="mt-1 block text-base font-semibold text-[#f4efe6]">{checkOut}</span>
      </p>
    </div>
  );
}
