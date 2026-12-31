import { existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "fs";
import path from "path";
import { Worker } from "worker_threads";

type SharedDoc = { json?: string; rev?: number; mime?: string; b64?: string };
type WorkerReply = { ok: boolean; result?: SharedDoc | { rev: number; deleted?: boolean } | null; error?: string };

const globalStore = globalThis as typeof globalThis & {
  __rqmSharedWorker?: Worker;
  __rqmSharedSab?: SharedArrayBuffer;
  __rqmSharedLock?: Int32Array;
};

function dataDir() {
  return path.join(process.cwd(), ".data");
}

function safeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
}

export function sharedStoreKind(): "file" | "firestore" {
  return process.env.RQM_SHARED_STORE?.trim() === "firestore" ? "firestore" : "file";
}

function filePath(name: string) {
  return path.join(dataDir(), safeName(name));
}

function fileRevision(name: string) {
  const file = filePath(name);
  if (!existsSync(file)) return "missing";
  const stat = statSync(file);
  return `${stat.mtimeMs}:${stat.size}`;
}

function readFileJson<T>(name: string): T | null {
  const file = filePath(name);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

function writeFileAtomic(name: string, contents: string | Buffer, mode?: number) {
  mkdirSync(dataDir(), { recursive: true });
  const file = filePath(name);
  const nonce = `${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`;
  const tmp = `${file}.${nonce}.tmp`;
  writeFileSync(tmp, contents, mode ? { mode } : undefined);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      renameSync(tmp, file);
      return;
    } catch (err) {
      if (attempt === 2) {
        try {
          if (existsSync(tmp)) unlinkSync(tmp);
        } catch {
          // ignore cleanup failure
        }
        throw err;
      }
    }
  }
}

function projectId() {
  return (
    process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
    process.env.GCLOUD_PROJECT?.trim() ||
    "hotel-qr-menu-sachin"
  );
}

function firestoreCall(message: Record<string, unknown>): WorkerReply {
  if (!globalStore.__rqmSharedSab) {
    globalStore.__rqmSharedSab = new SharedArrayBuffer(8 + 4_000_000);
    globalStore.__rqmSharedLock = new Int32Array(globalStore.__rqmSharedSab, 0, 1);
    globalStore.__rqmSharedWorker = new Worker(path.join(process.cwd(), "lib", "shared-store-worker.cjs"), {
      workerData: { sab: globalStore.__rqmSharedSab, projectId: projectId() },
    });
    globalStore.__rqmSharedWorker.unref();
  }
  const sab = globalStore.__rqmSharedSab;
  const flag = globalStore.__rqmSharedLock as Int32Array;
  const lenArr = new Int32Array(sab, 4, 1);
  const bytes = new Uint8Array(sab, 8);
  Atomics.store(flag, 0, 0);
  globalStore.__rqmSharedWorker?.postMessage(message);
  const waited = Atomics.wait(flag, 0, 0, 20000);
  if (waited === "timed-out") throw new Error("Shared database timed out.");
  const payload = Buffer.from(bytes.subarray(0, lenArr[0])).toString("utf8");
  const parsed = JSON.parse(payload) as WorkerReply;
  if (!parsed.ok) throw new Error(parsed.error || "Shared database error.");
  return parsed;
}

export function sharedRevision(name: string) {
  const key = safeName(name);
  if (sharedStoreKind() === "file") return fileRevision(key);
  const doc = firestoreCall({ op: "get", id: key }).result as SharedDoc | null;
  return doc ? String(doc.rev || 0) : "missing";
}

export function readSharedJson<T>(name: string): T | null {
  const key = safeName(name);
  if (sharedStoreKind() === "file") return readFileJson<T>(key);
  const doc = firestoreCall({ op: "get", id: key }).result as SharedDoc | null;
  if (!doc?.json) return null;
  try {
    return JSON.parse(doc.json) as T;
  } catch {
    return null;
  }
}

export function writeSharedJson(name: string, value: unknown, mode?: number) {
  const key = safeName(name);
  const json = `${JSON.stringify(value, null, 2)}\n`;
  if (sharedStoreKind() === "file") {
    writeFileAtomic(key, json, mode);
    return;
  }
  firestoreCall({ op: "put", id: key, fields: { json } });
}

export function deleteSharedJson(name: string) {
  const key = safeName(name);
  if (sharedStoreKind() === "file") {
    const file = filePath(key);
    if (existsSync(file)) unlinkSync(file);
    return;
  }
  firestoreCall({ op: "delete", id: key });
}

function photoParts(slug: string, itemId: string, ext: string) {
  const cleanSlug = slug.trim().toLowerCase();
  const cleanId = itemId.trim();
  if (!/^[a-z0-9-]{1,40}$/.test(cleanSlug) || !/^[a-z0-9-]{1,80}$/i.test(cleanId)) return null;
  if (!["jpg", "png", "webp"].includes(ext)) return null;
  return { slug: cleanSlug, itemId: cleanId, ext };
}

function photoFile(slug: string, itemId: string, ext: string) {
  return path.join(dataDir(), "menu-photos", slug, `${itemId}.${ext}`);
}

function photoDocId(slug: string, itemId: string, ext: string) {
  return safeName(`photo_${slug}_${itemId}_${ext}`);
}

export function readSharedPhoto(slug: string, itemId: string, ext: string): { mime: string; bytes: Buffer } | null {
  const parts = photoParts(slug, itemId, ext);
  if (!parts) return null;
  if (sharedStoreKind() === "file") {
    const file = photoFile(parts.slug, parts.itemId, parts.ext);
    if (!existsSync(file)) return null;
    const mime = parts.ext === "png" ? "image/png" : parts.ext === "webp" ? "image/webp" : "image/jpeg";
    return { mime, bytes: readFileSync(file) };
  }
  const doc = firestoreCall({ op: "get", id: photoDocId(parts.slug, parts.itemId, parts.ext) }).result as SharedDoc | null;
  if (!doc?.b64) return null;
  return { mime: doc.mime || "image/jpeg", bytes: Buffer.from(doc.b64, "base64") };
}

export function writeSharedPhoto(slug: string, itemId: string, ext: string, mime: string, bytes: Buffer) {
  const parts = photoParts(slug, itemId, ext);
  if (!parts) return;
  if (sharedStoreKind() === "file") {
    mkdirSync(path.dirname(photoFile(parts.slug, parts.itemId, parts.ext)), { recursive: true });
    writeFileSync(photoFile(parts.slug, parts.itemId, parts.ext), bytes);
    return;
  }
  firestoreCall({
    op: "put",
    id: photoDocId(parts.slug, parts.itemId, parts.ext),
    fields: { mime, b64: bytes.toString("base64") },
  });
}

export function deleteSharedPhoto(slug: string, itemId: string, ext: string) {
  const parts = photoParts(slug, itemId, ext);
  if (!parts) return;
  if (sharedStoreKind() === "file") {
    const file = photoFile(parts.slug, parts.itemId, parts.ext);
    if (existsSync(file)) unlinkSync(file);
    return;
  }
  firestoreCall({ op: "delete", id: photoDocId(parts.slug, parts.itemId, parts.ext) });
}

export function findSharedPhoto(slug: string, itemId: string) {
  for (const ext of ["jpg", "png", "webp"]) {
    const found = readSharedPhoto(slug, itemId, ext);
    if (found) return found;
  }
  return null;
}
