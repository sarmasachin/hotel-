import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

export type BillSplitEntry = {
  method: "cash" | "upi" | "card";
  amount: number;
};

export type BillHistoryLine = {
  kind: "room" | "room_service" | "extra";
  id: string;
  label: string;
  qty: number;
  unit: number;
  amount: number;
};

export type BillHistoryRecord = {
  billId: string;
  slug: string;
  roomToken: string;
  roomLabel: string;
  roomType: string;
  stayId: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  checkInAt: string;
  checkOutAt: string;
  nights: number;
  nightlyRate: number;
  roomCharge: number;
  roomServiceTotal: number;
  extrasTotal: number;
  subtotal: number;
  discount: number;
  discountReason: string;
  taxableSubtotal: number;
  taxPercent: number;
  tax: number;
  grandTotal: number;
  advance: number;
  settledAt: string;
  settledMethod: string;
  splitPayments: BillSplitEntry[];
  lines: BillHistoryLine[];
};

const FILE_NAME = "hotel-bill-history.json";
const MAX_RECORDS = 1000;

type HistoryState = { bills: BillHistoryRecord[] };

const globalStore = globalThis as typeof globalThis & {
  __rqmBillHistory?: HistoryState;
  __rqmBillHistoryRev?: string;
};

function loadState(): HistoryState {
  const rev = sharedRevision(FILE_NAME);
  if (globalStore.__rqmBillHistory && globalStore.__rqmBillHistoryRev === rev) {
    return globalStore.__rqmBillHistory;
  }
  const parsed = readSharedJson<Partial<HistoryState>>(FILE_NAME);
  const state: HistoryState = {
    bills: Array.isArray(parsed?.bills) ? parsed.bills : [],
  };
  globalStore.__rqmBillHistory = state;
  globalStore.__rqmBillHistoryRev = rev;
  return state;
}

function saveState(next: HistoryState) {
  const trimmed: HistoryState = {
    bills: next.bills.slice(0, MAX_RECORDS),
  };
  globalStore.__rqmBillHistory = trimmed;
  writeSharedJson(FILE_NAME, trimmed);
  globalStore.__rqmBillHistoryRev = sharedRevision(FILE_NAME);
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function istDateFromIso(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  const d = new Date(ms + IST_OFFSET_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function appendHotelBillHistory(record: BillHistoryRecord) {
  const state = loadState();
  const deduped = state.bills.filter((entry) => entry.billId !== record.billId);
  saveState({ bills: [record, ...deduped] });
}

export function listHotelBillHistory(
  slug: string,
  options?: { query?: string; from?: string; to?: string; limit?: number },
): BillHistoryRecord[] {
  const key = slug.trim().toLowerCase();
  const query = (options?.query || "").trim().toLowerCase();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(options?.from || "") ? options!.from! : "";
  const to = /^\d{4}-\d{2}-\d{2}$/.test(options?.to || "") ? options!.to! : "";
  const limit = Math.max(1, Math.min(500, options?.limit || 200));

  return loadState()
    .bills.filter((bill) => {
      if (bill.slug !== key) return false;
      const day = istDateFromIso(bill.settledAt);
      if (from && (!day || day < from)) return false;
      if (to && (!day || day > to)) return false;
      if (!query) return true;
      const hay = [bill.billId, bill.roomLabel, bill.guestName, bill.guestPhone, bill.guestEmail, bill.settledMethod]
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    })
    .slice(0, limit);
}

export function findHotelBillById(slug: string, billId: string) {
  const key = slug.trim().toLowerCase();
  const id = billId.trim();
  return loadState().bills.find((bill) => bill.slug === key && bill.billId === id) || null;
}
