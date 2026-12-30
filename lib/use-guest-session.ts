"use client";

import { useSyncExternalStore } from "react";
import { getCartSnapshot, type CartLine } from "@/lib/cart-lines";
import { getOrderSnapshot, getShotSnapshot } from "@/lib/cart-storage";
import { subscribeSession } from "@/lib/session-bus";

const EMPTY_CART: CartLine[] = [];

function emptySubscribe() {
  return () => {};
}

export function useHydrated() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

export function useBrowserOrigin() {
  return useSyncExternalStore(emptySubscribe, () => window.location.origin, () => "");
}

export function usePlacedOrder(slug: string) {
  return useSyncExternalStore(subscribeSession, () => getOrderSnapshot(slug), () => null);
}

export function useCartLines(slug: string) {
  return useSyncExternalStore(subscribeSession, () => getCartSnapshot(slug), () => EMPTY_CART);
}

export function useShot(slug: string) {
  return useSyncExternalStore(subscribeSession, () => getShotSnapshot(slug), () => "");
}
