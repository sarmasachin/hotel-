import { readSharedJson, sharedRevision, writeSharedJson } from "@/lib/shared-store";

export type OwnerTableRecord = {
  id: string;
  label: string;
  active?: boolean;
};

export type MenuModifier = {
  id: string;
  name: string;
  price: number;
};

export type OwnerMenuExtra = {
  id: string;
  name: string;
  category: string;
  diet: "veg" | "nonveg" | "egg";
  price: number;
  detail?: string;
  note?: string;
};

export type OwnerMenuRecord = {
  overrides: Record<
    string,
    {
      soldOut?: boolean;
      price?: number;
      name?: string;
      category?: string;
      diet?: "veg" | "nonveg" | "egg";
      detail?: string;
      deleted?: boolean;
    }
  >;
  extras: OwnerMenuExtra[];
  categories?: string[];
  modifiers?: Record<string, MenuModifier[]>;
};

export type StoredSettings = {
  name?: string;
  upiId?: string;
  open?: boolean;
  gstPercent?: number;
  gstin?: string;
  openTime?: string;
  closeTime?: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
};

type DiskState = {
  tickets: unknown[];
  scans: unknown[];
  menu: Record<string, OwnerMenuRecord>;
  tables: Record<string, OwnerTableRecord[]>;
  settings: Record<string, StoredSettings>;
  requests: unknown[];
  feedback: unknown[];
  audit: unknown[];
  closes: unknown[];
  splits: unknown[];
  merges: unknown[];
};

const globalStore = globalThis as typeof globalThis & {
  __rqmDiskState?: DiskState;
  __rqmDiskStateRev?: string;
};

function emptyState(): DiskState {
  return { tickets: [], scans: [], menu: {}, tables: {}, settings: {}, requests: [], feedback: [], audit: [], closes: [], splits: [], merges: [] };
}

function loadState(): DiskState {
  const rev = sharedRevision("rqm-state.json");
  if (globalStore.__rqmDiskState && globalStore.__rqmDiskStateRev === rev) {
    const cached = globalStore.__rqmDiskState;
    cached.settings ||= {};
    cached.requests ||= [];
    cached.feedback ||= [];
    cached.audit ||= [];
    cached.closes ||= [];
    cached.splits ||= [];
    cached.merges ||= [];
    return cached;
  }
  let state = emptyState();
  const parsed = readSharedJson<Partial<DiskState>>("rqm-state.json");
  if (parsed) {
    state = {
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : [],
      scans: Array.isArray(parsed.scans) ? parsed.scans : [],
      menu: parsed.menu && typeof parsed.menu === "object" ? parsed.menu : {},
      tables: parsed.tables && typeof parsed.tables === "object" ? parsed.tables : {},
      settings: parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {},
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : [],
      audit: Array.isArray(parsed.audit) ? parsed.audit : [],
      closes: Array.isArray(parsed.closes) ? parsed.closes : [],
      splits: Array.isArray(parsed.splits) ? parsed.splits : [],
      merges: Array.isArray(parsed.merges) ? parsed.merges : [],
    };
  }
  globalStore.__rqmDiskState = state;
  globalStore.__rqmDiskStateRev = rev;
  return state;
}

function saveState(next: DiskState) {
  globalStore.__rqmDiskState = next;
  writeSharedJson("rqm-state.json", next);
  globalStore.__rqmDiskStateRev = sharedRevision("rqm-state.json");
}

export function readTickets() {
  return loadState().tickets;
}

export function writeTickets(tickets: unknown[]) {
  const state = loadState();
  saveState({ ...state, tickets });
}

export function readScans() {
  return loadState().scans;
}

export function writeScans(scans: unknown[]) {
  const state = loadState();
  saveState({ ...state, scans });
}

export function readMenuRecord(slug: string): OwnerMenuRecord {
  return loadState().menu[slug] || { overrides: {}, extras: [] };
}

export function writeMenuRecord(slug: string, record: OwnerMenuRecord) {
  const state = loadState();
  saveState({ ...state, menu: { ...state.menu, [slug]: record } });
}

export function readTables(slug: string) {
  return loadState().tables[slug] || null;
}

export function writeTables(slug: string, tables: OwnerTableRecord[]) {
  const state = loadState();
  saveState({ ...state, tables: { ...state.tables, [slug]: tables } });
}

export function readStoredSettings(slug: string): StoredSettings {
  return loadState().settings[slug] || {};
}

export function writeStoredSettings(slug: string, settings: StoredSettings) {
  const state = loadState();
  saveState({ ...state, settings: { ...state.settings, [slug]: settings } });
}

export function readServiceRequests() {
  return loadState().requests;
}

export function writeServiceRequests(requests: unknown[]) {
  const state = loadState();
  saveState({ ...state, requests });
}

export function readFeedback() {
  return loadState().feedback;
}

export function writeFeedback(feedback: unknown[]) {
  const state = loadState();
  saveState({ ...state, feedback });
}

export function readRestaurantAudit() {
  return loadState().audit;
}

export function writeRestaurantAudit(audit: unknown[]) {
  const state = loadState();
  saveState({ ...state, audit });
}

export function readDayCloses() {
  return loadState().closes;
}

export function writeDayCloses(closes: unknown[]) {
  const state = loadState();
  saveState({ ...state, closes });
}

export function readBillSplits() {
  return loadState().splits;
}

export function writeBillSplits(splits: unknown[]) {
  const state = loadState();
  saveState({ ...state, splits });
}

export function readTableMerges() {
  return loadState().merges;
}

export function writeTableMerges(merges: unknown[]) {
  const state = loadState();
  saveState({ ...state, merges });
}
