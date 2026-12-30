function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function qrSheetHtml(rooms: { roomLabel: string; roomType?: string; roomToken: string; href: string }[]) {
  const cards = rooms
    .map((room) => {
      const node = document.getElementById(`hotel-qr-${room.roomToken}`);
      return `<article style="break-inside:avoid;padding:18px;text-align:center;border:1px solid #eceef5;border-radius:16px">
        <h2 style="margin:0 0 6px;font:600 20px sans-serif">${escapeHtml(room.roomLabel)}</h2>
        <p style="margin:0 0 12px;color:#5d6578;font:14px sans-serif">${escapeHtml(room.roomType || "Room")}</p>
        ${node ? node.innerHTML : ""}
        <p style="margin:12px 0 0;word-break:break-all;font:12px sans-serif">${escapeHtml(room.href)}</p>
      </article>`;
    })
    .join("");
  return `<!doctype html><html><head><title>Room QR codes</title></head><body style="font-family:sans-serif"><h1>Room QR codes</h1><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px">${cards}</div></body></html>`;
}

function qrMarkupReady(rooms: { roomToken: string }[]) {
  return rooms.every((room) => Boolean(document.getElementById(`hotel-qr-${room.roomToken}`)?.querySelector("svg")));
}

function sheetReady(target: Window) {
  try {
    return target.document.title === "Room QR codes" && Boolean(target.document.querySelector("svg"));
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
  }, 50);
}

function printInFrame(html: string) {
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
  if (!sheetReady(frame.contentWindow)) {
    frame.remove();
    return false;
  }
  const cleanup = () => frame.remove();
  frame.contentWindow.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60_000);
  return true;
}

export function printHotelRoomQrs(
  rooms: { roomLabel: string; roomType?: string; roomToken: string; href: string }[],
  frameOnly = false,
) {
  if (!qrMarkupReady(rooms)) return false;
  const html = qrSheetHtml(rooms);
  if (!html.includes("<svg")) return false;
  if (!frameOnly) {
    const popup = window.open("", "_blank", "width=800,height=900");
    if (popup) {
      try {
        printHtml(popup, html);
        if (sheetReady(popup)) return true;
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
  return printInFrame(html);
}

export function printHotelRoomQrsWhenReady(
  rooms: { roomLabel: string; roomType?: string; roomToken: string; href: string }[],
  onDone: (ok: boolean) => void,
  frameOnly = false,
) {
  let tries = 0;
  let timer = 0;
  const attempt = () => {
    if (qrMarkupReady(rooms) || tries >= 30) {
      onDone(qrMarkupReady(rooms) ? printHotelRoomQrs(rooms, frameOnly) : false);
      return;
    }
    tries += 1;
    timer = window.setTimeout(attempt, 40);
  };
  attempt();
  return () => window.clearTimeout(timer);
}

export function downloadHotelRoomQrs(rooms: { roomLabel: string; roomType?: string; roomToken: string; href: string }[]) {
  const blob = new Blob([qrSheetHtml(rooms)], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "room-qr-codes.html";
  link.click();
  URL.revokeObjectURL(url);
}
