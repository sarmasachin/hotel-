"use client";

import { useState } from "react";
import { playOrderChime, unlockOrderChime } from "@/lib/order-chime";

export function HotelSoundButton({
  className,
  iconOnly = false,
}: {
  className?: string;
  iconOnly?: boolean;
}) {
  const [on, setOn] = useState(false);

  const toggle = () => {
    unlockOrderChime();
    if (!on) playOrderChime();
    setOn((prev) => !prev);
  };

  if (!iconOnly) {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={on}
        className={className}
      >
        {on ? "Sound on" : "Turn on sound"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={on ? "Sound alerts on" : "Turn on sound alerts"}
      aria-pressed={on}
      title={on ? "Sound alerts on" : "Turn on sound alerts"}
      className={className || `ho-icon-btn ${on ? "is-on" : ""}`}
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11 5 6 9H3v6h3l5 4V5Z" />
        {on ? (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        ) : (
          <>
            <path d="m16 9 5 6" />
            <path d="m21 9-5 6" />
          </>
        )}
      </svg>
    </button>
  );
}
