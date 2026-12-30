import { readScans, writeScans } from "@/lib/local-store";
import { sharedRevision } from "@/lib/shared-store";

export type OwnerScan = {
  slug: string;
  table: string;
  at: number;
};

const globalStore = globalThis as typeof globalThis & {
  __rqmQrScans?: OwnerScan[];
  __rqmQrScansRev?: string;
};

function store() {
  const rev = sharedRevision("rqm-state.json");
  if (!globalStore.__rqmQrScans || globalStore.__rqmQrScansRev !== rev) {
    globalStore.__rqmQrScans = readScans().filter((scan): scan is OwnerScan => {
      if (!scan || typeof scan !== "object") return false;
      const row = scan as OwnerScan;
      return Boolean(row.slug && row.table && typeof row.at === "number");
    });
    globalStore.__rqmQrScansRev = rev;
  }
  return globalStore.__rqmQrScans;
}

export function addQrScan(slug: string, table: string) {
  store().push({ slug, table, at: Date.now() });
  writeScans(store());
  globalStore.__rqmQrScansRev = sharedRevision("rqm-state.json");
}

export function listQrScans(slug: string) {
  return store().filter((scan) => scan.slug === slug);
}
