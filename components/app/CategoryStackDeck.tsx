"use client";

import React, { useCallback, useRef } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { MealSlotConfig } from "./MealSlotAssets";
import { DEFAULT_BOWL_IMAGE } from "./RevolverBowlCarousel";
import { roundTo9 } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

export interface CategoryDeckItem {
  name: string;
  description?: string | null;
  slotBowls: any[];
  allCatBowls: any[];
}

interface CategoryStackDeckProps {
  categories: CategoryDeckItem[];
  slotMeta: MealSlotConfig;
  onSelectCategory: (categoryName: string) => void;
}

export function CategoryStackDeck({
  categories,
  slotMeta,
  onSelectCategory,
}: CategoryStackDeckProps) {
  const stackRef = useRef<HTMLDivElement>(null);
  const lastStackIdxRef = useRef(0);

  const handleStackScroll = useCallback(() => {
    const el = stackRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / 225);
    if (idx !== lastStackIdxRef.current) {
      lastStackIdxRef.current = idx;
      triggerHaptic("digit");
    }
  }, []);

  if (categories.length === 0) {
    return (
      <div className="py-8 text-center text-xs text-gray-400">
        No bowl categories found.
      </div>
    );
  }

  return (
    <div
      ref={stackRef}
      onScroll={handleStackScroll}
      style={{ WebkitOverflowScrolling: "touch" }}
      className="h-[255px] sm:h-[285px] overflow-y-auto overflow-x-hidden snap-y snap-mandatory hide-scrollbar space-y-4 pr-0.5 pb-6"
    >
      {categories.map((cat, idx) => {
        const catList = cat.slotBowls.length > 0 ? cat.slotBowls : cat.allCatBowls;
        const count = catList.length;
        const disabled = count === 0;
        const sampleBowl = catList[0];
        const minPrice =
          count > 0
            ? Math.min(...catList.map((b) => roundTo9(Number(b.price || 249))))
            : 249;
        const previewImg = sampleBowl?.image_url || DEFAULT_BOWL_IMAGE;

        return (
          <motion.button
            key={cat.name}
            type="button"
            disabled={disabled}
            whileTap={disabled ? undefined : { scale: 0.98 }}
            onClick={() => {
              if (disabled) return;
              triggerHaptic("selection");
              onSelectCategory(cat.name);
            }}
            style={{ zIndex: idx + 1 }}
            className={`sticky top-0 w-full h-[225px] sm:h-[245px] snap-start rounded-[22px] border border-gray-200/80 bg-gradient-to-br from-white via-white to-gray-50/80 shadow-[0_12px_30px_rgba(0,0,0,0.08)] p-5 text-left transition overflow-hidden relative flex flex-col justify-between ${
              disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            {/* Top Row: Category Title + Heart & Price Pill */}
            <div className="flex items-start justify-between gap-3 relative z-10">
              <div className="min-w-0 flex-1 pr-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl sm:text-2xl font-black text-neutral-900 leading-tight line-clamp-1">
                    {cat.name}
                  </h3>
                  <span
                    style={{
                      backgroundColor: `${slotMeta.color}20`,
                      color: slotMeta.color,
                    }}
                    className="px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0"
                  >
                    {count} {count === 1 ? "bowl" : "bowls"}
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 mt-1 line-clamp-1 max-w-[260px] sm:max-w-[360px]">
                  {cat.description ||
                    `Fresh ${cat.name.toLowerCase()} bowls crafted for ${slotMeta.label.toLowerCase()}`}
                </p>
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F47835]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#55C443]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#FAD038]" />
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  style={{ backgroundColor: slotMeta.color }}
                  className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs ${slotMeta.headerText}`}
                >
                  <Heart className="w-4 h-4 fill-current" />
                </span>
                <span
                  style={{ backgroundColor: slotMeta.color }}
                  className={`px-3 py-1 rounded-full text-xs font-black shadow-xs ${slotMeta.headerText}`}
                >
                  From ₹{minPrice}
                </span>
              </div>
            </div>

            {/* Middle Sample Bowl Chips + Bottom Action */}
            <div className="relative z-10 max-w-[65%] space-y-2">
              {catList.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {catList.slice(0, 2).map((b: any, bIdx: number) => (
                    <span
                      key={b.ulid || bIdx}
                      className="px-2.5 py-1 rounded-lg bg-gray-100/90 text-[10px] font-bold text-neutral-700 truncate max-w-[140px]"
                    >
                      {b.name}
                    </span>
                  ))}
                  {catList.length > 2 && (
                    <span className="px-2 py-1 rounded-lg bg-purple-50 text-[10px] font-extrabold text-[#6C0EAD]">
                      +{catList.length - 2} more
                    </span>
                  )}
                </div>
              )}
              <p className="text-xs font-extrabold text-[#6C0EAD]">
                Tap to view bowls →
              </p>
            </div>

            {/* Enlarged Cropped Circular Bowl Image in Bottom-Right */}
            <div className="pointer-events-none absolute -right-8 -bottom-14 sm:-right-10 sm:-bottom-16 w-44 h-44 sm:w-52 sm:h-52 rounded-full overflow-hidden shadow-lg bg-white border-4 border-white">
              <Image
                src={previewImg}
                alt={cat.name}
                fill
                sizes="(max-width: 640px) 140px, 200px"
                className="object-cover scale-110"
              />
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}
