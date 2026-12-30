import { readLoyalty, writeLoyalty, type LoyaltyRecord } from "@/lib/feature-store";

type PaidTicket = {
  slug: string;
  phone: string;
  name: string;
  total: number;
  paid: boolean;
  cancelled?: boolean;
  refunded?: boolean;
  stayId?: string | null;
  roomToken?: string | null;
  loyaltyEarned?: number;
  loyaltyRedeemed?: number;
};

export function loyaltyFor(slug: string, phone: string) {
  const clean = phone.replace(/\s/g, "");
  return readLoyalty().find((row) => row.slug === slug && row.phone === clean) || null;
}

export function listLoyalty(slug: string) {
  return readLoyalty()
    .filter((row) => row.slug === slug)
    .sort((a, b) => b.points - a.points || b.updatedAt - a.updatedAt);
}

function saveRow(next: LoyaltyRecord) {
  const all = readLoyalty().filter((row) => !(row.slug === next.slug && row.phone === next.phone));
  writeLoyalty([next, ...all]);
  return next;
}

export function previewRedeem(slug: string, phone: string, points: number, subtotal: number) {
  const clean = phone.replace(/\s/g, "");
  const want = Math.max(0, Math.round(Number(points) || 0));
  if (want === 0) return { ok: true as const, points: 0, discount: 0, balance: loyaltyFor(slug, clean)?.points || 0 };
  if (!/^[6-9]\d{9}$/.test(clean)) return { ok: false as const, error: "Enter a 10-digit mobile number to use points." };
  const balance = loyaltyFor(slug, clean)?.points || 0;
  if (want > balance) return { ok: false as const, error: "Not enough loyalty points." };
  const discount = Math.min(want, Math.max(0, subtotal));
  return { ok: true as const, points: discount, discount, balance };
}

export function redeemLoyalty(slug: string, phone: string, name: string, points: number) {
  const preview = previewRedeem(slug, phone, points, points);
  if (!preview.ok) return preview;
  if (preview.points === 0) return preview;
  const current = loyaltyFor(slug, phone);
  saveRow({
    slug,
    phone: phone.replace(/\s/g, ""),
    name: name.trim() || current?.name || "Guest",
    points: (current?.points || 0) - preview.points,
    updatedAt: Date.now(),
  });
  return preview;
}

export function restoreRedeemed(slug: string, phone: string, name: string, points: number) {
  if (points <= 0) return;
  const current = loyaltyFor(slug, phone);
  saveRow({
    slug,
    phone: phone.replace(/\s/g, ""),
    name: name.trim() || current?.name || "Guest",
    points: (current?.points || 0) + points,
    updatedAt: Date.now(),
  });
}

export function earnPointsForPaid(ticket: PaidTicket) {
  if (ticket.stayId || ticket.roomToken || ticket.cancelled || ticket.refunded || !ticket.paid) return 0;
  if (ticket.loyaltyEarned && ticket.loyaltyEarned > 0) return ticket.loyaltyEarned;
  const earned = Math.floor(Math.max(0, ticket.total) / 10);
  if (earned <= 0) return 0;
  const current = loyaltyFor(ticket.slug, ticket.phone);
  saveRow({
    slug: ticket.slug,
    phone: ticket.phone,
    name: ticket.name || current?.name || "Guest",
    points: (current?.points || 0) + earned,
    updatedAt: Date.now(),
  });
  return earned;
}

export function reverseLoyaltyOnRefund(ticket: PaidTicket) {
  if (ticket.stayId || ticket.roomToken) return;
  if (ticket.loyaltyEarned && ticket.loyaltyEarned > 0) {
    const current = loyaltyFor(ticket.slug, ticket.phone);
    saveRow({
      slug: ticket.slug,
      phone: ticket.phone,
      name: ticket.name || current?.name || "Guest",
      points: Math.max(0, (current?.points || 0) - ticket.loyaltyEarned),
      updatedAt: Date.now(),
    });
  }
  if (ticket.loyaltyRedeemed && ticket.loyaltyRedeemed > 0) {
    restoreRedeemed(ticket.slug, ticket.phone, ticket.name, ticket.loyaltyRedeemed);
  }
}
