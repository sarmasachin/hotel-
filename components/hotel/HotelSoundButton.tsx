"use client";

import { useState } from "react";
import { unlockOrderChime } from "@/lib/order-chime";

export function HotelSoundButton({ className }: { className: string }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        unlockOrderChime();
        setOn(true);
      }}
    >
      {on ? "Sound on" : "Turn on sound"}
    </button>
  );
}
