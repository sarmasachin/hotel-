import { encode } from "uqr";

export type PrintableQrCard = {
  roomLabel: string;
  roomType?: string;
  roomToken: string;
  href: string;
  hotelName?: string;
  scanHint?: string;
  kicker?: string;
};

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

const QOR_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="18" height="18" fill="none" style="flex-shrink:0;border-radius:5px">
  <rect width="80" height="80" rx="22" fill="#d9ba85"/>
  <rect x="5.5" y="5.5" width="69" height="69" rx="18" stroke="#fff8ee" stroke-opacity="0.5" stroke-width="1.6"/>
  <path d="M20 30V22.5A2.5 2.5 0 0 1 22.5 20H30" stroke="#243f34" stroke-width="4" stroke-linecap="round"/>
  <path d="M50 20H57.5A2.5 2.5 0 0 1 60 22.5V30" stroke="#243f34" stroke-width="4" stroke-linecap="round"/>
  <path d="M20 50V57.5A2.5 2.5 0 0 0 22.5 60H30" stroke="#243f34" stroke-width="4" stroke-linecap="round"/>
  <circle cx="39" cy="38.5" r="11.5" stroke="#1a1612" stroke-width="4.6"/>
  <path d="M46.8 46.2L55.5 55" stroke="#1a1612" stroke-width="4.6" stroke-linecap="round"/>
</svg>`;

function buildQrSvgMarkup(href: string) {
  const qr = encode(href, { ecc: "M", border: 2 });
  const rects = qr.data
    .flatMap((row, y) =>
      row.flatMap((on, x) => (on ? `<rect x="${x}" y="${y}" width="1" height="1" fill="#13162b"/>` : [])),
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="148" height="148" viewBox="0 0 ${qr.size} ${qr.size}" style="display:block;margin:0 auto;border-radius:12px;background:#fff"><rect width="${qr.size}" height="${qr.size}" fill="#ffffff"/>${rects}</svg>`;
}

function qrSheetHtml(rooms: PrintableQrCard[], title = "QR Codes") {
  const cards = rooms
    .map((room) => {
      const node = document.getElementById(`hotel-qr-${room.roomToken}`);
      const svg = node?.querySelector("svg")?.outerHTML || buildQrSvgMarkup(room.href);
      const kicker = room.kicker || (room.roomToken.startsWith("table-") ? "TABLE ORDERING" : "DOOR ACCESS");
      const hint = room.scanHint || (room.roomToken.startsWith("table-") ? "Scan to browse menu & order" : "Scan for Wi-Fi, room service & requests");
      const hotel = room.hotelName?.trim() || "";
      return `<article style="break-inside:avoid;page-break-inside:avoid;overflow:hidden;border:1px solid #dfe5f0;border-radius:20px;background:#ffffff;box-shadow:0 10px 28px rgba(19,22,43,0.06);display:flex;flex-direction:column;">
        <div style="height:6px;background:linear-gradient(90deg,#13162b 0%,#342370 62%,#b0894f 100%);"></div>
        <div style="padding:20px 18px 18px;text-align:center;flex:1;display:flex;flex-direction:column;align-items:center;">
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#f4f2ff;color:#4f46e5;font:700 9px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:0.14em;text-transform:uppercase;">${escapeHtml(kicker)}</span>
          <h2 style="margin:10px 0 3px;color:#13162b;font:700 22px/1.15 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:-0.02em;">${escapeHtml(room.roomLabel)}</h2>
          <p style="margin:0 0 14px;color:#64748b;font:500 12px/1.3 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${escapeHtml(room.roomType || "Guest room")}</p>
          <div style="padding:12px;border-radius:16px;background:#f8fafc;border:1px solid #e6ecf5;display:inline-flex;align-items:center;justify-content:center;">${svg}</div>
          <div style="width:100%;margin-top:14px;padding-top:12px;border-top:1px dashed #dde3ef;">
            ${hotel ? `<p style="margin:0;color:#13162b;font:700 13px/1.3 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${escapeHtml(hotel)}</p>` : ""}
            <p style="margin:${hotel ? "3px" : "0"} 0 0;color:#64748b;font:500 10.5px/1.35 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">${escapeHtml(hint)}</p>
            <div style="margin-top:10px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:5px 10px;border-radius:999px;background:#faf8f4;border:1px solid #eadcc2;">
              ${QOR_MARK_SVG}
              <span style="color:#4a3b24;font:600 10px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;letter-spacing:0.04em;">Powered by <strong style="color:#1a1612;">QorMenu</strong></span>
            </div>
          </div>
        </div>
      </article>`;
    })
    .join("");
  return `<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(title)}</title><style>*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact;}body{margin:0;padding:24px;background:#f4f6fb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#13162b;}@media print{body{padding:10px;background:#ffffff;}}</style></head><body><div style="max-width:960px;margin:0 auto;"><h1 style="margin:0 0 18px;font-size:20px;font-weight:700;letter-spacing:-0.02em;">${escapeHtml(title)}</h1><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px;">${cards}</div></div></body></html>`;
}

function qrMarkupReady(rooms: { roomToken: string; href?: string }[]) {
  return rooms.every(
    (room) =>
      Boolean(room.href) ||
      Boolean(document.getElementById(`hotel-qr-${room.roomToken}`)?.querySelector("svg")),
  );
}

function sheetReady(target: Window, title: string) {
  try {
    return target.document.title === title && Boolean(target.document.querySelector("svg"));
  } catch {
    return false;
  }
}

function printHtml(target: Window, html: string) {
  target.document.open();
  target.document.write(html);
  target.document.close();
  target.focus();
  window.setTimeout(() => {
    target.print();
  }, 60);
}

function printInFrame(html: string, title: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  if (!frame.contentWindow) {
    frame.remove();
    return false;
  }
  try {
    printHtml(frame.contentWindow, html);
  } catch {
    frame.remove();
    return false;
  }
  if (!sheetReady(frame.contentWindow, title)) {
    frame.remove();
    return false;
  }
  const cleanup = () => frame.remove();
  frame.contentWindow.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60_000);
  return true;
}

export function printHotelRoomQrs(
  rooms: PrintableQrCard[],
  frameOnly = false,
  title = "QR Codes",
) {
  if (!qrMarkupReady(rooms)) return false;
  const html = qrSheetHtml(rooms, title);
  if (!html.includes("<svg")) return false;
  if (!frameOnly) {
    const popup = window.open("", "_blank", "width=900,height=920");
    if (popup) {
      try {
        printHtml(popup, html);
        if (sheetReady(popup, title)) return true;
      } catch {
        /* popup write can fail after a blocked or empty window */
      }
      try {
        popup.close();
      } catch {
        /* ignore */
      }
    }
  }
  return printInFrame(html, title);
}

export function printHotelRoomQrsWhenReady(
  rooms: PrintableQrCard[],
  onDone: (ok: boolean) => void,
  frameOnly = false,
  title = "QR Codes",
) {
  let tries = 0;
  let timer = 0;
  const attempt = () => {
    if (qrMarkupReady(rooms) || tries >= 30) {
      onDone(qrMarkupReady(rooms) ? printHotelRoomQrs(rooms, frameOnly, title) : false);
      return;
    }
    tries += 1;
    timer = window.setTimeout(attempt, 40);
  };
  attempt();
  return () => window.clearTimeout(timer);
}

export function downloadHotelRoomQrs(
  rooms: PrintableQrCard[],
  filename = "room-qr-codes.html",
  title = "Room QR codes",
) {
  const blob = new Blob([qrSheetHtml(rooms, title)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
