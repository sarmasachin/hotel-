export function stayBillPrintCss(settled: boolean) {
  const accentBorder = settled ? "#a7f3d0" : "#fde68a";
  const accentRail = settled ? "#059669" : "#d97706";
  const accentBg = settled ? "#ecfdf5" : "#fffbeb";
  const accentText = settled ? "#047857" : "#b45309";
  return `
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; background: #eef1f7; color: #13162b; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .sheet { max-width: 780px; margin: 0 auto; background: #ffffff; border-radius: 18px; overflow: hidden; border: 1px solid #dde3ef; box-shadow: 0 22px 60px rgba(19, 22, 43, 0.14); }
    .hero { background: linear-gradient(135deg, #13162b 0%, #1c2142 58%, #342370 100%); color: #ffffff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; }
    .brand-row { display: flex; align-items: center; gap: 15px; }
    .monogram { width: 52px; height: 52px; border-radius: 14px; background: rgba(255, 255, 255, 0.08); border: 1.5px solid #c4a574; display: flex; align-items: center; justify-content: center; font-size: 18px; font-weight: 800; letter-spacing: 0.06em; color: #e5c896; flex-shrink: 0; }
    .kicker { font-size: 10px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: #e5c896; margin: 0 0 4px; }
    .hero h1 { font-size: 24px; font-weight: 800; margin: 0; letter-spacing: -0.02em; }
    .hero-sub { font-size: 12px; color: #cbd5e1; margin: 4px 0 0; }
    .hero-right { text-align: right; flex-shrink: 0; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 999px; font-size: 10px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; }
    .badge-paid { background: rgba(16, 185, 129, 0.22); color: #a7f3d0; border: 1px solid rgba(52, 211, 153, 0.55); }
    .badge-open { background: rgba(245, 158, 11, 0.22); color: #fde68a; border: 1px solid rgba(251, 191, 36, 0.55); }
    .badge-closed { background: rgba(148, 163, 184, 0.22); color: #e2e8f0; border: 1px solid rgba(203, 213, 225, 0.45); }
    .ref { font-size: 13px; font-weight: 700; margin: 9px 0 2px; color: #ffffff; }
    .issued { font-size: 11px; color: #cbd5e1; margin: 0; }
    .gold-bar { height: 4px; background: linear-gradient(90deg, #c4a574 0%, #e5c896 50%, #c4a574 100%); }
    .body { padding: 26px 32px 24px; }
    .meta-card { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; background: #f8faff; border: 1px solid #e2e8f0; border-left: 4px solid #c4a574; border-radius: 12px; padding: 16px 20px; }
    .meta-label { font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #6d5efc; margin: 0 0 6px; }
    .meta-strong { font-size: 14px; font-weight: 700; color: #13162b; margin: 0 0 3px; }
    .meta-line { font-size: 12px; color: #475569; margin: 2px 0; line-height: 1.45; }
    table { width: 100%; border-collapse: collapse; margin-top: 22px; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
    thead th { background: #1c2142; color: #e2e8f0; font-size: 10px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; padding: 11px 14px; text-align: left; }
    thead th.num { text-align: right; }
    tbody td { padding: 12px 14px; font-size: 12.5px; border-top: 1px solid #e8ecf4; vertical-align: middle; }
    tbody tr.zebra td { background: #f8fafc; }
    td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    td.muted { color: #64748b; }
    td.amt { font-weight: 700; color: #13162b; }
    .tag { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 9px; font-weight: 800; letter-spacing: 0.08em; margin-right: 8px; vertical-align: middle; }
    .tag-room { background: #eef2ff; color: #3730a3; border: 1px solid #c7d2fe; }
    .tag-food { background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .tag-extra { background: #fffbeb; color: #b45309; border: 1px solid #fde68a; }
    .desc { font-weight: 500; color: #1e293b; }
    .summary { display: grid; grid-template-columns: 1fr 290px; gap: 18px; margin-top: 22px; align-items: stretch; }
    .pay-card { border-radius: 14px; padding: 16px 18px; border: 1px solid ${accentBorder}; border-left: 4px solid ${accentRail}; background: ${accentBg}; display: flex; flex-direction: column; justify-content: space-between; }
    .pay-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px; }
    .pay-kicker { font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: ${accentText}; margin: 0; }
    .seal { background: ${accentRail}; color: #fff; font-size: 9px; font-weight: 800; letter-spacing: 0.1em; padding: 3px 8px; border-radius: 999px; }
    .pay-line { font-size: 12px; color: #334155; margin: 3px 0; }
    .pay-note { font-size: 11px; color: #64748b; margin-top: 12px; font-style: italic; }
    .tot-card { background: #f8faff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; }
    .tot-inner { padding: 12px 16px; }
    .tot-row { display: flex; justify-content: space-between; gap: 12px; font-size: 12.5px; color: #475569; padding: 5px 0; font-variant-numeric: tabular-nums; }
    .tot-row.strong { font-weight: 700; color: #13162b; }
    .tot-row.discount { color: #047857; font-weight: 700; }
    .grand { background: linear-gradient(135deg, #13162b 0%, #242a52 100%); border-top: 3px solid #c4a574; color: #fff; padding: 13px 16px; display: flex; justify-content: space-between; align-items: center; font-variant-numeric: tabular-nums; }
    .grand-lbl { font-size: 10.5px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #e5c896; }
    .grand-val { font-size: 20px; font-weight: 800; }
    .balance-bar { display: flex; justify-content: space-between; padding: 9px 16px; background: #f1f5f9; font-size: 11.5px; color: #334155; font-variant-numeric: tabular-nums; }
    .balance-bar strong { color: #13162b; }
    .footer { margin-top: 24px; padding-top: 14px; border-top: 1px dashed #cbd5e1; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #64748b; }
    .qor { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; border: 1px solid #eadcc2; background: #faf8f4; color: #4a3b24; font-size: 10.5px; font-weight: 600; }
    .qor strong { color: #1a1612; }
    @media print { body { background: #ffffff; padding: 0; } .sheet { border: none; border-radius: 0; box-shadow: none; max-width: none; } }
  `;
}
