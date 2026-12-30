import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

export type OfferRecord = {
  id: string;
  slug: string;
  code: string;
  kind: "percent" | "flat";
  value: number;
  minSubtotal: number;
  active: boolean;
  createdAt: number;
};

export type StockRecord = {
  slug: string;
  itemId: string;
  stock: number;
  lowAt: number;
};

export type StockMoveKind = "receive" | "sold" | "cancel" | "refund" | "waste" | "adjust";

export type StockMoveRecord = {
  id: string;
  slug: string;
  itemId: string;
  itemName: string;
  kind: StockMoveKind;
  qty: number;
  stockAfter: number | null;
  reason: string;
  orderId: string | null;
  actor: string;
  at: number;
};

export type ReservationRecord = {
  id: string;
  slug: string;
  name: string;
  phone: string;
  party: number;
  date: string;
  time: string;
  table: string | null;
  note: string;
  status: "pending" | "confirmed" | "seated" | "cancelled";
  createdAt: number;
};

export type LoyaltyRecord = {
  slug: string;
  phone: string;
  name: string;
  points: number;
  updatedAt: number;
};

type FeatureState = {
  offers: OfferRecord[];
  stock: StockRecord[];
  stockMoves: StockMoveRecord[];
  reservations: ReservationRecord[];
  loyalty: LoyaltyRecord[];
};

const globalStore = globalThis as typeof globalThis & {
  __rqmFeatureState?: FeatureState;
  __rqmFeatureStateRev?: string;
};

function emptyState(): FeatureState {
  return { offers: [], stock: [], stockMoves: [], reservations: [], loyalty: [] };
}

function loadState(): FeatureState {
  const rev = sharedRevision("rqm-features.json");
  if (globalStore.__rqmFeatureState && globalStore.__rqmFeatureStateRev === rev) {
    if (!Array.isArray(globalStore.__rqmFeatureState.stockMoves)) {
      globalStore.__rqmFeatureState.stockMoves = [];
    }
    return globalStore.__rqmFeatureState;
  }
  let state = emptyState();
  const parsed = readSharedJson<Partial<FeatureState>>("rqm-features.json");
  if (parsed) {
    state = {
      offers: Array.isArray(parsed.offers) ? parsed.offers : [],
      stock: Array.isArray(parsed.stock) ? parsed.stock : [],
      stockMoves: Array.isArray(parsed.stockMoves) ? parsed.stockMoves : [],
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      loyalty: Array.isArray(parsed.loyalty) ? parsed.loyalty : [],
    };
  }
  globalStore.__rqmFeatureState = state;
  globalStore.__rqmFeatureStateRev = rev;
  return state;
}

function saveState(next: FeatureState) {
  globalStore.__rqmFeatureState = next;
  writeSharedJson("rqm-features.json", next);
  globalStore.__rqmFeatureStateRev = sharedRevision("rqm-features.json");
}

export function readOffers() {
  return loadState().offers;
}

export function writeOffers(offers: OfferRecord[]) {
  saveState({ ...loadState(), offers });
}

export function readStock() {
  return loadState().stock;
}

export function writeStock(stock: StockRecord[]) {
  saveState({ ...loadState(), stock });
}

export function readStockMoves() {
  return loadState().stockMoves || [];
}

export function writeStockMoves(stockMoves: StockMoveRecord[]) {
  saveState({ ...loadState(), stockMoves });
}

export function readReservations() {
  return loadState().reservations;
}

export function writeReservations(reservations: ReservationRecord[]) {
  saveState({ ...loadState(), reservations });
}

export function readLoyalty() {
  return loadState().loyalty;
}

export function writeLoyalty(loyalty: LoyaltyRecord[]) {
  saveState({ ...loadState(), loyalty });
}
