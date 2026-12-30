export function CartDeliveryAddress({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="mt-3 block text-sm text-neutral-600">
      Delivery address
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={180}
        rows={3}
        placeholder="House, street, landmark"
        className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2 text-base text-neutral-900"
      />
    </label>
  );
}
