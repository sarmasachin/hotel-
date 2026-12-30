export function firstParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export function isTakeaway(value?: string | string[]) {
  const raw = firstParam(value)?.trim();
  return raw === "1" || raw === "true";
}

export function isDelivery(value?: string | string[]) {
  const raw = firstParam(value)?.trim();
  return raw === "1" || raw === "true";
}

export function readGuestMode(query: {
  table?: string | string[];
  takeaway?: string | string[];
  delivery?: string | string[];
}) {
  const delivery = isDelivery(query.delivery);
  return {
    delivery,
    takeaway: !delivery && isTakeaway(query.takeaway),
    table: delivery ? undefined : firstParam(query.table),
  };
}
