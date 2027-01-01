export type PdfInvoiceTag = "ROOM" | "FOOD" | "EXTRA";

export type PdfInvoiceLine = {
  description: string;
  tag?: PdfInvoiceTag;
  qty?: string;
  rate?: string;
  amount: string;
};

export type PdfInvoiceTotal = {
  label: string;
  value: string;
  tone?: "normal" | "discount" | "strong";
};

export type PdfInvoiceInput = {
  brandName: string;
  brandSublines: string[];
  kicker: string;
  billId?: string | null;
  issuedAt: string;
  statusLabel: string;
  isPaid: boolean;
  leftMetaTitle: string;
  leftMetaLines: string[];
  rightMetaTitle: string;
  rightMetaLines: string[];
  lines: PdfInvoiceLine[];
  totals: PdfInvoiceTotal[];
  grandTotalLabel: string;
  grandTotalValue: string;
  paymentNoteLines: string[];
  footerLeft: string;
  footerRight: string;
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const M = 38;
const CW = PAGE_W - M * 2;

function sanitizePdfText(raw: string) {
  return String(raw || "")
    .replace(/₹/g, "Rs. ")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/·/g, "|")
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pdfEscape(raw: string) {
  return sanitizePdfText(raw)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function estWidth(text: string, size: number, bold = false) {
  const s = sanitizePdfText(text);
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ("ijl.,:;'|! I".includes(ch)) w += 0.28;
    else if ("fJrt-()/".includes(ch)) w += 0.34;
    else if ("mwMW@%".includes(ch)) w += 0.82;
    else if (ch >= "A" && ch <= "Z") w += 0.62;
    else if (ch >= "0" && ch <= "9") w += 0.55;
    else w += 0.5;
  }
  return w * size * (bold ? 1.03 : 1);
}

function wrapText(text: string, maxW: number, size: number, bold = false, maxLines = 2) {
  const clean = sanitizePdfText(text);
  if (!clean) return [""];
  const words = clean.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur ? `${cur} ${word}` : word;
    if (estWidth(next, size, bold) <= maxW) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) return lines.slice(0, maxLines);
  const last = lines[lines.length - 1] || "";
  if (estWidth(last, size, bold) > maxW) {
    let trimmed = last;
    while (trimmed.length > 3 && estWidth(`${trimmed}...`, size, bold) > maxW) {
      trimmed = trimmed.slice(0, -1);
    }
    lines[lines.length - 1] = `${trimmed}...`;
  }
  return lines;
}

function rgb(hex: string) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
}

class PageBuilder {
  cmds: string[] = [];
  rectFill(x: number, yTop: number, w: number, h: number, hex: string) {
    const y = PAGE_H - yTop - h;
    this.cmds.push(`${rgb(hex)} rg ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }
  rectStroke(x: number, yTop: number, w: number, h: number, hex: string, lw = 0.7) {
    const y = PAGE_H - yTop - h;
    this.cmds.push(`${lw.toFixed(2)} w ${rgb(hex)} RG ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }
  line(x1: number, yTop1: number, x2: number, yTop2: number, hex: string, lw = 0.6) {
    this.cmds.push(
      `${lw.toFixed(2)} w ${rgb(hex)} RG ${x1.toFixed(2)} ${(PAGE_H - yTop1).toFixed(2)} m ${x2.toFixed(2)} ${(PAGE_H - yTop2).toFixed(2)} l S`,
    );
  }
  text(raw: string, x: number, yTop: number, size: number, hex: string, bold = false) {
    const font = bold ? "/F2" : "/F1";
    const y = PAGE_H - yTop - size * 0.78;
    this.cmds.push(`BT ${font} ${size.toFixed(2)} Tf ${rgb(hex)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${pdfEscape(raw)}) Tj ET`);
  }
  textRight(raw: string, xRight: number, yTop: number, size: number, hex: string, bold = false) {
    const w = estWidth(raw, size, bold);
    this.text(raw, xRight - w, yTop, size, hex, bold);
  }
  textCenter(raw: string, cx: number, yTop: number, size: number, hex: string, bold = false) {
    const w = estWidth(raw, size, bold);
    this.text(raw, cx - w / 2, yTop, size, hex, bold);
  }
  stream() {
    return this.cmds.join("\n");
  }
}

function monogramOf(name: string) {
  const words = sanitizePdfText(name).split(/\s+/).filter((w) => w && w.toLowerCase() !== "the");
  if (words.length >= 2) return `${words[0][0]}${words[1][0]}`.toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return "HT";
}

function drawHeader(p: PageBuilder, input: PdfInvoiceInput, cont: boolean) {
  const headerH = cont ? 72 : 118;
  p.rectFill(0, 0, PAGE_W, headerH, "#13162B");
  p.rectFill(0, headerH, PAGE_W, 3.5, "#C4A574");
  p.rectFill(0, headerH + 3.5, PAGE_W, 1, "#E5C896");

  // Gold-framed monogram emblem
  const logoSize = cont ? 34 : 44;
  const logoY = cont ? 19 : 26;
  p.rectFill(M, logoY, logoSize, logoSize, "#1E2447");
  p.rectStroke(M, logoY, logoSize, logoSize, "#C4A574", 1.1);
  p.textCenter(monogramOf(input.brandName), M + logoSize / 2, logoY + (cont ? 11 : 14), cont ? 13 : 16, "#E5C896", true);

  const tx = M + logoSize + 14;
  p.text(input.kicker.toUpperCase() + (cont ? " (CONTINUED)" : ""), tx, cont ? 18 : 24, 7.6, "#E5C896", true);
  p.text(wrapText(input.brandName, 275, cont ? 15 : 20, true, 1)[0], tx, cont ? 32 : 38, cont ? 15 : 20, "#FFFFFF", true);
  if (!cont) {
    let sy = 67;
    for (const line of input.brandSublines.filter(Boolean).slice(0, 3)) {
      p.text(wrapText(line, 290, 8.2, false, 1)[0], tx, sy, 8.2, "#CBD5E1", false);
      sy += 12.5;
    }
  }

  const badgeText = input.statusLabel.toUpperCase();
  const badgeW = Math.max(76, estWidth(badgeText, 7.8, true) + 22);
  const badgeX = PAGE_W - M - badgeW;
  const badgeBg = input.isPaid ? "#065F46" : "#92400E";
  p.rectFill(badgeX, cont ? 18 : 24, badgeW, 19, badgeBg);
  p.rectStroke(badgeX, cont ? 18 : 24, badgeW, 19, input.isPaid ? "#34D399" : "#FBBF24", 0.7);
  p.textCenter(badgeText, badgeX + badgeW / 2, cont ? 23.5 : 29.5, 7.8, "#FFFFFF", true);

  if (input.billId) {
    p.textRight(input.billId, PAGE_W - M, cont ? 44 : 54, 11, "#FFFFFF", true);
  }
  p.textRight(`Issued ${input.issuedAt}`, PAGE_W - M, cont ? 56 : 71, 8, "#CBD5E1", false);
  return headerH + 22;
}

function drawTableHeader(p: PageBuilder, y: number) {
  p.rectFill(M, y, CW, 24, "#1E2440");
  p.text("DESCRIPTION", M + 12, y + 8, 7.8, "#E2E8F0", true);
  p.textRight("QTY", M + CW - 165, y + 8, 7.8, "#E2E8F0", true);
  p.textRight("RATE", M + CW - 92, y + 8, 7.8, "#E2E8F0", true);
  p.textRight("AMOUNT", M + CW - 12, y + 8, 7.8, "#E2E8F0", true);
  return y + 24;
}

function drawFooter(p: PageBuilder, input: PdfInvoiceInput, pageNum: number, totalPages: number) {
  const fy = PAGE_H - 42;
  p.line(M, fy - 8, PAGE_W - M, fy - 8, "#E2E8F0", 0.7);
  p.text(wrapText(input.footerLeft, 360, 7.8, false, 1)[0], M, fy, 7.8, "#64748B", false);
  p.textRight(`${input.footerRight} | Page ${pageNum} of ${totalPages}`, PAGE_W - M, fy, 7.8, "#64748B", false);
}

function assemblePdf(streams: string[]): Buffer {
  const objs: string[] = [];
  const add = (body: string) => { objs.push(body); return objs.length; };
  const fontReg = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pageIds: number[] = [];
  const pagesId = objs.length + 1 + streams.length * 2;
  for (const s of streams) {
    const contentId = add(`<< /Length ${Buffer.byteLength(s, "latin1")} >>\nstream\n${s}\nendstream`);
    const pageId = add(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] ` +
      `/Resources << /Font << /F1 ${fontReg} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }
  add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`);
  const catalogId = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets: number[] = [0];
  for (let i = 0; i < objs.length; i++) {
    offsets.push(Buffer.byteLength(out, "latin1"));
    out += `${i + 1} 0 obj\n${objs[i]}\nendobj\n`;
  }
  const xrefPos = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) {
    out += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

export function renderInvoicePdf(input: PdfInvoiceInput): Buffer {
  const pages: PageBuilder[] = [];
  let p = new PageBuilder();
  pages.push(p);

  // Hairline outer editorial frame
  p.rectStroke(14, 14, PAGE_W - 28, PAGE_H - 28, "#E2E8F0", 0.5);
  let y = drawHeader(p, input, false);

  // Two-column metadata card
  const metaRows = Math.max(input.leftMetaLines.length, input.rightMetaLines.length, 2);
  const metaH = Math.max(76, 30 + metaRows * 13.5);
  p.rectFill(M, y, CW, metaH, "#F6F8FC");
  p.rectStroke(M, y, CW, metaH, "#E2E8F0", 0.7);
  p.rectFill(M, y, 3.5, metaH, "#C4A574");

  const colMid = M + CW / 2 + 8;
  p.text(input.leftMetaTitle.toUpperCase(), M + 14, y + 11, 7.5, "#6D5EFC", true);
  p.text(input.rightMetaTitle.toUpperCase(), colMid, y + 11, 7.5, "#6D5EFC", true);
  input.leftMetaLines.forEach((line, idx) => {
    const isFirst = idx === 0;
    p.text(wrapText(line, CW / 2 - 22, isFirst ? 10 : 8.5, isFirst, 1)[0], M + 14, y + 26 + idx * 13.5, isFirst ? 10 : 8.5, isFirst ? "#13162B" : "#475569", isFirst);
  });
  input.rightMetaLines.forEach((line, idx) => {
    p.text(wrapText(line, CW / 2 - 20, 8.5, idx === 0, 1)[0], colMid, y + 26 + idx * 13.5, 8.5, idx === 0 ? "#13162B" : "#475569", idx === 0);
  });
  y += metaH + 18;

  y = drawTableHeader(p, y);
  const maxBodyY = PAGE_H - 180;
  const rows = input.lines.length ? input.lines : [{ description: "Stay / Order charges", qty: "1", rate: "-", amount: input.grandTotalValue }];

  const tagColors: Record<PdfInvoiceTag, { bg: string; fg: string; border: string }> = {
    ROOM: { bg: "#EEF2FF", fg: "#3730A3", border: "#C7D2FE" },
    FOOD: { bg: "#ECFDF5", fg: "#047857", border: "#A7F3D0" },
    EXTRA: { bg: "#FFFBEB", fg: "#B45309", border: "#FDE68A" },
  };

  rows.forEach((row, idx) => {
    const tagGap = row.tag ? 46 : 0;
    const descLines = wrapText(row.description, CW - 208 - tagGap, 8.9, false, 2);
    const rowH = Math.max(25, 13 + descLines.length * 11.5);
    if (y + rowH > maxBodyY) {
      p = new PageBuilder();
      pages.push(p);
      p.rectStroke(14, 14, PAGE_W - 28, PAGE_H - 28, "#E2E8F0", 0.5);
      y = drawHeader(p, input, true);
      y = drawTableHeader(p, y);
    }
    if (idx % 2 === 1) p.rectFill(M, y, CW, rowH, "#F8FAFC");
    if (row.tag) {
      const tc = tagColors[row.tag];
      p.rectFill(M + 10, y + 6.5, 36, 12.5, tc.bg);
      p.rectStroke(M + 10, y + 6.5, 36, 12.5, tc.border, 0.5);
      p.textCenter(row.tag, M + 28, y + 10, 6.2, tc.fg, true);
    }
    descLines.forEach((dl, li) => {
      p.text(dl, M + 12 + tagGap, y + 8.5 + li * 11.5, 8.9, "#1E293B", false);
    });
    if (row.qty) p.textRight(row.qty, M + CW - 165, y + 8.5, 8.7, "#475569", false);
    if (row.rate) p.textRight(row.rate, M + CW - 92, y + 8.5, 8.7, "#475569", false);
    p.textRight(row.amount, M + CW - 12, y + 8.5, 8.9, "#13162B", true);
    p.line(M, y + rowH, M + CW, y + rowH, "#E2E8F0", 0.5);
    y += rowH;
  });

  // Totals + Payment summary block
  const totalsH = 38 + input.totals.length * 18;
  const noteH = Math.max(totalsH, 42 + input.paymentNoteLines.length * 13);
  if (y + 18 + noteH > PAGE_H - 60) {
    p = new PageBuilder();
    pages.push(p);
    y = drawHeader(p, input, true);
  }
  y += 18;

  const boxW = 248;
  const boxX = PAGE_W - M - boxW;
  const noteW = CW - boxW - 18;

  // Left hospitality & payment status card (exact height matches right totals card)
  const totalsBottomOffset = 26 + input.totals.length * 18 + 10;
  const noteCardH = Math.max(totalsBottomOffset, 42 + input.paymentNoteLines.length * 13);
  p.rectFill(M, y, noteW, noteCardH, input.isPaid ? "#ECFDF5" : "#FFFBEB");
  p.rectStroke(M, y, noteW, noteCardH, input.isPaid ? "#A7F3D0" : "#FDE68A", 0.7);
  p.rectFill(M, y, 3.5, noteCardH, input.isPaid ? "#059669" : "#D97706");
  p.text(input.isPaid ? "PAYMENT RECEIVED" : "PAYMENT STATUS", M + 13, y + 14, 7.6, input.isPaid ? "#047857" : "#B45309", true);
  // Crisp status seal pill top-right inside payment card
  const sealText = input.isPaid ? "PAID IN FULL" : "BALANCE DUE";
  const sealW = estWidth(sealText, 6.4, true) + 14;
  p.rectFill(M + noteW - sealW - 10, y + 10, sealW, 13, input.isPaid ? "#059669" : "#D97706");
  p.textCenter(sealText, M + noteW - sealW / 2 - 10, y + 13.5, 6.4, "#FFFFFF", true);
  input.paymentNoteLines.slice(0, 6).forEach((line, i) => {
    p.text(wrapText(line, noteW - 24, 8.6, i === 0, 1)[0], M + 13, y + 32 + i * 14.5, 8.6, i === 0 ? "#13162B" : "#475569", i === 0);
  });

  // Right totals card
  p.rectFill(boxX, y, boxW, totalsH, "#F6F8FC");
  p.rectStroke(boxX, y, boxW, totalsH, "#E2E8F0", 0.7);
  let ty = y + 10;
  for (const t of input.totals) {
    const color = t.tone === "discount" ? "#047857" : t.tone === "strong" ? "#13162B" : "#475569";
    const bold = t.tone === "strong" || t.tone === "discount";
    p.text(t.label, boxX + 12, ty, 8.8, color, bold);
    p.textRight(t.value, boxX + boxW - 12, ty, 8.8, color, bold);
    ty += 18;
  }
  p.rectFill(boxX, ty - 2, boxW, 30, "#13162B");
  p.rectFill(boxX, ty - 2, boxW, 2.5, "#C4A574");
  p.text(input.grandTotalLabel.toUpperCase(), boxX + 12, ty + 9, 8.8, "#E5C896", true);
  p.textRight(input.grandTotalValue, boxX + boxW - 12, ty + 7, 12.5, "#FFFFFF", true);

  pages.forEach((pg, i) => drawFooter(pg, input, i + 1, pages.length));
  return assemblePdf(pages.map((pg) => pg.stream()));
}
