import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDemoRestaurant } from "@/lib/demo-menu";
import {
  getKitchenTicket,
  isPaidMethod,
  isReceptionAction,
  listKitchenTickets,
  markTicketPaid,
  publicTicketView,
  rejectTicketClaim,
} from "@/lib/kitchen-orders";
import { applyTicketDiscount, refundTicket, settleTableBill } from "@/lib/restaurant-bill-ops";
import { listDeskBillSplits, publicSplitView } from "@/lib/restaurant-split";
import { closeSettledMerges, listOpenTableMerges, publicTableMerge } from "@/lib/restaurant-merge";
import { cancelBillSplit, createBillSplit, paySplitShare, splitLockError, unpaySplitShare } from "@/lib/restaurant-split-ops";
import { listOwnerTables } from "@/lib/owner-tables";
import { recordRestaurantAudit } from "@/lib/restaurant-ops";
import {
  assertStaffCsrf,
  getStaffSessionCookieName,
  readStaffSession,
  staffCanUseReception,
} from "@/lib/staff-auth";
import {
  assertSameOrigin,
  readCsrfHeader,
  sameOriginFailedJson,
  staffClientMeta,
} from "@/lib/staff-guard";

async function requireReceptionSession(request: Request) {
  const jar = await cookies();
  const meta = staffClientMeta(request);
  const session = readStaffSession(jar.get(getStaffSessionCookieName())?.value, {
    ip: meta.ip,
    userAgent: meta.userAgent,
  });
  if (!session) return { ok: false as const, status: 401 as const };
  if (!staffCanUseReception(session)) return { ok: false as const, status: 403 as const };
  return { ok: true as const, session };
}

export async function GET(request: Request) {
  const auth = await requireReceptionSession(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Reception access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const session = auth.session;

  const url = new URL(request.url);
  const slug = (url.searchParams.get("slug")?.trim() || session.slug).toLowerCase();
  if (slug !== session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (!getDemoRestaurant(slug)) {
    return NextResponse.json({ ok: false, error: "This restaurant couldn't be found. Please refresh and try again." }, { status: 404 });
  }

  const orders = listKitchenTickets(slug).map(publicTicketView);
  const tables = listOwnerTables(slug)
    .filter((table) => table.active !== false)
    .map((table) => ({ id: table.id, label: table.label }));
  return NextResponse.json(
    {
      ok: true,
      restaurant: slug,
      staff: { name: session.name, role: session.role, email: session.email },
      orders,
      splits: listDeskBillSplits(slug).map(publicSplitView),
      merges: listOpenTableMerges(slug).map((merge) => publicTableMerge(slug, merge)),
      tables,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function PATCH(request: Request) {
  if (!assertSameOrigin(request)) return sameOriginFailedJson();

  const auth = await requireReceptionSession(request);
  if (!auth.ok) {
    return NextResponse.json(
      { ok: false, error: auth.status === 403 ? "Reception access required." : "Your session has expired. Please sign in again." },
      { status: auth.status },
    );
  }
  const session = auth.session;
  if (!assertStaffCsrf(session, readCsrfHeader(request))) {
    return NextResponse.json({ ok: false, error: "For your security, this page needs a quick refresh. Please refresh and try again." }, { status: 403 });
  }

  let body: {
    slug?: string;
    id?: string;
    action?: string;
    table?: string;
    discount?: number;
    method?: string;
    parts?: number;
    mode?: string;
    assignments?: Record<string, number>;
    splitId?: unknown;
    shareId?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Something looked incomplete. Please check your details and try again." }, { status: 400 });
  }

  const slug = (body.slug?.trim() || session.slug).toLowerCase();
  const id = body.id?.trim() || "";
  const action = body.action?.trim() || "";
  if (slug !== session.slug) {
    return NextResponse.json({ ok: false, error: "This restaurant is not available in your account. Please select your restaurant again." }, { status: 403 });
  }
  if (action === "split_create" || action === "split_pay" || action === "split_cancel" || action === "split_unpay") {
    return splitAction(slug, session.email, action, body);
  }
  if (!isReceptionAction(action)) {
    return NextResponse.json({ ok: false, error: "Couldn't update this request. Please try again." }, { status: 400 });
  }

  if (action === "settle_table") {
    const table = body.table?.trim() || "";
    const settled = settleTableBill(slug, table, session.email);
    if (!settled.ok) return NextResponse.json({ ok: false, error: settled.error }, { status: 400 });
    recordRestaurantAudit(slug, session.email, "settle_table", `Table ${table}`);
    return NextResponse.json(
      { ok: true, orders: settled.orders.map(publicTicketView) },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!id || id.length > 32) {
    return NextResponse.json({ ok: false, error: "Couldn't update this request. Please try again." }, { status: 400 });
  }

  if (action === "discount") {
    const discounted = applyTicketDiscount(slug, id, Number(body.discount));
    if (!discounted.ok) return NextResponse.json({ ok: false, error: discounted.error }, { status: 400 });
    recordRestaurantAudit(slug, session.email, "discount", `${id} · ₹${discounted.order.discount || 0}`);
    return NextResponse.json({ ok: true, order: publicTicketView(discounted.order) }, { headers: { "Cache-Control": "no-store" } });
  }

  if (action === "refund") {
    const refunded = refundTicket(slug, id, session.email);
    if (!refunded.ok) return NextResponse.json({ ok: false, error: refunded.error }, { status: 400 });
    recordRestaurantAudit(slug, session.email, "refund", id);
    return NextResponse.json({ ok: true, order: publicTicketView(refunded.order) }, { headers: { "Cache-Control": "no-store" } });
  }

  const current = getKitchenTicket(slug, id);
  if (current?.refunded) {
    return NextResponse.json({ ok: false, error: "Refunded orders cannot be billed." }, { status: 409 });
  }
  if (action === "mark_paid" && splitLockError(slug, id)) {
    return NextResponse.json({ ok: false, error: splitLockError(slug, id) }, { status: 409 });
  }

  const methodRaw = typeof body.method === "string" ? body.method.trim().toLowerCase() : "";
  if (action === "mark_paid" && methodRaw && (!isPaidMethod(methodRaw) || methodRaw === "online")) {
    return NextResponse.json({ ok: false, error: "Choose cash, UPI, or card." }, { status: 400 });
  }

  const updated =
    action === "mark_paid"
      ? markTicketPaid(slug, id, session.email, methodRaw && isPaidMethod(methodRaw) ? methodRaw : null)
      : rejectTicketClaim(slug, id);

  if (!updated) {
    return NextResponse.json({ ok: false, error: "This order couldn't be found. Please refresh the page." }, { status: 404 });
  }
  if (updated.cancelled) {
    return NextResponse.json({ ok: false, error: "Cancelled orders cannot be billed." }, { status: 409 });
  }
  if (action === "mark_paid") {
    recordRestaurantAudit(slug, session.email, "mark_paid", methodRaw ? `${id} · ${methodRaw}` : id);
    closeSettledMerges(slug);
  }
  return NextResponse.json(
    { ok: true, order: publicTicketView(updated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

function textField(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function splitAction(
  slug: string,
  email: string,
  action: "split_create" | "split_pay" | "split_cancel" | "split_unpay",
  body: {
    id?: string;
    table?: string;
    method?: string;
    parts?: number;
    mode?: string;
    assignments?: Record<string, number>;
    splitId?: unknown;
    shareId?: unknown;
  },
) {
  if (action === "split_create") {
    const parts = typeof body.parts === "number" ? body.parts : Number(body.parts);
    if (!Number.isInteger(parts) || parts < 2 || parts > 6) {
      return NextResponse.json({ ok: false, error: "Split between 2 and 6 guests." }, { status: 400 });
    }
    if (body.mode !== "equal" && body.mode !== "items") {
      return NextResponse.json({ ok: false, error: "Choose equal or item split." }, { status: 400 });
    }
    const created = createBillSplit(slug, {
      table: typeof body.table === "string" ? body.table : null,
      orderId: typeof body.id === "string" ? body.id : "",
      parts,
      mode: body.mode,
      assignments: body.assignments && typeof body.assignments === "object" ? body.assignments : {},
    });
    if (!created.ok) return NextResponse.json({ ok: false, error: created.error }, { status: 400 });
    recordRestaurantAudit(slug, email, "split_create", `${created.split.tableLabel} · ${created.split.shares.length} guests`);
    return NextResponse.json({ ok: true, split: publicSplitView(created.split) }, { headers: { "Cache-Control": "no-store" } });
  }
  const splitId = textField(body.splitId);
  if (!splitId) return NextResponse.json({ ok: false, error: "This split bill couldn't be found. Please refresh the page." }, { status: 400 });
  if (action === "split_cancel") {
    const cancelled = cancelBillSplit(slug, splitId);
    if (!cancelled.ok) return NextResponse.json({ ok: false, error: cancelled.error }, { status: 400 });
    recordRestaurantAudit(slug, email, "split_cancel", cancelled.split.tableLabel);
    return NextResponse.json({ ok: true, split: publicSplitView(cancelled.split) }, { headers: { "Cache-Control": "no-store" } });
  }
  const shareId = textField(body.shareId);
  if (action === "split_unpay") {
    const undone = unpaySplitShare(slug, splitId, shareId);
    if (!undone.ok) return NextResponse.json({ ok: false, error: undone.error }, { status: 400 });
    if (undone.fresh) recordRestaurantAudit(slug, email, "split_unpay", `${undone.split.tableLabel} · ${shareId}`);
    return NextResponse.json({ ok: true, split: publicSplitView(undone.split) }, { headers: { "Cache-Control": "no-store" } });
  }
  const method = typeof body.method === "string" ? body.method.trim().toLowerCase() : "";
  if (!isPaidMethod(method) || method === "online") return NextResponse.json({ ok: false, error: "Choose cash, UPI, or card." }, { status: 400 });
  const paid = paySplitShare(slug, splitId, shareId, method, email);
  if (!paid.ok) return NextResponse.json({ ok: false, error: paid.error }, { status: 400 });
  if (paid.fresh) recordRestaurantAudit(slug, email, "split_pay", `${paid.split.tableLabel} · ${shareId} · ${method}`);
  return NextResponse.json(
    { ok: true, split: publicSplitView(paid.split), orders: paid.orders.map(publicTicketView) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
