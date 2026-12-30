import { formatRupee } from "@/lib/format-rupee";
import { readSharedJson, writeSharedJson } from "@/lib/shared-store";

export type HotelOwnerPlanId = "demo" | "trial" | "starter" | "growth";

export type HotelOwnerPlan = {
  id: HotelOwnerPlanId;
  name: string;
  amount: number;
  days: number;
  detail: string;
};

export type HotelOwnerInvoice = {
  id: string;
  planId: HotelOwnerPlanId;
  amount: number;
  status: "due" | "paid";
  createdAt: number;
  paidAt: number | null;
  reference: string;
};

export type HotelOwnerBilling = {
  email: string;
  planId: HotelOwnerPlanId;
  status: "trial" | "active" | "expired";
  startedAt: number;
  renewsAt: number | null;
  invoices: HotelOwnerInvoice[];
};

export const HOTEL_OWNER_PLANS: HotelOwnerPlan[] = [
  { id: "trial", name: "Trial", amount: 0, days: 14, detail: "14 days to run the hotel admin." },
  { id: "starter", name: "Starter", amount: 1499, days: 30, detail: "One owner account, monthly software plan." },
  { id: "growth", name: "Growth", amount: 2999, days: 30, detail: "Monthly plan for a growing hotel group." },
];

type BillingFile = { owners: HotelOwnerBilling[] };

function readFile(): BillingFile {
  const parsed = readSharedJson<BillingFile>("hotel-owner-billing.json");
  if (!parsed || !Array.isArray(parsed.owners)) return { owners: [] };
  return { owners: parsed.owners };
}

function writeFile(file: BillingFile) {
  writeSharedJson("hotel-owner-billing.json", file);
}

function planById(id: string) {
  return HOTEL_OWNER_PLANS.find((plan) => plan.id === id) || null;
}

function refreshStatus(row: HotelOwnerBilling): HotelOwnerBilling {
  if (row.planId === "demo") return { ...row, status: "active", renewsAt: null };
  if (row.renewsAt && row.renewsAt < Date.now()) return { ...row, status: "expired" };
  return row;
}

export function ensureOwnerBilling(emailRaw: string, homeSlug: string) {
  const email = emailRaw.trim().toLowerCase();
  const file = readFile();
  const existing = file.owners.find((row) => row.email === email);
  if (existing) return refreshStatus(existing);
  const now = Date.now();
  const demo = homeSlug.trim().toLowerCase() === "himalayan-roost";
  const row: HotelOwnerBilling = {
    email,
    planId: demo ? "demo" : "trial",
    status: demo ? "active" : "trial",
    startedAt: now,
    renewsAt: demo ? null : now + 14 * 24 * 60 * 60 * 1000,
    invoices: [],
  };
  file.owners.push(row);
  writeFile(file);
  return row;
}

export function startOwnerTrial(email: string) {
  return ensureOwnerBilling(email, "");
}

function publicBilling(row: HotelOwnerBilling) {
  const plan =
    row.planId === "demo"
      ? { id: "demo" as const, name: "Demo", amount: 0, days: 0, detail: "Included demo hotel plan." }
      : planById(row.planId) || HOTEL_OWNER_PLANS[0];
  return {
    planId: row.planId,
    planName: plan.name,
    status: row.status,
    amountLabel: formatRupee(plan.amount),
    renewsAt: row.renewsAt,
    plans: HOTEL_OWNER_PLANS.map((entry) => ({
      ...entry,
      amountLabel: formatRupee(entry.amount),
    })),
    invoices: row.invoices
      .slice()
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((invoice) => ({
        ...invoice,
        amountLabel: formatRupee(invoice.amount),
      })),
  };
}

export function getOwnerBillingView(email: string, homeSlug: string) {
  return publicBilling(ensureOwnerBilling(email, homeSlug));
}

export function startOwnerPlan(emailRaw: string, homeSlug: string, planIdRaw: string) {
  const plan = planById(planIdRaw);
  if (!plan || plan.id === "trial") {
    return { ok: false as const, error: "Choose Starter or Growth." };
  }
  const email = emailRaw.trim().toLowerCase();
  const file = readFile();
  const current = refreshStatus(ensureOwnerBilling(email, homeSlug));
  const index = file.owners.findIndex((row) => row.email === email);
  const row = index >= 0 ? file.owners[index] : current;
  const open = row.invoices.find((invoice) => invoice.status === "due" && invoice.planId === plan.id);
  if (open) return { ok: true as const, billing: publicBilling(refreshStatus(row)), invoice: open };
  const invoice: HotelOwnerInvoice = {
    id: `INV-${Date.now().toString(36).toUpperCase()}`,
    planId: plan.id,
    amount: plan.amount,
    status: "due",
    createdAt: Date.now(),
    paidAt: null,
    reference: "",
  };
  row.invoices = [invoice, ...row.invoices].slice(0, 40);
  if (index >= 0) file.owners[index] = row;
  else file.owners.push(row);
  writeFile(file);
  return { ok: true as const, billing: publicBilling(refreshStatus(row)), invoice };
}

export function payOwnerInvoice(emailRaw: string, homeSlug: string, invoiceId: string, referenceRaw: string) {
  const reference = referenceRaw.trim();
  if (reference.length < 4 || reference.length > 80) {
    return { ok: false as const, error: "Enter the UPI or bank reference (4–80 chars)." };
  }
  const email = emailRaw.trim().toLowerCase();
  ensureOwnerBilling(email, homeSlug);
  const file = readFile();
  const index = file.owners.findIndex((row) => row.email === email);
  if (index < 0) return { ok: false as const, error: "Billing record not found." };
  const row = file.owners[index];
  const invoice = row.invoices.find((entry) => entry.id === invoiceId.trim());
  if (!invoice) return { ok: false as const, error: "Invoice not found." };
  if (invoice.status === "paid") return { ok: false as const, error: "This invoice is already paid." };
  const plan = planById(invoice.planId);
  if (!plan) return { ok: false as const, error: "Plan not found." };
  const now = Date.now();
  invoice.status = "paid";
  invoice.paidAt = now;
  invoice.reference = reference;
  row.planId = plan.id;
  row.status = "active";
  row.startedAt = now;
  row.renewsAt = now + plan.days * 24 * 60 * 60 * 1000;
  file.owners[index] = row;
  writeFile(file);
  return { ok: true as const, billing: publicBilling(row) };
}
