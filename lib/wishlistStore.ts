"use client";

import { useCallback, useEffect, useState } from "react";

const WISHLIST_STORAGE_KEY = "probae_wishlist_v1";

export interface WishlistItem {
  ulid: string;
  name: string;
  price: number;
  image_url?: string | null;
  calories?: number;
  category_name?: string | null;
}

export function readWishlist(): WishlistItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeWishlist(items: WishlistItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent("probae-wishlist-changed"));
}

export function toggleWishlistBowl(bowl: any): boolean {
  const ulid = bowl?.ulid || bowl?._id;
  if (!ulid) return false;
  const items = readWishlist();
  const exists = items.some((i) => i.ulid === ulid);
  if (exists) {
    writeWishlist(items.filter((i) => i.ulid !== ulid));
    return false;
  }
  const next: WishlistItem = {
    ulid,
    name: bowl.name || "Probae Bowl",
    price: Number(bowl.price || bowl.basePrice || 249),
    image_url: bowl.image_url || bowl.imageId?.url || null,
    calories: Math.round(bowl.macros?.calories ?? bowl.baseCalories ?? 320),
    category_name: bowl.category_name || null,
  };
  writeWishlist([next, ...items]);
  return true;
}

export function useWishlist() {
  const [items, setItems] = useState<WishlistItem[]>([]);

  const sync = useCallback(() => {
    setItems(readWishlist());
  }, []);

  useEffect(() => {
    sync();
    window.addEventListener("probae-wishlist-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("probae-wishlist-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, [sync]);

  const isLiked = useCallback(
    (ulid?: string | null) => {
      if (!ulid) return false;
      return items.some((i) => i.ulid === ulid);
    },
    [items]
  );

  return {
    items,
    count: items.length,
    isLiked,
    toggle: toggleWishlistBowl,
  };
}
