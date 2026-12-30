import { readOffers, writeOffers, type OfferRecord } from "@/lib/feature-store";

function nid() {
  return `O${Date.now().toString(36)}${Math.floor(Math.random() * 900 + 100)}`;
}

function cleanCode(code: string) {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
}

export function listOffers(slug: string) {
  return readOffers()
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.createdAt - a.createdAt);
}

export function saveOffer(
  slug: string,
  input: { code?: string; kind?: string; value?: number; minSubtotal?: number; active?: boolean; id?: string },
) {
  const code = cleanCode(input.code || "");
  const kind = input.kind === "flat" ? "flat" : input.kind === "percent" ? "percent" : null;
  const value = Math.round(Number(input.value));
  const minSubtotal = Math.max(0, Math.round(Number(input.minSubtotal) || 0));
  if (code.length < 3) return { ok: false as const, error: "Enter a coupon code with at least 3 letters or numbers." };
  if (!kind) return { ok: false as const, error: "Choose percent or flat discount." };
  if (!Number.isFinite(value) || value <= 0) return { ok: false as const, error: "Enter a discount greater than 0." };
  if (kind === "percent" && value > 80) return { ok: false as const, error: "Percent discount cannot be more than 80%." };
  if (kind === "flat" && value > 5000) return { ok: false as const, error: "Flat discount cannot be more than ₹5000." };

  const all = readOffers();
  const existing = input.id ? all.find((row) => row.slug === slug && row.id === input.id) : null;
  if (all.some((row) => row.slug === slug && row.code === code && row.id !== existing?.id)) {
    return { ok: false as const, error: "That coupon code already exists." };
  }

  const next: OfferRecord = {
    id: existing?.id || nid(),
    slug,
    code,
    kind,
    value,
    minSubtotal,
    active: input.active !== false,
    createdAt: existing?.createdAt || Date.now(),
  };
  writeOffers(existing ? all.map((row) => (row.id === next.id ? next : row)) : [next, ...all]);
  return { ok: true as const, offer: next };
}

export function setOfferActive(slug: string, id: string, active: boolean) {
  const all = readOffers();
  const current = all.find((row) => row.slug === slug && row.id === id);
  if (!current) return { ok: false as const, error: "Offer not found." };
  const next = { ...current, active };
  writeOffers(all.map((row) => (row.id === id ? next : row)));
  return { ok: true as const, offer: next };
}

export function deleteOffer(slug: string, id: string) {
  const all = readOffers();
  if (!all.some((row) => row.slug === slug && row.id === id)) {
    return { ok: false as const, error: "Offer not found." };
  }
  writeOffers(all.filter((row) => !(row.slug === slug && row.id === id)));
  return { ok: true as const };
}

export function previewOffer(slug: string, code: string, subtotal: number) {
  const clean = cleanCode(code);
  if (!clean) return { ok: false as const, error: "Enter a coupon code." };
  const offer = listOffers(slug).find((row) => row.code === clean);
  if (!offer || !offer.active) return { ok: false as const, error: "This coupon is not active." };
  if (subtotal < offer.minSubtotal) {
    return { ok: false as const, error: `This coupon needs a bill of at least ₹${offer.minSubtotal}.` };
  }
  const discount = offer.kind === "percent" ? Math.round((subtotal * offer.value) / 100) : offer.value;
  return {
    ok: true as const,
    offer,
    discount: Math.min(Math.max(0, discount), subtotal),
  };
}
