"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  Lock,
  Plus,
  Minus,
  Heart,
  Salad,
  SlidersHorizontal,
  ShoppingBag,
  ArrowRight,
  Calendar,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { MEAL_SLOTS, SlotWatermarkIcon } from "@/components/app/MealSlotAssets";
import { RevolverBowlCarousel } from "@/components/app/RevolverBowlCarousel";
import { BowlShowcaseContent } from "@/components/app/BowlShowcaseContent";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCart, roundTo9 } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

export default function CustomerDashboardPage() {
  const { profile, onboardingCompleted, phone } = useCustomerSession();
  const { items, totalCount, totalAmount, addBowl, updateQty } = useCart();

  const cachedMenu = useMemo(() => customerEndpoints.getCachedMenu(1, 50), []);
  const [bowls, setBowls] = useState<any[]>(() => cachedMenu?.bowls || []);
  const [activeSlot, setActiveSlot] = useState<string>("L");
  const [modalBowlIndex, setModalBowlIndex] = useState<number | null>(null);
  const [loadingMenu, setLoadingMenu] = useState<boolean>(() => !(cachedMenu?.bowls?.length > 0));

  useEffect(() => {
    customerEndpoints
      .getMenu(1, 50)
      .then((res: any) => {
        if (res?.bowls) setBowls(res.bowls);
      })
      .catch(() => {})
      .finally(() => setLoadingMenu(false));
  }, []);

  const firstName = useMemo(() => {
    const raw = profile?.name || "";
    if (!raw || raw.startsWith("Customer ")) {
      return phone ? `Member ${phone.slice(-4)}` : "there";
    }
    return raw.split(" ")[0];
  }, [profile, phone]);

  const cp = profile?.calorie_profile || {};
  const targetKcal = Number(cp.total || cp.probaeTarget || 2000);
  const proteinTarget = Number(cp.protein || 87);
  const carbsTarget = Number(cp.carbs || 10);
  const fiberTarget = Number(cp.fiber || 30);
  const fatTarget = Number(cp.fat || 25);

  const activeSlotIndex = Math.max(
    0,
    MEAL_SLOTS.findIndex((s) => s.id === activeSlot)
  );
  const slotMeta = MEAL_SLOTS[activeSlotIndex] || MEAL_SLOTS[1];

  const slotBowls = useMemo(() => {
    if (activeSlot === "DR") return bowls.slice(0, 3);
    const matched = bowls.filter((b) => (b.mealTypes || []).includes(activeSlot));
    return matched.length > 0 ? matched : bowls;
  }, [bowls, activeSlot]);

  return (
    <CustomerAppShell
      hideBottomNav={modalBowlIndex !== null}
      headerContent={
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Welcome {firstName}!
          </h1>
          <p className="text-white/80 text-xs sm:text-sm font-medium">What to eat?</p>
        </div>
      }
    >
      <div className="space-y-6">
        {/* Top Overlapping Row: Macro / Onboarding Card + Laptop Quick Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7">
            {/* 1. Floating Macro / Onboarding Card */}
          {(() => {
            const macroSummary = (
              <div className="flex items-center justify-between gap-3 w-full">
                <div className="grid grid-cols-4 gap-3 sm:gap-4 flex-1 text-center">
                  {[
                    { label: "Protein", val: proteinTarget },
                    { label: "Carb", val: carbsTarget },
                    { label: "Fiber", val: fiberTarget },
                    { label: "Fat", val: fatTarget },
                  ].map((m) => (
                    <div key={m.label}>
                      <p className="text-xl sm:text-[22px] font-extrabold text-neutral-900 tabular-nums leading-tight">
                        {m.val}
                      </p>
                      <p className="text-[10px] italic text-neutral-500 mt-0.5">{m.label}</p>
                    </div>
                  ))}
                </div>

                {/* Multi-color Calorie Ring */}
                <div className="relative w-[84px] h-[84px] shrink-0 flex items-center justify-center">
                  <svg className="w-[84px] h-[84px]" viewBox="0 0 84 84">
                    <circle cx="42" cy="42" r="34" fill="none" stroke="#EFEFEF" strokeWidth="8.5" />
                    {/* Yellow top-left */}
                    <circle
                      cx="42"
                      cy="42"
                      r="34"
                      fill="none"
                      stroke="#FAD038"
                      strokeWidth="8.5"
                      strokeDasharray="34 214"
                      strokeDashoffset="-122"
                      strokeLinecap="round"
                    />
                    {/* Orange top-right */}
                    <circle
                      cx="42"
                      cy="42"
                      r="34"
                      fill="none"
                      stroke="#F47835"
                      strokeWidth="8.5"
                      strokeDasharray="52 214"
                      strokeDashoffset="-158"
                      strokeLinecap="round"
                    />
                    {/* Purple bottom */}
                    <circle
                      cx="42"
                      cy="42"
                      r="34"
                      fill="none"
                      stroke="#6C0EAD"
                      strokeWidth="8.5"
                      strokeDasharray="76 214"
                      strokeDashoffset="-10"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
                    <span className="text-[12px] font-black text-neutral-900">
                      {Math.round(targetKcal * 0.62)}
                      <span className="text-[8.5px] font-medium italic text-neutral-600 ml-0.5">
                        kcal/
                      </span>
                    </span>
                    <span className="text-[9px] italic text-neutral-400 mt-0.5">
                      {targetKcal} kcal
                    </span>
                  </div>
                </div>
              </div>
            );

            if (onboardingCompleted) {
              return (
                <div className="bg-white rounded-[24px] px-5 py-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-gray-100/80">
                  {macroSummary}
                </div>
              );
            }

            return (
              <Link
                href="/profile-setup"
                className="block h-full rounded-[24px] p-1.5 bg-white shadow-[0_10px_30px_rgba(0,0,0,0.08)] hover:scale-[1.01] transition-transform"
              >
                <div className="relative h-full rounded-[18px] overflow-hidden px-4 py-4 min-h-[108px] flex items-end">
                  {/* Blurred Macro Card Preview Underneath */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 px-4 py-3 flex items-center bg-white blur-[4.5px] opacity-85 scale-[1.03] pointer-events-none select-none"
                  >
                    {macroSummary}
                  </div>

                  {/* Frosted Purple Glass Overlay */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-br from-[#6C0EAD]/75 via-[#7E3AF2]/65 to-[#4C1D95]/80 backdrop-blur-[6px]"
                  />

                  {/* Foreground Prompt + Lock Circle */}
                  <div className="relative z-10 w-full flex items-center justify-between gap-3">
                    <p className="text-white text-[15px] sm:text-base font-bold leading-snug drop-shadow-xs">
                      Start your
                      <br />
                      Onboarding Process
                    </p>
                    <div className="w-11 h-11 rounded-full border-2 border-white/85 bg-white/10 flex items-center justify-center shrink-0">
                      <Lock className="w-5 h-5 text-white" strokeWidth={2.2} />
                    </div>
                  </div>
                </div>
              </Link>
            );
          })()}
          </div>

          {/* Laptop Quick Bag & Navigation Card (balances top overlap) */}
          <div className="hidden lg:flex lg:col-span-5 bg-white rounded-[24px] px-5 py-4 shadow-[0_10px_30px_rgba(0,0,0,0.08)] border border-gray-100/80 items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C0EAD]/70">
                Today&apos;s Bag
              </p>
              <p className="text-lg font-black text-neutral-900 mt-0.5">
                {totalCount > 0 ? `${totalCount} item${totalCount > 1 ? "s" : ""} • ₹${totalAmount}` : "Your bag is empty"}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <Link
                  href="/app/menu"
                  className="text-xs font-bold text-[#6C0EAD] hover:underline inline-flex items-center gap-1"
                >
                  Browse Menu <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <span className="text-gray-300">•</span>
                <Link
                  href="/app/orders"
                  className="text-xs font-bold text-gray-500 hover:text-gray-800 inline-flex items-center gap-1"
                >
                  <Calendar className="w-3.5 h-3.5" /> Orders
                </Link>
              </div>
            </div>

            <Link
              href={totalCount > 0 ? "/app/cart" : "/app/menu"}
              className="shrink-0 px-4 py-3 rounded-2xl bg-[#6C0EAD] hover:bg-[#5B0B94] text-white text-xs font-extrabold shadow-md inline-flex items-center gap-2 transition"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{totalCount > 0 ? "Checkout" : "Order Bowl"}</span>
            </Link>
          </div>
        </div>

        {/* 2. Meal Slots Strip (Horizontal on Mobile, 5-Column Full Row on Laptop) */}
        <div>
          <h2 className="text-base font-black text-neutral-900 mb-3 tracking-tight">Meal Slots</h2>
          <div
            className="flex lg:grid lg:grid-cols-5 gap-3 lg:gap-4 overflow-x-auto overflow-y-hidden lg:overflow-visible py-1 pb-3 lg:pb-1 hide-scrollbar"
            style={{ touchAction: "pan-x pan-y" }}
          >
            {MEAL_SLOTS.map((slot) => {
              const active = slot.id === activeSlot;
              return (
                <motion.button
                  key={slot.id}
                  type="button"
                  whileHover={{ y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  onClick={() => {
                    triggerHaptic("selection");
                    setActiveSlot(slot.id);
                    setModalBowlIndex(null);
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

        {/* 3. Featured Meal Slot Bowl Card (Full Width with Sliding Caret) */}
        <div className="relative pt-3.5">
          {/* Desktop Sliding Pointer Caret aligned under the active of 5 columns */}
          <motion.div
            className="hidden lg:block absolute top-0 -translate-x-1/2 pointer-events-none z-10"
            animate={{ left: `${activeSlotIndex * 20 + 10}%` }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <svg viewBox="0 0 30 14" className="w-7 h-3.5 block">
              <path
                d="M15 0C15 7.5 6.5 14 0 14H30C23.5 14 15 7.5 15 0Z"
                fill={slotMeta.color}
              />
            </svg>
          </motion.div>

          {/* Mobile Centered Caret */}
          <div className="flex lg:hidden justify-center -mb-px pointer-events-none">
            <svg viewBox="0 0 30 14" className="w-7 h-3.5 block">
              <path
                d="M15 0C15 7.5 6.5 14 0 14H30C23.5 14 15 7.5 15 0Z"
                fill={slotMeta.color}
              />
            </svg>
          </div>

          <motion.div
            animate={{ backgroundColor: slotMeta.color }}
            transition={{ duration: 0.25 }}
            className="rounded-[24px] p-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.1)]"
          >
            {/* Colored Card Header */}
            <div
              className={`flex items-center justify-between px-4 py-2 text-xs font-extrabold ${slotMeta.headerText}`}
            >
              <span>
                {slotMeta.label}{" "}
                <span className="opacity-80 font-normal italic text-[11px] ml-1">
                  {slotMeta.time}
                </span>
              </span>
              <span className="font-semibold">
                {slotBowls.length} {slotBowls.length === 1 ? "bowl" : "bowls"} • {slotMeta.unitLabel}
              </span>
            </div>

            {/* Revolver Bowl Carousel inside the Colored Slot Frame */}
            <div className="bg-white rounded-[18px] overflow-hidden">
              {loadingMenu ? (
                <div className="py-10 text-center text-xs font-bold text-gray-400">
                  Loading bowls...
                </div>
              ) : slotBowls.length > 0 ? (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlot}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18 }}
                  >
                    <RevolverBowlCarousel
                      bowls={slotBowls}
                      slotMeta={slotMeta}
                      cartItems={items}
                      onSelectBowl={(idx) => setModalBowlIndex(idx)}
                      onQuickAdd={(bowl) =>
                        addBowl(bowl, 1, onboardingCompleted ? "customized" : "standard")
                      }
                    />
                  </motion.div>
                </AnimatePresence>
              ) : (
                <div className="py-8 text-center text-xs text-gray-400">No bowls available.</div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* Bowl Details + Flip + Revolver Modal when any bowl card is pressed */}
      <AnimatePresence>
        {modalBowlIndex !== null && slotBowls[modalBowlIndex] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalBowlIndex(null)}
            style={{ WebkitOverflowScrolling: "touch" }}
            className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-xs overflow-y-auto overscroll-contain flex items-start sm:items-center justify-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 16 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md min-h-full sm:min-h-0 bg-white sm:rounded-[32px] px-4 pt-3 pb-5 sm:p-6 shadow-2xl flex flex-col justify-start sm:justify-center"
            >
              <BowlShowcaseContent
                bowl={slotBowls[modalBowlIndex]}
                slotMeta={slotMeta}
                onboardingCompleted={onboardingCompleted}
                onBack={() => setModalBowlIndex(null)}
                countLabel={`${slotMeta.label} • ${modalBowlIndex + 1} / ${slotBowls.length}`}
                totalBowls={slotBowls.length}
                activeIndex={modalBowlIndex}
                onPrev={
                  slotBowls.length > 1
                    ? () =>
                        setModalBowlIndex((i) =>
                          i === null ? 0 : (i - 1 + slotBowls.length) % slotBowls.length
                        )
                    : undefined
                }
                onNext={
                  slotBowls.length > 1
                    ? () =>
                        setModalBowlIndex((i) =>
                          i === null ? 0 : (i + 1) % slotBowls.length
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
