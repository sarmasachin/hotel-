import type { HotelOwnerTab } from "@/components/hotel/HotelOwnerShell";

const PATHS: Record<HotelOwnerTab, string[]> = {
  dashboard: ["M4 10.5 12 4l8 6.5", "M6 10v10h4.5v-6h3v6H18V10"],
  analytics: ["M4 19V5", "M4 19h16", "M8 16v-5", "M12 16V8", "M16 16v-3"],
  reports: ["M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V8Z", "M14 3v5h5", "M9 13h6", "M9 17h4"],
  stays: ["M3 18V7", "M3 12h18v6", "M3 18h18", "M7 12V9.5A1.5 1.5 0 0 1 8.5 8H12"],
  guests: ["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z", "M22 21v-2a4 4 0 0 0-3-3.87", "M16 3.13a4 4 0 0 1 0 7.75"],
  bills: ["M6 3h12v18H6V3Z", "M9 8h6", "M9 12h6", "M9 16h4"],
  sheet: ["M4 5h16v14H4V5Z", "M4 10h16", "M4 15h16", "M10 5v14", "M15 5v14"],
  rooms: ["M5 21V5.5A1.5 1.5 0 0 1 6.5 4H14v17", "M14 9h4.5A1.5 1.5 0 0 1 20 10.5V21", "M3 21h18", "M8.5 8h2", "M8.5 12h2", "M8.5 16h2"],
  orders: ["M8 4h8l1.2 3H6.8L8 4Z", "M6 7h12v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7Z", "M9 12h6", "M9 16h4"],
  menu: ["M3 16h18", "M5 16a7 7 0 0 1 14 0", "M12 6v3", "M4 19h16"],
  qr: ["M4 4h6v6H4V4Z", "M14 4h6v6h-6V4Z", "M4 14h6v6H4v-6Z", "M14 14h2.5v2.5H14V14Z", "M18 14H20v2.5h-2V14Z", "M14 18h2.5V20H14v-2Z", "M18 18H20V20h-2v-2Z"],
  control: [
    "M12 15.2A3.2 3.2 0 1 0 12 8.8a3.2 3.2 0 0 0 0 6.4Z",
    "M19.4 13a7.6 7.6 0 0 0 .1-2l2-1.5-2-3.5-2.4.9a7.7 7.7 0 0 0-1.7-1L15 3h-6l-.4 2.9a7.7 7.7 0 0 0-1.7 1L4.5 6l-2 3.5 2 1.5a7.6 7.6 0 0 0 0 2l-2 1.5 2 3.5 2.4-.9a7.7 7.7 0 0 0 1.7 1L9 21h6l.4-2.9a7.7 7.7 0 0 0 1.7-1l2.4.9 2-3.5-2-1.5Z",
  ],
  feedback: ["M12 3.5 14.2 8l5 .7-3.6 3.5.9 5-4.5-2.4L7.5 17.2l.9-5L4.8 8.7l5-.7L12 3.5Z"],
  requests: ["M7 4h10v4H7V4Z", "M5 10h14v10H5V10Z", "M9 14h6"],
  audit: ["M8 4h8a1 1 0 0 1 1 1v15l-5-2.4L7 20V5a1 1 0 0 1 1-1Z", "M10 9h4", "M10 13h4"],
  hotels: ["M3 21h18", "M5 21V7l7-4 7 4v14", "M9 21v-4h6v4", "M10 10h4", "M12 8v4"],
  plan: ["M4 7h16v12H4V7Z", "M4 11h16", "M8 15h4"],
};

const TONE: Record<HotelOwnerTab, string> = {
  dashboard: "border-indigo-200/80 bg-gradient-to-br from-indigo-50 to-white text-indigo-600",
  analytics: "border-violet-200/80 bg-gradient-to-br from-violet-50 to-white text-violet-600",
  reports: "border-sky-200/80 bg-gradient-to-br from-sky-50 to-white text-sky-600",
  stays: "border-indigo-200/80 bg-gradient-to-br from-indigo-50 to-white text-indigo-600",
  guests: "border-cyan-200/80 bg-gradient-to-br from-cyan-50 to-white text-cyan-600",
  bills: "border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white text-emerald-600",
  sheet: "border-violet-200/80 bg-gradient-to-br from-violet-50 to-white text-violet-600",
  rooms: "border-blue-200/80 bg-gradient-to-br from-blue-50 to-white text-blue-600",
  orders: "border-amber-200/80 bg-gradient-to-br from-amber-50 to-white text-amber-600",
  menu: "border-orange-200/80 bg-gradient-to-br from-orange-50 to-white text-orange-600",
  requests: "border-rose-200/80 bg-gradient-to-br from-rose-50 to-white text-rose-600",
  feedback: "border-amber-200/80 bg-gradient-to-br from-amber-50 to-white text-amber-600",
  qr: "border-indigo-200/80 bg-gradient-to-br from-indigo-50 to-white text-indigo-600",
  control: "border-slate-200 bg-gradient-to-br from-slate-50 to-white text-slate-600",
  audit: "border-teal-200/80 bg-gradient-to-br from-teal-50 to-white text-teal-600",
  hotels: "border-violet-200/80 bg-gradient-to-br from-violet-50 to-white text-violet-600",
  plan: "border-emerald-200/80 bg-gradient-to-br from-emerald-50 to-white text-emerald-600",
};

export function HotelOwnerNavIcon({ tab, active }: { tab: HotelOwnerTab; active?: boolean }) {
  return (
    <span
      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border transition ${
        active
          ? "border-white/20 bg-white/15 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]"
          : `${TONE[tab]} shadow-[0_2px_6px_rgba(15,23,42,0.045)]`
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-[16px] w-[16px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {PATHS[tab].map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    </span>
  );
}
