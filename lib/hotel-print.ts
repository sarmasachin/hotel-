export function printHotelHtml(html: string) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("title", "Print bill");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const target = frame.contentWindow;
  if (!target) {
    frame.remove();
    return false;
  }
  try {
    target.document.open();
    target.document.write(html);
    target.document.close();
    target.focus();
    window.setTimeout(() => {
      try {
        target.print();
      } catch {
        /* print dialog can be opened again from the frame */
      }
    }, 300);
  } catch {
    frame.remove();
    return false;
  }
  const cleanup = () => frame.remove();
  target.addEventListener("afterprint", cleanup, { once: true });
  window.setTimeout(cleanup, 60_000);
  return true;
}
