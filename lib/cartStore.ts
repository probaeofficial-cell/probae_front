"use client";

import { useState, useEffect, useCallback } from "react";
import { customerEndpoints } from "./customerApiService";

const CART_STORAGE_KEY = "probae_direct_cart_v1";

export interface CartItem {
  bowl_ulid: string;
  name: string;
  price: number;
  image_url?: string | null;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  meal_slot?: string;
  portion_type?: "standard" | "customized";
  scaling_strategy?: "STANDARD" | "PROFILE_SCALED";
  target_calories?: number;
  quantity: number;
}

export function roundTo9(val: number): number {
  const c = Math.ceil(val || 199);
  const r = c % 10;
  return r === 9 ? c : c + (9 - r);
}

export function readCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let pendingSyncTimer: ReturnType<typeof setTimeout> | null = null;
let hasHydratedToken: string | null = null;
let hydrateInFlight = false;

function scheduleBackendCartSync(items: CartItem[]) {
  if (typeof window === "undefined") return;
  const token = localStorage.getItem("customer_token");
  if (!token) return;
  if (pendingSyncTimer) clearTimeout(pendingSyncTimer);
  pendingSyncTimer = setTimeout(() => {
    customerEndpoints.saveCustomerCart(items, token).catch(() => {});
  }, 250);
}

function writeCart(items: CartItem[], syncToBackend = true) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("probae-cart-changed"));
  if (syncToBackend) {
    scheduleBackendCartSync(items);
  }
}

export async function hydrateCartFromBackend() {
  if (typeof window === "undefined" || hydrateInFlight) return;
  const token = localStorage.getItem("customer_token");
  if (!token) {
    hasHydratedToken = null;
    return;
  }
  if (hasHydratedToken === token) return;

  hydrateInFlight = true;
  try {
    const localItems = readCart();
    if (localItems.length === 0) {
      const res = await customerEndpoints.getCustomerCart(token);
      if (Array.isArray(res?.items) && res.items.length > 0) {
        writeCart(res.items, false);
      }
    } else {
      await customerEndpoints.saveCustomerCart(localItems, token);
    }
    hasHydratedToken = token;
  } catch {
    // Ignore transient network errors
  } finally {
    hydrateInFlight = false;
  }
}

export function addBowlToCart(
  bowl: any,
  quantity = 1,
  portionType: "standard" | "customized" = "standard"
) {
  const items = readCart();
  const ulid = bowl.ulid || bowl._id;
  if (!ulid) return;

  const price = roundTo9(Number(bowl.price || bowl.basePrice || 199));
  const mealType = bowl.mealTypes?.[0] || "L";
  const mealSlot =
    mealType === "B"
      ? "Breakfast"
      : mealType === "D"
      ? "Dinner"
      : mealType === "S"
      ? "Snack"
      : "Lunch";

  const scalingStrategy: "STANDARD" | "PROFILE_SCALED" =
    bowl.scaling_strategy || (portionType === "customized" ? "PROFILE_SCALED" : "STANDARD");
  const targetCalories = bowl.target_calories ? Number(bowl.target_calories) : undefined;
  const calories = Math.round(bowl.macros?.calories ?? bowl.baseCalories ?? bowl.calories ?? 0);
  const protein = Math.round(bowl.macros?.protein ?? bowl.protein ?? 0);
  const carbs = Math.round(bowl.macros?.carbs ?? bowl.carbs ?? 0);
  const fat = Math.round(bowl.macros?.fat ?? bowl.fat ?? 0);

  const idx = items.findIndex((i) => i.bowl_ulid === ulid);
  if (idx >= 0) {
    items[idx] = {
      ...items[idx],
      price,
      calories,
      protein,
      carbs,
      fat,
      portion_type: portionType,
      scaling_strategy: scalingStrategy,
      target_calories: targetCalories,
      quantity: Math.min(20, items[idx].quantity + quantity),
    };
  } else {
    items.push({
      bowl_ulid: ulid,
      name: bowl.name,
      price,
      image_url: bowl.image_url || bowl.imageId?.url || null,
      calories,
      protein,
      carbs,
      fat,
      meal_slot: bowl.meal_slot || mealSlot,
      portion_type: portionType,
      scaling_strategy: scalingStrategy,
      target_calories: targetCalories,
      quantity,
    });
  }
  writeCart(items);
}

export function updateCartItemQty(bowlUlid: string, nextQty: number) {
  const items = readCart();
  const updated =
    nextQty <= 0
      ? items.filter((i) => i.bowl_ulid !== bowlUlid)
      : items.map((i) =>
          i.bowl_ulid === bowlUlid ? { ...i, quantity: Math.min(20, nextQty) } : i
        );
  writeCart(updated);
}

export function clearCart() {
  writeCart([]);
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const sync = useCallback(() => {
    setItems(readCart());
  }, []);

  useEffect(() => {
    sync();
    hydrateCartFromBackend();
    const onAuthChange = () => {
      hasHydratedToken = null;
      hydrateCartFromBackend();
    };
    window.addEventListener("probae-cart-changed", sync);
    window.addEventListener("storage", sync);
    window.addEventListener("customer-auth-changed", onAuthChange);
    return () => {
      window.removeEventListener("probae-cart-changed", sync);
      window.removeEventListener("storage", sync);
      window.removeEventListener("customer-auth-changed", onAuthChange);
    };
  }, [sync]);

  const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return {
    items,
    totalCount,
    totalAmount,
    addBowl: addBowlToCart,
    updateQty: updateCartItemQty,
    clear: clearCart,
  };
}
