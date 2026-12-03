"use client";

import { useState, useEffect, useCallback } from "react";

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

function writeCart(items: CartItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("probae-cart-changed"));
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

  const idx = items.findIndex((i) => i.bowl_ulid === ulid);
  if (idx >= 0) {
    items[idx] = {
      ...items[idx],
      portion_type: portionType,
      quantity: Math.min(20, items[idx].quantity + quantity),
    };
  } else {
    items.push({
      bowl_ulid: ulid,
      name: bowl.name,
      price,
      image_url: bowl.image_url || bowl.imageId?.url || null,
      calories: Math.round(bowl.macros?.calories ?? bowl.baseCalories ?? 0),
      protein: Math.round(bowl.macros?.protein ?? 0),
      carbs: Math.round(bowl.macros?.carbs ?? 0),
      fat: Math.round(bowl.macros?.fat ?? 0),
      meal_slot: mealSlot,
      portion_type: portionType,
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
    window.addEventListener("probae-cart-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("probae-cart-changed", sync);
      window.removeEventListener("storage", sync);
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
