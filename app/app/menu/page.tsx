"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, Search } from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { MEAL_SLOTS, MealSlotConfig, SlotWatermarkIcon } from "@/components/app/MealSlotAssets";
import { DEFAULT_BOWL_IMAGE } from "@/components/app/RevolverBowlCarousel";
import { BowlShowcaseContent } from "@/components/app/BowlShowcaseContent";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { roundTo9 } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

export default function AppMenuPage() {
  const { onboardingCompleted } = useCustomerSession();

  const cachedMenu = useMemo(() => customerEndpoints.getCachedMenu(1, 200), []);
  const [bowls, setBowls] = useState<any[]>(() =>
    (cachedMenu?.bowls || []).filter((b: any) => b?.status !== false)
  );
  const [dbCategories, setDbCategories] = useState<
    { ulid: string; name: string; code?: string; description?: string }[]
  >([]);
  const [loading, setLoading] = useState<boolean>(() => !(cachedMenu?.bowls?.length > 0));
  const [search, setSearch] = useState("");
  const [activeSlotId, setActiveSlotId] = useState<string>("L");
  const [modalState, setModalState] = useState<{
    categoryName: string;
    index: number;
  } | null>(null);

  useEffect(() => {
    customerEndpoints
      .getBowlCategories()
      .then((res: any) => {
        if (Array.isArray(res?.categories)) {
          setDbCategories(res.categories);
        }
      })
      .catch(() => {});

    customerEndpoints
      .getMenu(1, 200, "", true)
      .then((res: any) => {
        if (res?.bowls) {
          setBowls(res.bowls.filter((b: any) => b?.status !== false));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const activeSlotIndex = Math.max(
    0,
    MEAL_SLOTS.findIndex((s) => s.id === activeSlotId)
  );
  const activeSlotMeta: MealSlotConfig = MEAL_SLOTS[activeSlotIndex] || MEAL_SLOTS[1];

  // Filter active bowls by selected Meal Slot & search
  const slotBowls = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bowls.filter((b) => {
      if (activeSlotId !== "DR") {
        const types: string[] = b.mealTypes || [];
        if (types.length > 0 && !types.includes(activeSlotId)) return false;
      }
      if (q && !b.name?.toLowerCase().includes(q) && !b.category_name?.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [bowls, activeSlotId, search]);

  // Build ALL Bowl Categories from DB + bowls
  const allCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = new Map<
      string,
      { name: string; description?: string | null; slotBowls: any[]; allCatBowls: any[] }
    >();

    dbCategories.forEach((c) => {
      map.set(c.name, { name: c.name, description: c.description, slotBowls: [], allCatBowls: [] });
    });

    bowls.forEach((b) => {
      const catName = (b.category_name || "Signature Bowls").trim();
      if (!map.has(catName)) {
        map.set(catName, { name: catName, description: null, slotBowls: [], allCatBowls: [] });
      }
      map.get(catName)!.allCatBowls.push(b);
    });

    slotBowls.forEach((b) => {
      const catName = (b.category_name || "Signature Bowls").trim();
      if (map.has(catName)) {
        map.get(catName)!.slotBowls.push(b);
      }
    });

    return Array.from(map.values()).filter((c) => {
      if (q) {
        return c.name.toLowerCase().includes(q) || c.slotBowls.length > 0;
      }
      return true;
    });
  }, [dbCategories, bowls, slotBowls, search]);

  const stackRef = useRef<HTMLDivElement>(null);
  const lastStackIdxRef = useRef(0);

  const handleStackScroll = useCallback(() => {
    const el = stackRef.current;
    if (!el) return;
    const idx = Math.round(el.scrollTop / 215);
    if (idx !== lastStackIdxRef.current) {
      lastStackIdxRef.current = idx;
      triggerHaptic("digit");
    }
  }, []);

  const modalBowls = useMemo(() => {
    if (!modalState) return [];
    const cat = allCategories.find((c) => c.name === modalState.categoryName);
    if (!cat) return [];
    return cat.slotBowls.length > 0 ? cat.slotBowls : cat.allCatBowls;
  }, [modalState, allCategories]);

  return (
    <CustomerAppShell
      hideBottomNav={modalState !== null}
      headerContent={
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Explore Bowls</h1>
          <p className="text-white/80 text-xs sm:text-sm">
            Choose a meal slot, then tap any bowl category to view &amp; order
          </p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Search Bar Card */}
        <div className="bg-white rounded-[24px] p-3.5 sm:p-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-gray-100/80">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setModalState(null);
              }}
              placeholder="Search bowl categories or bowl names..."
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C0EAD]/25 focus:border-[#6C0EAD]"
            />
          </div>
        </div>

        {/* 1. Meal Slots Row (Top Section) */}
        <div>
          <h2 className="text-base font-black text-neutral-900 mb-3 tracking-tight">Meal Slots</h2>
          <div
            className="flex lg:grid lg:grid-cols-5 gap-3 lg:gap-4 overflow-x-auto overflow-y-hidden lg:overflow-visible py-1 pb-3 lg:pb-1 hide-scrollbar"
            style={{ touchAction: "pan-x pan-y" }}
          >
            {MEAL_SLOTS.map((slot) => {
              const active = slot.id === activeSlotId;
              return (
                <motion.button
                  key={slot.id}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  onClick={() => {
                    triggerHaptic("selection");
                    setActiveSlotId(slot.id);
                    setModalState(null);
                  }}
                  className={`relative w-[108px] h-[118px] lg:w-full lg:h-[128px] shrink-0 rounded-[18px] overflow-hidden transition-shadow duration-200 text-left bg-white cursor-pointer flex flex-col ${
                    active
                      ? `${slot.border} shadow-[0_12px_28px_rgba(0,0,0,0.12)]`
                      : "shadow-[0_4px_16px_rgba(0,0,0,0.06)] opacity-90 hover:opacity-100"
                  }`}
                >
                  <div
                    style={{ backgroundColor: slot.color }}
                    className={`px-3 py-1.5 text-[10px] font-medium italic tracking-tight ${slot.headerText}`}
                  >
                    {slot.unitLabel}
                  </div>
                  <div className="px-3 pt-2 relative z-10">
                    <p className="text-[14px] lg:text-[15px] font-bold text-neutral-900 leading-tight truncate">
                      {slot.label}
                    </p>
                    <p className="text-[9.5px] lg:text-[10px] italic text-neutral-500 truncate mt-0.5">
                      {slot.time}
                    </p>
                  </div>
                  <div className="absolute -bottom-2.5 -right-2 pointer-events-none">
                    <SlotWatermarkIcon id={slot.id} color={slot.color} />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 2. ALL Bowl Categories Below Selected Meal Slot */}
        <div className="relative pt-3.5 w-full">
          {/* Desktop Sliding Pointer Caret */}
          <motion.div
            className="hidden lg:block absolute top-0 -translate-x-1/2 pointer-events-none z-10"
            animate={{ left: `${activeSlotIndex * 20 + 10}%` }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <svg viewBox="0 0 30 14" className="w-7 h-3.5 block">
              <path
                d="M15 0C15 7.5 6.5 14 0 14H30C23.5 14 15 7.5 15 0Z"
                fill={activeSlotMeta.color}
              />
            </svg>
          </motion.div>

          {/* Mobile Centered Caret */}
          <div className="flex lg:hidden justify-center -mb-px pointer-events-none">
            <svg viewBox="0 0 30 14" className="w-7 h-3.5 block">
              <path
                d="M15 0C15 7.5 6.5 14 0 14H30C23.5 14 15 7.5 15 0Z"
                fill={activeSlotMeta.color}
              />
            </svg>
          </div>

          <motion.div
            animate={{ backgroundColor: activeSlotMeta.color }}
            transition={{ duration: 0.25 }}
            className="rounded-[24px] p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.1)]"
          >
            <div
              className={`flex items-center justify-between px-4 py-2 text-xs font-extrabold ${activeSlotMeta.headerText}`}
            >
              <span>
                Bowl Categories{" "}
                <span className="opacity-80 font-normal italic text-[11px] ml-1">
                  for {activeSlotMeta.label}
                </span>
              </span>
              <span className="font-semibold">
                {loading ? "Loading..." : `${allCategories.length} categories`}
              </span>
            </div>

            {/* Vertical Stack-Scrolling Bowl Categories */}
            <div className="bg-white rounded-[18px] p-3 sm:p-4 overflow-hidden">
              {allCategories.length > 0 ? (
                <div
                  ref={stackRef}
                  onScroll={handleStackScroll}
                  style={{ WebkitOverflowScrolling: "touch" }}
                  className="h-[250px] sm:h-[280px] overflow-y-auto overflow-x-hidden snap-y snap-mandatory hide-scrollbar space-y-4 pr-0.5 pb-6"
                >
                  {allCategories.map((cat, idx) => {
                    const catList = cat.slotBowls.length > 0 ? cat.slotBowls : cat.allCatBowls;
                    const count = catList.length;
                    const disabled = count === 0;
                    const sampleBowl = catList[0];
                    const minPrice = count > 0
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
                          setModalState({ categoryName: cat.name, index: 0 });
                        }}
                        style={{ zIndex: idx + 1 }}
                        className={`sticky top-0 w-full h-[225px] sm:h-[245px] snap-start rounded-[22px] border border-gray-200/80 bg-gradient-to-br from-white via-white to-gray-50/80 shadow-[0_12px_30px_rgba(0,0,0,0.08)] p-4 sm:p-5 text-left transition overflow-hidden relative flex flex-col justify-between ${
                          disabled ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                        }`}
                      >
                        {/* Top Row: Category Title + Heart & Price Pill */}
                        <div className="flex items-start justify-between gap-2 sm:gap-3 relative z-10">
                          <div className="min-w-0 flex-1 pr-1 sm:pr-2">
                            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                              <h3 className="text-lg sm:text-2xl font-black text-neutral-900 leading-tight line-clamp-1">
                                {cat.name}
                              </h3>
                              <span
                                style={{ backgroundColor: `${activeSlotMeta.color}20`, color: activeSlotMeta.color }}
                                className="px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0"
                              >
                                {count} {count === 1 ? "bowl" : "bowls"}
                              </span>
                            </div>
                            <p className="text-[11px] text-neutral-500 mt-1 line-clamp-1">
                              {cat.description || `Fresh ${cat.name.toLowerCase()} bowls crafted for ${activeSlotMeta.label.toLowerCase()}`}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1.5 sm:mt-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-[#F47835]" />
                              <span className="w-2.5 h-2.5 rounded-full bg-[#55C443]" />
                              <span className="w-2.5 h-2.5 rounded-full bg-[#FAD038]" />
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            <span
                              style={{ backgroundColor: activeSlotMeta.color }}
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center shadow-xs ${activeSlotMeta.headerText}`}
                            >
                              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                            </span>
                            <span
                              style={{ backgroundColor: activeSlotMeta.color }}
                              className={`px-2.5 py-1 sm:px-3 rounded-full text-[11px] sm:text-xs font-black shadow-xs ${activeSlotMeta.headerText}`}
                            >
                              From ₹{minPrice}
                            </span>
                          </div>
                        </div>

                        {/* Middle Sample Bowl Chips + Bottom Action */}
                        <div className="relative z-10 pr-24 sm:pr-44 space-y-1.5 sm:space-y-2">
                          {catList.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {catList.slice(0, 2).map((b: any, bIdx: number) => (
                                <span
                                  key={b.ulid || bIdx}
                                  className={`px-2 sm:px-2.5 py-1 rounded-lg bg-gray-100/90 text-[10px] font-bold text-neutral-700 truncate max-w-[125px] sm:max-w-[150px] ${
                                    bIdx === 1 ? "hidden sm:inline-block" : ""
                                  }`}
                                >
                                  {b.name}
                                </span>
                              ))}
                              {catList.length > 1 && (
                                <span className="sm:hidden px-2 py-1 rounded-lg bg-purple-50 text-[10px] font-extrabold text-[#6C0EAD]">
                                  +{catList.length - 1} more
                                </span>
                              )}
                              {catList.length > 2 && (
                                <span className="hidden sm:inline-block px-2 py-1 rounded-lg bg-purple-50 text-[10px] font-extrabold text-[#6C0EAD]">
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
                        <div className="pointer-events-none z-0 absolute -right-5 -bottom-7 sm:-right-10 sm:-bottom-14 w-32 h-32 sm:w-52 sm:h-52 rounded-full overflow-hidden shadow-lg bg-white border-4 border-white">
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
              ) : (
                <div className="py-8 text-center text-xs text-gray-400">
                  No bowl categories found.
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bowl Showcase Modal when a Bowl Category is clicked */}
      <AnimatePresence>
        {modalState && modalBowls[modalState.index] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalState(null)}
            style={{ WebkitOverflowScrolling: "touch" }}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md my-auto bg-white rounded-[28px] sm:rounded-[32px] px-4 pt-4 pb-5 sm:p-6 shadow-2xl flex flex-col justify-center"
            >
              <BowlShowcaseContent
                bowl={modalBowls[modalState.index]}
                slotMeta={{
                  ...activeSlotMeta,
                  label: modalState.categoryName,
                }}
                mealSlotName={activeSlotMeta.label}
                onboardingCompleted={onboardingCompleted}
                onBack={() => setModalState(null)}
                countLabel={`${modalState.categoryName} • ${modalState.index + 1} / ${modalBowls.length}`}
                totalBowls={modalBowls.length}
                activeIndex={modalState.index}
                onPrev={
                  modalBowls.length > 1
                    ? () =>
                        setModalState((prev) =>
                          prev
                            ? {
                                ...prev,
                                index: (prev.index - 1 + modalBowls.length) % modalBowls.length,
                              }
                            : null
                        )
                    : undefined
                }
                onNext={
                  modalBowls.length > 1
                    ? () =>
                        setModalState((prev) =>
                          prev ? { ...prev, index: (prev.index + 1) % modalBowls.length } : null
                        )
                    : undefined
                }
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </CustomerAppShell>
  );
}
