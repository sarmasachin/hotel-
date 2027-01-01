"use client";

export type StaffRow = {
  email: string;
  name: string;
  role: string;
  disabled: boolean;
  isOwner: boolean;
};

export type StaffEditDraft = {
  currentEmail: string;
  name: string;
  email: string;
  role: string;
};

export function staffRoleLabel(role: string) {
  if (role === "reception") return "Front desk";
  if (role === "kitchen") return "Room service";
  if (role === "housekeeping") return "Housekeeping";
  if (role === "owner") return "Owner";
  return role;
}

export function StaffAddForm({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (payload: { name: string; email: string; role: string }, form: HTMLFormElement) => void;
}) {
  return (
    <form
      className="mt-4 grid gap-3 rounded-2xl border border-[#eceef5] bg-[#f4f6fb] px-4 py-4 sm:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        onSubmit(
          {
            name: String(data.get("name") || ""),
            email: String(data.get("email") || ""),
            role: String(data.get("role") || ""),
          },
          form,
        );
      }}
    >
      <label className="block text-xs font-medium text-[#5d6578]">
        Name
        <input
          name="name"
          required
          minLength={2}
          maxLength={60}
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-[#5d6578]">
        Email
        <input
          name="email"
          type="email"
          required
          maxLength={120}
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-[#5d6578] sm:col-span-2">
        Role
        <select
          name="role"
          required
          defaultValue="reception"
          className="mt-1 h-11 w-full rounded-xl border border-[#eceef5] bg-[#ffffff] px-3 text-sm"
        >
          <option value="reception">Front desk</option>
          <option value="kitchen">Room service</option>
          <option value="housekeeping">Housekeeping</option>
        </select>
      </label>
      <button type="submit" disabled={busy} className="ho-btn sm:col-span-2 sm:w-fit">
        {busy ? "Saving…" : "Create login"}
      </button>
    </form>
  );
}

export function StaffEditForm({
  draft,
  busy,
  onChange,
  onCancel,
  onSubmit,
}: {
  draft: StaffEditDraft;
  busy: boolean;
  onChange: (next: StaffEditDraft) => void;
  onCancel: () => void;
  onSubmit: (event: React.FormEvent) => void;
}) {
  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 grid gap-3 rounded-2xl border border-[#c7d2fe] bg-[#f5f3ff] px-4 py-4 sm:grid-cols-2"
    >
      <div className="flex items-center justify-between gap-2 sm:col-span-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">Update staff account</p>
        <button type="button" onClick={onCancel} className="text-xs font-semibold text-[#64748b] hover:text-[#13162b]">
          Cancel
        </button>
      </div>
      <label className="block text-xs font-medium text-[#475569]">
        Name
        <input
          required
          minLength={2}
          maxLength={60}
          value={draft.name}
          onChange={(event) => onChange({ ...draft, name: event.target.value })}
          className="mt-1 h-11 w-full rounded-xl border border-[#dbe2ee] bg-white px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-[#475569]">
        Email (login ID)
        <input
          type="email"
          required
          maxLength={120}
          value={draft.email}
          onChange={(event) => onChange({ ...draft, email: event.target.value })}
          className="mt-1 h-11 w-full rounded-xl border border-[#dbe2ee] bg-white px-3 text-sm"
        />
      </label>
      <label className="block text-xs font-medium text-[#475569] sm:col-span-2">
        Role
        <select
          required
          value={draft.role}
          onChange={(event) => onChange({ ...draft, role: event.target.value })}
          className="mt-1 h-11 w-full rounded-xl border border-[#dbe2ee] bg-white px-3 text-sm"
        >
          <option value="reception">Front desk</option>
          <option value="kitchen">Room service</option>
          <option value="housekeeping">Housekeeping</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className="ho-btn">
          {busy ? "Saving…" : "Save changes"}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="ho-btn-ghost">
          Cancel
        </button>
      </div>
    </form>
  );
}
