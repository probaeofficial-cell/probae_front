"use client";

import React, { useCallback, useEffect, useRef } from "react";
import Image from "next/image";
import { Heart } from "lucide-react";
import { MealSlotConfig } from "./MealSlotAssets";
import { roundTo9 } from "@/lib/cartStore";
import { useWishlist } from "@/lib/wishlistStore";
import { triggerHaptic } from "@/lib/haptics";

export const DEFAULT_BOWL_IMAGE = "/images/default-bowl.jpg";

interface RevolverBowlCarouselProps {
  bowls: any[];
  slotMeta: MealSlotConfig;
  cartItems: { bowl_ulid: string; quantity: number }[];
  onSelectBowl: (index: number) => void;
  onQuickAdd: (bowl: any) => void;
}

export function RevolverBowlCarousel({
  bowls,
  slotMeta,
  cartItems,
  onSelectBowl,
  onQuickAdd,
}: RevolverBowlCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const { isLiked, toggle: toggleWishlist } = useWishlist();

  const applyRevolverTransforms = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const containerCenter = containerRect.left + containerRect.width / 2;
    const stride = 300;

    cardRefs.current.forEach((card) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const cardCenter = rect.left + rect.width / 2;
      const rawDist = (cardCenter - containerCenter) / stride;
      const clamped = Math.max(-2, Math.min(2, rawDist));
      const absDist = Math.abs(clamped);

      const scale = Math.max(0.84, 1 - absDist * 0.09);
      const translateY = Math.pow(absDist, 1.4) * 14;
      const rotate = clamped * 4.5;
      const opacity = Math.max(0.65, 1 - absDist * 0.18);

      card.style.transform = `translateY(${translateY.toFixed(1)}px) rotate(${rotate.toFixed(
        2
      )}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = opacity.toFixed(2);
      card.style.zIndex = String(Math.round(20 - absDist * 5));
    });
  }, []);

  const handleScroll = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(applyRevolverTransforms);
  }, [applyRevolverTransforms]);

  useEffect(() => {
    applyRevolverTransforms();
    window.addEventListener("resize", applyRevolverTransforms);
    return () => {
      window.removeEventListener("resize", applyRevolverTransforms);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [bowls, applyRevolverTransforms]);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="flex gap-4 overflow-x-auto overflow-y-hidden hide-scrollbar snap-x snap-center px-[calc(50%-145px)] sm:px-6 pt-3 pb-7"
      style={{ touchAction: "pan-x pan-y" }}
    >
      {bowls.map((bowl, idx) => {
        const bowlPrice = roundTo9(Number(bowl.price || 249));
        const bowlKey = bowl.ulid || bowl._id || `${idx}`;
        const cartItem = cartItems.find((i) => i.bowl_ulid === bowlKey);
        const imgSrc = bowl.image_url || DEFAULT_BOWL_IMAGE;

        return (
          <div
            key={bowlKey}
            ref={(el) => {
              cardRefs.current[idx] = el;
            }}
            role="button"
            tabIndex={0}
            onClick={() => {
              triggerHaptic("selection");
              onSelectBowl(idx);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectBowl(idx);
              }
            }}
            style={{ willChange: "transform, opacity" }}
            className="w-[285px] sm:w-[320px] shrink-0 snap-center rounded-2xl border border-gray-200/80 bg-white shadow-[0_10px_28px_rgba(0,0,0,0.07)] hover:shadow-[0_16px_34px_rgba(0,0,0,0.11)] transition-shadow p-4 flex flex-col justify-between cursor-pointer"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h3 className="text-base font-black text-neutral-900 leading-tight truncate mb-1">
                  {bowl.name}
                </h3>
                <div className="flex items-center gap-1 mb-2">
                  <span className="w-2 h-2 rounded-full bg-[#E6683B]" />
                  <span className="w-2 h-2 rounded-full bg-[#41A64E]" />
                  <span className="w-2 h-2 rounded-full bg-[#FACC15]" />
                </div>
                <p className="text-xs font-extrabold text-neutral-700 mb-2">
                  {Math.round(bowl.macros?.calories || 320)} kcal
                </p>
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  {[
                    { k: "protein", l: "Protein" },
                    { k: "carbs", l: "Carb" },
                    { k: "fiber", l: "Fiber" },
                    { k: "fat", l: "Fat" },
                  ].map(({ k, l }) => (
                    <div key={k}>
                      <p className="text-xs font-black text-neutral-900">
                        {Math.round(bowl.macros?.[k] || 0)}
                      </p>
                      <p className="text-[9px] text-neutral-400">{l}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col items-end gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic("selection");
                      toggleWishlist(bowl);
                    }}
                    style={{ color: slotMeta.color }}
                    className="w-6 h-6 rounded-full border border-current/30 bg-white flex items-center justify-center hover:scale-110 transition cursor-pointer"
                    aria-label="Like bowl"
                  >
                    <Heart className={`w-3 h-3 ${isLiked(bowlKey) ? "fill-current" : ""}`} />
                  </button>
                  <span
                    style={{ backgroundColor: slotMeta.color }}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${slotMeta.headerText}`}
                  >
                    From ₹{bowlPrice}
                  </span>
                </div>
                <div className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-gray-100 shadow-sm bg-white">
                  <Image src={imgSrc} alt={bowl.name} fill sizes="(max-width: 640px) 220px, 320px" className="object-cover" />
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#6C0EAD]">
                Tap for details &amp; customize →
              </span>
              {cartItem ? (
                <span className="px-2.5 py-1 rounded-lg bg-purple-100 text-[#6C0EAD] text-[11px] font-black">
                  {cartItem.quantity} in bag
                </span>
              ) : (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic("impact");
                    onQuickAdd(bowl);
                  }}
                  className="px-3 py-1 rounded-lg bg-[#41A64E] hover:bg-[#389443] text-white text-[11px] font-bold cursor-pointer"
                >
                  + Add
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
