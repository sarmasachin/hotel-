const { parentPort, workerData } = require("worker_threads");

const sab = workerData.sab;
const flag = new Int32Array(sab, 0, 1);
const lenArr = new Int32Array(sab, 4, 1);
const bytes = new Uint8Array(sab, 8);
const projectId = workerData.projectId;
const root = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

let cachedToken = "";
let tokenExpiresAt = 0;

function reply(ok, result, error) {
  const payload = Buffer.from(JSON.stringify(ok ? { ok: true, result } : { ok: false, error: error || "store failed" }));
  if (payload.length > bytes.length) {
    const fallback = Buffer.from(JSON.stringify({ ok: false, error: "Shared store payload is too large." }));
    bytes.set(fallback);
    lenArr[0] = fallback.length;
    Atomics.store(flag, 0, 2);
    Atomics.notify(flag, 0);
    return;
  }
  bytes.set(payload);
  lenArr[0] = payload.length;
  Atomics.store(flag, 0, ok ? 1 : 2);
  Atomics.notify(flag, 0);
}

async function accessToken() {
  if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;
  const res = await fetch(
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token",
    { headers: { "Metadata-Flavor": "Google" } },
  );
  if (!res.ok) throw new Error("Shared database credentials are unavailable.");
  const data = await res.json();
  cachedToken = String(data.access_token || "");
  tokenExpiresAt = Date.now() + Math.max(30, Number(data.expires_in || 300) - 60) * 1000;
  if (!cachedToken) throw new Error("Shared database credentials are unavailable.");
  return cachedToken;
}

function docUrl(id) {
  return `${root}/rqm_shared/${encodeURIComponent(id)}`;
}

async function firestore(method, url, body) {
  const token = await accessToken();
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 404) return null;
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(data.error?.message || `Shared database error ${res.status}`);
  return data;
}

function readDoc(doc) {
  if (!doc?.fields) return null;
  return {
    json: doc.fields.json?.stringValue || "",
    rev: Number(doc.fields.rev?.integerValue || 0),
    mime: doc.fields.mime?.stringValue || "",
    b64: doc.fields.b64?.stringValue || "",
  };
}

async function getDoc(id) {
  return readDoc(await firestore("GET", docUrl(id)));
}

async function putDoc(id, fields) {
  const current = await getDoc(id);
  const rev = (current?.rev || 0) + 1;
  await firestore("PATCH", `${docUrl(id)}?currentDocument.exists=${current ? "true" : "false"}`, {
    fields: {
      json: { stringValue: fields.json || "" },
      mime: { stringValue: fields.mime || "" },
      b64: { stringValue: fields.b64 || "" },
      rev: { integerValue: String(rev) },
      updatedAt: { integerValue: String(Date.now()) },
    },
  });
  return { rev };
}

parentPort.on("message", async (msg) => {
  try {
    if (msg.op === "get") {
      reply(true, await getDoc(msg.id));
      return;
    }
    if (msg.op === "put") {
      reply(true, await putDoc(msg.id, msg.fields || {}));
      return;
    }
    if (msg.op === "delete") {
      await firestore("DELETE", docUrl(msg.id));
      reply(true, { deleted: true });
      return;
    }
    reply(false, null, "Unknown shared store operation.");
  } catch (error) {
    reply(false, null, error instanceof Error ? error.message : "Shared database error.");
  }
});
