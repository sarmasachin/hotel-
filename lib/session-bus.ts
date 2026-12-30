const listeners = new Set<() => void>();

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitSession() {
  for (const listener of listeners) listener();
}
