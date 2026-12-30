"use client";

import { OwnerQr } from "@/components/owner/OwnerQr";
import type { OwnerRoom } from "@/components/hotel/HotelOwnerRoomsPanelParts";

export function HotelOwnerRoomsPrint({ rooms, origin }: { rooms: OwnerRoom[]; origin: string }) {
  return (
    <div className="hidden" aria-hidden="true">
      {rooms.map((room) => {
        const href = origin ? `${origin}${room.qrPath}` : room.qrPath;
        return (
          <div key={room.roomToken} id={`hotel-qr-${room.roomToken}`}>
            <OwnerQr value={href} label={`Room QR for ${room.roomLabel}`} size={148} />
          </div>
        );
      })}
    </div>
  );
}

export function roomsPrintCards(rooms: OwnerRoom[], tokens: string[], origin: string) {
  return rooms
    .filter((room) => tokens.includes(room.roomToken))
    .map((room) => ({
      roomLabel: room.roomLabel,
      roomType: room.roomType,
      roomToken: room.roomToken,
      href: origin ? `${origin}${room.qrPath}` : room.qrPath,
    }));
}
