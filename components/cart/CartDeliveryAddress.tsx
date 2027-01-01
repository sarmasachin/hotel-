export function CartDeliveryAddress({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="cafe-cart-label">
      Delivery address
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={180}
        rows={3}
        placeholder="House, street, landmark"
        className="cafe-cart-textarea"
      />
    </label>
  );
}
