"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, PanInfo } from "framer-motion";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Heart,
  Lock,
  Minus,
  Package,
  Plus,
  RotateCcw,
} from "lucide-react";
import { MealSlotConfig } from "./MealSlotAssets";
import { DEFAULT_BOWL_IMAGE } from "./RevolverBowlCarousel";
import { useCart, roundTo9 } from "@/lib/cartStore";
import { useWishlist } from "@/lib/wishlistStore";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { customerEndpoints } from "@/lib/customerApiService";
import { triggerHaptic } from "@/lib/haptics";

interface BowlShowcaseContentProps {
  bowl: any;
  slotMeta: MealSlotConfig;
  mealSlotName?: string;
  onboardingCompleted: boolean;
  onBack: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  countLabel?: string;
  totalBowls?: number;
  activeIndex?: number;
}

const BAG_SPLASH_ITEMS = [
  { emoji: "🥬", x: -68, y: -74, rotate: -35, delay: 0 },
  { emoji: "🍅", x: -34, y: -96, rotate: 22, delay: 0.03 },
  { emoji: "🥑", x: 0, y: -108, rotate: -15, delay: 0.05 },
  { emoji: "🌽", x: 38, y: -92, rotate: 30, delay: 0.02 },
  { emoji: "🥕", x: 70, y: -70, rotate: 42, delay: 0.06 },
  { emoji: "🥗", x: -18, y: -82, rotate: -20, delay: 0.04 },
  { emoji: "✨", x: 22, y: -78, rotate: 18, delay: 0.07 },
];

const cardVariants = {
  enter: (dir: number) => ({
    x: dir >= 0 ? 220 : -220,
    y: 26,
    rotate: dir >= 0 ? 10 : -10,
    opacity: 0,
    scale: 0.88,
  }),
  center: {
    x: 0,
    y: 0,
    rotate: 0,
    opacity: 1,
    scale: 1,
  },
  exit: (dir: number) => ({
    x: dir >= 0 ? -220 : 220,
    y: 26,
    rotate: dir >= 0 ? -10 : 10,
    opacity: 0,
    scale: 0.88,
  }),
};

export function BowlShowcaseContent({
  bowl,
  slotMeta,
  mealSlotName,
  onboardingCompleted,
  onBack,
  onPrev,
  onNext,
  countLabel,
  totalBowls = 1,
  activeIndex = 0,
}: BowlShowcaseContentProps) {
  const { items, addBowl, totalCount, totalAmount } = useCart();
  const { isLiked, toggle: toggleWishlist } = useWishlist();
  const { token, profile } = useCustomerSession();
  const bowlMealType = bowl?.meal_category_name || bowl?.meal_slot || bowl?.mealTypes?.[0];
  const effectiveMealSlot =
    bowlMealType === "B"
      ? "Breakfast"
      : bowlMealType === "D"
      ? "Dinner"
      : bowlMealType === "S"
      ? "Snacks"
      : bowlMealType === "L"
      ? "Lunch"
      : bowlMealType || mealSlotName || "Lunch";
  const [isFlipped, setIsFlipped] = useState(false);
  const [direction, setDirection] = useState(1);
  const [portionType, setPortionType] = useState<"standard" | "customized">(
    onboardingCompleted ? "customized" : "standard"
  );
  const [customTargetCalories, setCustomTargetCalories] = useState<number | null>(null);
  const [scaledPreview, setScaledPreview] = useState<any | null>(null);
  const [isScaling, setIsScaling] = useState(false);
  const [bagPulse, setBagPulse] = useState(false);
  const [isDropping, setIsDropping] = useState(false);
  const [showCheckPopup, setShowCheckPopup] = useState(false);
  const [justAddedName, setJustAddedName] = useState<string | null>(null);

  const bowlKey = bowl ? bowl.ulid || bowl._id : "empty";

  // Reset custom calorie override when switching to a different bowl
  useEffect(() => {
    setCustomTargetCalories(null);
    setScaledPreview(null);
  }, [bowlKey]);

  // Call backend scaling engine when customized mode is active
  useEffect(() => {
    if (!bowl || !token || !onboardingCompleted || portionType !== "customized") {
      setScaledPreview(null);
      setIsScaling(false);
      return;
    }

    let cancelled = false;
    setIsScaling(true);
    const timer = setTimeout(async () => {
      try {
        const res = await customerEndpoints.scaleCustomerBowl(
          {
            bowl_ulid: bowl.ulid || bowl._id,
            meal_slot: effectiveMealSlot,
            scaling_strategy: "PROFILE_SCALED",
            target_calories: customTargetCalories ?? undefined,
          },
          token
        );
        if (!cancelled && res?.preview) {
          setScaledPreview(res.preview);
        }
      } catch {
        if (!cancelled) setScaledPreview(null);
      } finally {
        if (!cancelled) setIsScaling(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [bowl, bowlKey, token, onboardingCompleted, portionType, customTargetCalories, effectiveMealSlot]);

  const activeCalories = Math.round(
    (portionType === "customized" && scaledPreview?.total_calories) ||
      bowl?.macros?.calories ||
      320
  );
  const activeMacros = useMemo(
    () => ({
      calories: activeCalories,
      protein: Math.round(
        (portionType === "customized" && scaledPreview?.total_protein) ??
          bowl?.macros?.protein ??
          0
      ),
      carbs: Math.round(
        (portionType === "customized" && scaledPreview?.total_carbs) ??
          bowl?.macros?.carbs ??
          0
      ),
      fiber: Math.round(
        (portionType === "customized" && scaledPreview?.total_fiber) ??
          bowl?.macros?.fiber ??
          0
      ),
      fat: Math.round(
        (portionType === "customized" && scaledPreview?.total_fat) ??
          bowl?.macros?.fat ??
          0
      ),
    }),
    [portionType, scaledPreview, bowl, activeCalories]
  );

  const currentPrice = bowl
    ? roundTo9(
        Number(
          (portionType === "customized" && scaledPreview?.final_price) ||
            bowl.price ||
            249
        )
      )
    : 249;
  const currentCartItem = bowl ? items.find((i) => i.bowl_ulid === bowlKey) : null;

  const ingredientList: string[] = useMemo(() => {
    if (!bowl) return [];
    if (portionType === "customized" && Array.isArray(scaledPreview?.ingredients) && scaledPreview.ingredients.length > 0) {
      return scaledPreview.ingredients.map(
        (ing: any) => `${ing.name}${ing.new_weight ? ` (${Math.round(ing.new_weight)}g)` : ""}`
      );
    }
    if (Array.isArray(bowl.ingredients) && bowl.ingredients.length > 0) {
      return bowl.ingredients.map((ing: any) =>
        typeof ing === "string" ? ing : ing?.name || "Fresh Ingredient"
      );
    }
    if (Array.isArray(bowl.contents) && bowl.contents.length > 0) {
      return bowl.contents.map((c: any) =>
        typeof c === "string" ? c : c?.name || "Fresh Ingredient"
      );
    }
    return ["Grilled Protein", "Veg Balance", "Seed Mix", "House Dressing"];
  }, [bowl, portionType, scaledPreview]);

  const handleDropToBag = () => {
    if (!bowl || isDropping) return;
    triggerHaptic("impact");
    setIsDropping(true);

    const chosenPortion = onboardingCompleted ? portionType : "standard";
    const addedName = bowl.name;
    const bowlPayload = {
      ...bowl,
      price: currentPrice,
      macros: activeMacros,
      meal_slot: effectiveMealSlot,
      scaling_strategy: chosenPortion === "customized" ? "PROFILE_SCALED" : "STANDARD",
      target_calories:
        chosenPortion === "customized" ? (customTargetCalories ?? activeCalories) : undefined,
    };

    setTimeout(() => {
      addBowl(bowlPayload, 1, chosenPortion);
      setBagPulse(true);
      setShowCheckPopup(true);
      setJustAddedName(addedName);
      triggerHaptic("success");
    }, 240);

    setTimeout(() => {
      setBagPulse(false);
    }, 760);

    setTimeout(() => {
      setShowCheckPopup(false);
      setIsDropping(false);
    }, 1150);

    setTimeout(() => setJustAddedName(null), 1900);
  };

  const triggerPrev = () => {
    if (!onPrev || isDropping) return;
    setDirection(-1);
    setIsFlipped(false);
    triggerHaptic("selection");
    onPrev();
  };

  const triggerNext = () => {
    if (!onNext || isDropping) return;
    setDirection(1);
    setIsFlipped(false);
    triggerHaptic("selection");
    onNext();
  };

  const handleDragEnd = (_event: any, info: PanInfo) => {
    const absX = Math.abs(info.offset.x);
    const absY = Math.abs(info.offset.y);

    if (info.offset.y > 45 && absY >= absX * 0.75) {
      handleDropToBag();
      return;
    }

    if (absX > absY && absX > 45) {
      if (info.offset.x < 0) {
        triggerNext();
      } else {
        triggerPrev();
      }
    }
  };

  if (!bowl) return null;

  return (
    <div className="flex flex-col items-center w-full">
      {/* Top Controls: Back Circle + Bowl Switcher */}
      <div className="w-full max-w-[320px] sm:max-w-[350px] lg:max-w-[380px] flex items-center justify-between mb-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("selection");
            onBack();
          }}
          style={{
            borderColor: slotMeta.color,
            color: slotMeta.color,
          }}
          className="w-9 h-9 rounded-full border-2 bg-white flex items-center justify-center shadow-xs hover:scale-105 transition cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-2">
          {countLabel && <span className="text-xs font-extrabold text-gray-700">{countLabel}</span>}
          {(onPrev || onNext) && (
            <div className="flex items-center gap-1">
              {onPrev && (
                <button
                  type="button"
                  onClick={triggerPrev}
                  className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer active:scale-95 transition"
                  aria-label="Previous bowl"
                >
                  <ChevronLeft className="w-4 h-4 text-gray-700" />
                </button>
              )}
              {onNext && (
                <button
                  type="button"
                  onClick={triggerNext}
                  className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer active:scale-95 transition"
                  aria-label="Next bowl"
                >
                  <ChevronRight className="w-4 h-4 text-gray-700" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Thinner Tall Colored-Frame Card with Simultaneous Revolver Slide-In / Slide-Out */}
      <div className="w-full max-w-[320px] sm:max-w-[350px] lg:max-w-[380px] relative z-10 overflow-visible py-1">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={bowlKey}
            custom={direction}
            variants={cardVariants}
            initial="enter"
            animate={
              isDropping
                ? { y: 240, scale: 0.24, opacity: 0, rotate: 0 }
                : "center"
            }
            exit="exit"
            transition={
              isDropping
                ? { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
                : { type: "spring", stiffness: 280, damping: 26, mass: 0.9 }
            }
            drag={!isDropping}
            dragConstraints={{ top: 0, bottom: 140, left: -90, right: 90 }}
            dragElastic={0.28}
            dragSnapToOrigin
            onDragEnd={handleDragEnd}
            whileDrag={{ scale: 0.96 }}
            className="w-full cursor-grab active:cursor-grabbing touch-none"
          >
            <div
              style={{ backgroundColor: slotMeta.color }}
              className="rounded-[26px] p-1.5 shadow-[0_16px_38px_rgba(0,0,0,0.13)]"
            >
              {/* Colored Header */}
              <div
                className={`flex items-center justify-between px-3.5 py-2 text-xs font-extrabold ${slotMeta.headerText}`}
              >
                <span className="truncate">
                  {slotMeta.label}{" "}
                  <span className="opacity-85 font-normal italic text-[10.5px] ml-1">
                    {slotMeta.time}
                  </span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-black/15 text-[11px] font-black shrink-0">
                  ₹{currentPrice}
                </span>
              </div>

              {/* 3D Flip Container */}
              <div className="relative" style={{ perspective: 1200 }}>
                <motion.div
                  animate={{ rotateY: isFlipped ? 180 : 0 }}
                  transition={{ duration: 0.48, type: "spring", stiffness: 260, damping: 24 }}
                  style={{ transformStyle: "preserve-3d" }}
                  className="relative min-h-[345px] sm:min-h-[380px]"
                >
                  {/* ── FRONT FACE ──────────────────────────────────────── */}
                  <div
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(0deg)",
                    }}
                    className={`bg-white rounded-[21px] p-4 sm:p-5 flex flex-col justify-between min-h-[345px] sm:min-h-[380px] overflow-hidden relative transition-opacity duration-150 ${
                      isFlipped ? "opacity-0 pointer-events-none" : "opacity-100"
                    }`}
                  >
                    <div className="relative z-10">
                      <div className="flex items-start justify-between gap-2.5">
                        <h3 className="text-xl sm:text-[22px] font-black text-neutral-900 leading-tight">
                          {bowl.name}
                        </h3>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic("selection");
                            toggleWishlist(bowl);
                          }}
                          style={{ color: slotMeta.color }}
                          className="w-8 h-8 rounded-full border border-current/35 flex items-center justify-center shrink-0 cursor-pointer hover:scale-110 active:scale-95 transition"
                          aria-label="Toggle wishlist"
                        >
                          <Heart
                            className={`w-4 h-4 ${isLiked(bowlKey) ? "fill-current" : ""}`}
                          />
                        </button>
                      </div>

                      <p className="text-[11px] text-neutral-500 mt-1.5 leading-relaxed line-clamp-2 pr-2">
                        {bowl.description ||
                          "Antioxidant-rich blend crafted with nutrient-dense ingredients to support immunity and provide sustained energy."}
                      </p>

                      <div className="flex items-center gap-1.5 mt-2.5">
                        <span className="w-3 h-3 rounded-full bg-[#F47835]" />
                        <span className="w-3 h-3 rounded-full bg-[#55C443]" />
                        <span className="w-3 h-3 rounded-full bg-[#FAD038]" />
                      </div>

                      <p className="text-xs sm:text-sm font-bold text-neutral-800 mt-2.5">
                        {isScaling ? "Scaling..." : `${activeMacros.calories} kcal`}
                      </p>

                      <div className="grid grid-cols-4 gap-2 max-w-[205px] mt-1">
                        {[
                          { k: "protein", l: "Protein" },
                          { k: "carbs", l: "Carb" },
                          { k: "fiber", l: "Fiber" },
                          { k: "fat", l: "Fat" },
                        ].map(({ k, l }) => (
                          <div key={k}>
                            <p className="text-base sm:text-lg font-extrabold text-neutral-900 tabular-nums leading-tight">
                              {(activeMacros as any)[k] || 0}
                            </p>
                            <p className="text-[9.5px] italic text-neutral-400">{l}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Bottom Row: Customize Pill (left) + Enlarged Cropped Bowl Portion (bottom-right) */}
                    <div className="flex items-end justify-between mt-5 relative">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("selection");
                          setIsFlipped(true);
                        }}
                        style={{ backgroundColor: slotMeta.color }}
                        className={`relative z-20 px-4 py-2 rounded-full text-xs font-extrabold shadow-md hover:opacity-95 transition cursor-pointer ${slotMeta.headerText}`}
                      >
                        Customize
                      </button>
                    </div>

                    <div className="pointer-events-none absolute -right-10 -bottom-14 sm:-right-12 sm:-bottom-16 w-48 h-48 sm:w-56 sm:h-56 rounded-full overflow-hidden shadow-xl bg-white">
                      <Image
                        src={bowl.image_url || DEFAULT_BOWL_IMAGE}
                        alt={bowl.name}
                        fill
                        sizes="(max-width: 640px) 160px, 220px"
                        className="object-cover scale-110"
                      />
                    </div>
                  </div>

                  {/* ── BACK FACE ──────────────────────────────────────── */}
                  <div
                    style={{
                      backfaceVisibility: "hidden",
                      WebkitBackfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                    className={`absolute inset-0 bg-white rounded-[21px] p-4 sm:p-5 flex flex-col justify-between min-h-[345px] sm:min-h-[380px] overflow-y-auto transition-opacity duration-150 ${
                      !isFlipped ? "opacity-0 pointer-events-none" : "opacity-100"
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-lg font-black text-neutral-900 leading-tight">
                          {bowl.name}
                        </h3>
                        <span className="text-xs font-extrabold text-[#6C0EAD] bg-purple-50 px-2 py-0.5 rounded-full shrink-0">
                          ₹{currentPrice}
                        </span>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                          Ingredients
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {ingredientList.map((ing, idx) => (
                            <span
                              key={idx}
                              style={{
                                backgroundColor: idx % 2 === 0 ? slotMeta.color : "#55C443",
                              }}
                              className="px-2 py-0.5 rounded-lg text-[10px] font-bold text-white"
                            >
                              {ing}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">
                          Choose your Portion
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPortionType("standard")}
                            className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                              portionType === "standard" || !onboardingCompleted
                                ? "border-[#6C0EAD] bg-purple-50/70"
                                : "border-gray-200 bg-white"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-extrabold text-neutral-900">
                                Standard
                              </span>
                              {(portionType === "standard" || !onboardingCompleted) && (
                                <Check className="w-3 h-3 text-[#6C0EAD]" />
                              )}
                            </div>
                            <p className="text-[9px] text-neutral-500 mt-0.5">Regular serving</p>
                          </button>

                          {onboardingCompleted ? (
                            <button
                              type="button"
                              onClick={() => setPortionType("customized")}
                              className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                                portionType === "customized"
                                  ? "border-[#6C0EAD] bg-purple-50/70"
                                  : "border-gray-200 bg-white"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold text-[#6C0EAD]">
                                  Customized
                                </span>
                                {portionType === "customized" && (
                                  <Check className="w-3 h-3 text-[#6C0EAD]" />
                                )}
                              </div>
                              <p className="text-[9px] text-neutral-500 mt-0.5">Profile calibrated</p>
                            </button>
                          ) : (
                            <Link
                              href="/profile-setup"
                              className="p-2 rounded-xl border border-dashed border-gray-300 bg-gray-50 text-left hover:border-[#6C0EAD] transition"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-extrabold text-gray-500">
                                  Customized
                                </span>
                                <Lock className="w-3 h-3 text-gray-400" />
                              </div>
                              <p className="text-[9px] text-[#6C0EAD] font-semibold mt-0.5">
                                Onboard to unlock
                              </p>
                            </Link>
                          )}
                        </div>
                      </div>

                      {onboardingCompleted && portionType === "customized" && (
                        <div className="rounded-xl border border-purple-100 bg-purple-50/60 p-2.5 flex items-center justify-between gap-2">
                          <div>
                            <p className="text-[10px] font-extrabold text-[#6C0EAD] uppercase">
                              Target Calories
                            </p>
                            <p className="text-[10px] text-neutral-500">
                              {isScaling ? "Recalculating portions..." : "Adjust kcal to scale ingredients"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 bg-white rounded-lg border border-purple-200 p-1">
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("selection");
                                const base = customTargetCalories ?? activeCalories;
                                setCustomTargetCalories(Math.max(150, base - 50));
                              }}
                              className="w-6 h-6 rounded-md bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] flex items-center justify-center cursor-pointer"
                              aria-label="Decrease calories"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-black text-neutral-900 min-w-[54px] text-center tabular-nums">
                              {customTargetCalories ?? activeCalories}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic("selection");
                                const base = customTargetCalories ?? activeCalories;
                                setCustomTargetCalories(Math.min(2000, base + 50));
                              }}
                              className="w-6 h-6 rounded-md bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] flex items-center justify-center cursor-pointer"
                              aria-label="Increase calories"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="rounded-xl border border-gray-200 overflow-hidden">
                        <div
                          style={{ backgroundColor: slotMeta.color }}
                          className={`px-3 py-1 text-[10px] font-extrabold ${slotMeta.headerText}`}
                        >
                          View Micros & Details
                        </div>
                        <p className="p-2 text-[10.5px] text-neutral-600 leading-relaxed">
                          {bowl.description ||
                            "Nutrient-dense blend crafted for sustained energy, balanced macros, and clean digestion."}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setIsFlipped(false)}
                        style={{ backgroundColor: slotMeta.color }}
                        className={`px-3.5 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer ${slotMeta.headerText}`}
                      >
                        <RotateCcw className="w-3 h-3" />
                        Flip Back
                      </button>
                      <button
                        type="button"
                        onClick={handleDropToBag}
                        className="px-3.5 py-2 rounded-full bg-[#41A64E] hover:bg-[#389443] text-white text-xs font-extrabold shadow-sm cursor-pointer"
                      >
                        + Add to Bag
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Looping Dot Indicators when multiple bowls */}
      {totalBowls > 1 && (
        <div className="flex items-center justify-center gap-1.5 mt-2">
          {Array.from({ length: Math.min(totalBowls, 8) }).map((_, idx) => {
            const isActive = activeIndex % Math.min(totalBowls, 8) === idx;
            return (
              <span
                key={idx}
                style={{
                  backgroundColor: isActive ? slotMeta.color : "#D1D5DB",
                }}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  isActive ? "w-5" : "w-1.5"
                }`}
              />
            );
          })}
        </div>
      )}

      {/* Swipe Down Prompt */}
      <button
        type="button"
        onClick={handleDropToBag}
        className="mt-1.5 flex flex-col items-center gap-0.5 text-center cursor-pointer group"
      >
        <span className="text-[11px] font-medium italic text-neutral-500 group-hover:text-[#41A64E] transition">
          {justAddedName
            ? `Added ${justAddedName} to your bag!`
            : "Swipe Down to add to your bag! :D"}
        </span>
        <motion.div
          animate={{ y: [0, 3, 0] }}
          transition={{ repeat: Infinity, duration: 1.4, ease: "easeInOut" }}
        >
          <ChevronsDown className="w-4 h-4" style={{ color: slotMeta.color }} />
        </motion.div>
      </button>

      {/* Authentic 3D Kraft Paper Probae Shopping Bag + Veggie Splash + Checkmark */}
      <motion.div
        animate={
          bagPulse
            ? {
                scaleX: [1, 1.08, 0.96, 1.02, 1],
                scaleY: [1, 0.88, 1.05, 0.98, 1],
                y: [0, 7, -3, 0],
              }
            : { scaleX: 1, scaleY: 1, y: 0 }
        }
        transition={{ duration: 0.52, ease: "easeOut" }}
        className="w-full max-w-[320px] sm:max-w-[350px] lg:max-w-[380px] mt-1 relative z-20"
      >
        {/* Veggies & Bowl Contents Popping Out of the Bag Opening */}
        <AnimatePresence>
          {bagPulse && (
            <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2 z-30">
              {BAG_SPLASH_ITEMS.map((item, idx) => (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 12, scale: 0.3, opacity: 0, rotate: 0 }}
                  animate={{
                    x: [0, item.x * 0.75, item.x],
                    y: [12, item.y, item.y + 34],
                    scale: [0.3, 1.25, 0.85],
                    opacity: [0, 1, 0],
                    rotate: [0, item.rotate, item.rotate * 1.4],
                  }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: 0.72,
                    delay: item.delay,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute text-2xl sm:text-[26px] drop-shadow-md select-none"
                  style={{ left: "-14px", top: "-14px" }}
                >
                  {item.emoji}
                </motion.span>
              ))}
            </div>
          )}
        </AnimatePresence>

        {/* Checkmark Pop-Up when Bowl Lands Inside Bag */}
        <AnimatePresence>
          {showCheckPopup && (
            <motion.div
              initial={{ opacity: 0, scale: 0.4, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: -18 }}
              exit={{ opacity: 0, scale: 0.7, y: -28 }}
              transition={{ type: "spring", stiffness: 420, damping: 22, delay: 0.12 }}
              className="absolute -top-6 left-1/2 -translate-x-1/2 z-40 bg-white border-2 border-[#41A64E] text-[#41A64E] px-3.5 py-1.5 rounded-full shadow-xl inline-flex items-center gap-1.5 pointer-events-none"
            >
              <span className="w-5 h-5 rounded-full bg-[#41A64E] text-white flex items-center justify-center">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
              </span>
              <span className="text-xs font-black whitespace-nowrap">Added to Bag!</span>
            </motion.div>
          )}
        </AnimatePresence>
        {/* Inner Kraft Brown Top Rim + Angled Gusset Folds */}
        <div
          style={{ background: "linear-gradient(180deg, #B7814E 0%, #8F5D32 100%)" }}
          className="mx-1.5 h-3.5 rounded-t-xs relative overflow-hidden"
        >
          <div className="absolute inset-y-0 left-0 w-3 bg-[#9E6A3B] skew-y-[25deg] origin-top-left" />
          <div className="absolute inset-y-0 right-0 w-3 bg-[#9E6A3B] -skew-y-[25deg] origin-top-right" />
        </div>

        {/* Green Kraft Bag Front Body */}
        <div
          style={{ background: "linear-gradient(160deg, #49B857 0%, #3AA347 55%, #2E8A3A 100%)" }}
          className="rounded-b-[18px] pt-2 pb-3.5 px-3.5 shadow-[0_14px_32px_rgba(49,142,61,0.28)] relative overflow-hidden"
        >
          {/* Subtle Paper Fold Crease Lines */}
          <div className="pointer-events-none absolute inset-y-0 left-[22%] w-px bg-black/5" />
          <div className="pointer-events-none absolute inset-y-0 right-[22%] w-px bg-white/10" />

          {/* Top Row: Bag Status + 3D Rope Handle with Eyelets + Probae Wordmark */}
          <div className="flex items-start justify-between mb-2 px-1 relative">
            <span className="text-[10px] font-bold text-white/85 pt-0.5">
              {currentCartItem ? `${currentCartItem.quantity}× in bag` : ""}
            </span>

            {/* SVG 3D Rope Handle & Eyelets */}
            <svg
              viewBox="0 0 110 44"
              className="w-20 h-8 -mt-1 pointer-events-none drop-shadow-sm"
              fill="none"
            >
              <circle cx="16" cy="11" r="3.2" fill="#235F2B" />
              <circle cx="94" cy="11" r="3.2" fill="#235F2B" />
              <path
                d="M16 11 C 22 40, 88 40, 94 11"
                stroke="#C68E59"
                strokeWidth="5.5"
                strokeLinecap="round"
              />
              <path
                d="M16 11 C 22 39, 88 39, 94 11"
                stroke="#E4B382"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>

            <img
              src="/images/logos/probae-logo-white.svg"
              alt="probae"
              className="h-4 w-auto object-contain pt-0.5"
            />
          </div>

          <div className="bg-white rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-sm relative z-10">
            <div>
              <span className="text-lg font-black text-neutral-900">₹{totalAmount}</span>
              <span className="text-[10px] italic text-neutral-400 ml-1">Total Price</span>
            </div>

            <Link
              href="/app/cart"
              className="relative px-3.5 py-2 rounded-xl bg-[#41A64E] hover:bg-[#368E41] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Go to Cart!</span>
              {totalCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-black flex items-center justify-center shadow">
                  {totalCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
