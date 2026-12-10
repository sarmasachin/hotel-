export function QtyControl({
  count,
  onAdd,
  onRemove,
}: {
  count: number;
  onAdd: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="inline-flex h-10 shrink-0 items-center rounded-full border border-[#c4a574] text-[#c4a574]">
      <button type="button" onClick={onRemove} className="h-10 w-10 text-lg leading-none" aria-label="Remove one">
        −
      </button>
      <span className="min-w-5 text-center text-sm font-semibold">{count}</span>
      <button type="button" onClick={onAdd} className="h-10 w-10 text-lg leading-none" aria-label="Add one">
        +
      </button>
    </div>
  );
}

export function HotelCheckIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M6 14.5 11.5 20 22 8"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
