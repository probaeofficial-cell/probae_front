"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion, PanInfo } from "framer-motion";
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronsRight,
  CreditCard,
  Home,
  Landmark,
  MapPin,
  Minus,
  Plus,
  Salad,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { DEFAULT_BOWL_IMAGE } from "@/components/app/RevolverBowlCarousel";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { CartItem, useCart } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

function getSlotColor(slot?: string): string {
  const s = (slot || "").toLowerCase();
  if (s.includes("break")) return "#FAD038";
  if (s.includes("snack")) return "#55C443";
  if (s.includes("din")) return "#7E3AF2";
  return "#F47835";
}

function SwipeableCartItem({
  item,
  onUpdateQty,
  onRequestRemove,
}: {
  item: CartItem;
  onUpdateQty: (ulid: string, qty: number) => void;
  onRequestRemove: (item: CartItem) => void;
}) {
  const slotColor = getSlotColor(item.meal_slot);
  const isYellow = slotColor === "#FAD038";

  const handleDragEnd = (_e: any, info: PanInfo) => {
    if (info.offset.x < -110) {
      triggerHaptic("warning");
      onRequestRemove(item);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -80, height: 0 }}
      transition={{ duration: 0.22 }}
      className="relative overflow-hidden rounded-2xl"
    >
      {/* Revealed Trash Action Behind Card */}
      <div className="absolute inset-y-0 right-0 w-20 flex items-center justify-end pr-1">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("warning");
            onRequestRemove(item);
          }}
          className="w-14 h-full rounded-2xl bg-[#F47835] hover:bg-[#e06524] text-white flex items-center justify-center shadow-inner cursor-pointer"
          aria-label={`Remove ${item.name}`}
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>

      {/* Draggable Foreground Card */}
      <motion.div
        drag="x"
        dragConstraints={{ left: -72, right: 0 }}
        dragElastic={0.15}
        onDragEnd={handleDragEnd}
        className="relative z-10 bg-white rounded-2xl border border-gray-100 shadow-xs p-3 flex items-center gap-3 cursor-grab active:cursor-grabbing"
      >
        {/* Bowl Image inside Slot-Colored Ring */}
        <div
          style={{ borderColor: slotColor }}
          className="relative w-16 h-16 rounded-full border-2 overflow-hidden bg-white shrink-0 shadow-xs"
        >
          <Image
            src={item.image_url || DEFAULT_BOWL_IMAGE}
            alt={item.name}
            fill
            className="object-cover"
          />
        </div>

        {/* Middle Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span
              style={{ backgroundColor: slotColor }}
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                isYellow ? "text-neutral-900" : "text-white"
              }`}
            >
              {item.meal_slot || "Lunch"}
            </span>
            <span className="text-[11px] font-bold text-neutral-400">
              {(item.calories || 320) * item.quantity} kcal
            </span>
          </div>

          <p className="text-sm font-black text-neutral-900 truncate mt-1">{item.name}</p>
          <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 space-y-0.5">
            <p>• {item.portion_type === "customized" ? "Customized Portion" : "Standard Portion"}</p>
            <p>• Fresh Chef Dressing</p>
          </div>

          <div className="flex items-center justify-between mt-2">
            <span className="text-sm font-black text-neutral-900">
              ₹{item.price * item.quantity}/-
            </span>

            {/* Slot-Colored Stepper */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (item.quantity <= 1) {
                    triggerHaptic("warning");
                    onRequestRemove(item);
                  } else {
                    onUpdateQty(item.bowl_ulid, item.quantity - 1);
                  }
                }}
                className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span
                style={{ backgroundColor: slotColor }}
                className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-black ${
                  isYellow ? "text-neutral-900" : "text-white"
                }`}
              >
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(item.bowl_ulid, item.quantity + 1)}
                className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AppCartPage() {
  const { items, totalCount, totalAmount, updateQty, clear } = useCart();
  const { token, profile, onboardingCompleted } = useCustomerSession();

  const [step, setStep] = useState<"cart" | "checkout">("cart");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [zone, setZone] = useState("");
  const [pincode, setPincode] = useState("");
  const [addressLabel, setAddressLabel] = useState<"Home" | "Office" | "Others">("Home");
  const [setDefaultAddress, setSetDefaultAddress] = useState(true);
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentChoice, setPaymentChoice] = useState<"UPI" | "CARD" | "NETBANKING" | "COD">("UPI");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPct: number } | null>(
    null
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orderResult, setOrderResult] = useState<any | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<
    { type: "item"; item: CartItem } | { type: "clear" } | null
  >(null);
  const sliderTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (profile?.name && !profile.name.startsWith("Customer ") && !fullName) {
      setFullName(profile.name);
    }
    if (profile?.email && !email) {
      setEmail(profile.email);
    }
    if (profile?.address && !addressLine) {
      setAddressLine(profile.address);
    }
  }, [profile, fullName, email, addressLine]);

  const cp = profile?.calorie_profile || {};
  const targetKcal = Number(cp.total || cp.probaeTarget || 1700);
  const targetProtein = Number(cp.protein || 120);
  const targetCarbs = Number(cp.carbs || 80);
  const targetFiber = Number(cp.fiber || 60);
  const targetFat = Number(cp.fat || 12);

  const cartMacros = useMemo(() => {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + (item.calories || 320) * item.quantity,
        protein: acc.protein + (item.protein || 0) * item.quantity,
        carbs: acc.carbs + (item.carbs || 0) * item.quantity,
        fiber: acc.fiber + Math.round((item.carbs || 0) * 0.25) * item.quantity,
        fat: acc.fat + (item.fat || 0) * item.quantity,
      }),
      { calories: 0, protein: 0, carbs: 0, fiber: 0, fat: 0 }
    );
  }, [items]);

  const deliveryCharge = totalAmount > 0 ? 20 : 0;
  const promoDiscount = appliedPromo
    ? Math.round((totalAmount * appliedPromo.discountPct) / 100)
    : 0;
  const grandTotal = Math.max(0, totalAmount + deliveryCharge - promoDiscount);

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    if (code === "WELCOME20") {
      setAppliedPromo({ code, discountPct: 20 });
      triggerHaptic("success");
    } else if (code === "PROBAE10") {
      setAppliedPromo({ code, discountPct: 10 });
      triggerHaptic("success");
    } else {
      setAppliedPromo(null);
      setErrorMsg("Invalid promo code. Try WELCOME20.");
    }
  };

  const handleConfirmOrder = async () => {
    if (items.length === 0 || !token || isSubmitting) return;

    const fullAddressParts = [
      addressLine.trim(),
      city.trim(),
      zone.trim(),
      pincode.trim(),
    ].filter(Boolean);
    const composedAddress = fullAddressParts.join(", ");

    setIsSubmitting(true);
    setErrorMsg("");
    triggerHaptic("impact");

    const apiPaymentMethod: "UPI" | "CARD" | "COD" =
      paymentChoice === "NETBANKING" ? "CARD" : paymentChoice;

    try {
      const res = await customerEndpoints.createDirectOrder(
        {
          items: items.map((i) => ({
            bowl_ulid: i.bowl_ulid,
            quantity: i.quantity,
            meal_slot: i.meal_slot,
          })),
          target_date: targetDate,
          delivery_address: composedAddress || undefined,
          payment_method: apiPaymentMethod,
        },
        token
      );
      clear();
      setOrderResult(res);
      triggerHaptic("success");
    } catch (err: any) {
      triggerHaptic("error");
      setErrorMsg(err?.message || "Could not place your order. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <CustomerAppShell
      hideBottomNav={step === "checkout" || Boolean(orderResult)}
      headerContent={
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {orderResult ? "Order Confirmed" : step === "checkout" ? "Checkout" : "Your Cart"}
          </h1>
          <p className="text-white/80 text-xs sm:text-sm">
            {orderResult
              ? "Your fresh bowls are on the way"
              : `${totalCount} ${totalCount === 1 ? "item" : "items"} selected`}
          </p>
        </div>
      }
    >
      {orderResult ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white rounded-[28px] p-6 sm:p-8 shadow-xl border border-gray-100 text-center max-w-xl mx-auto"
        >
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="text-xs font-black uppercase tracking-widest text-emerald-600 block mb-1">
            Order Confirmed
          </span>
          <h2 className="text-2xl font-black text-gray-900 mb-2">
            Order #{orderResult.order_number}
          </h2>
          <p className="text-sm text-gray-600 mb-6">
            <strong>{orderResult.bowl_name}</strong> • ₹{orderResult.total_price} (
            {orderResult.payment_method})
          </p>

          {!orderResult.onboarding_completed && !onboardingCompleted ? (
            <div className="rounded-3xl bg-gradient-to-br from-[#6C0EAD] to-[#581C87] text-white p-5 text-left mb-4 shadow-md">
              <div className="flex items-center gap-1.5 text-[#FFD700] text-xs font-extrabold uppercase mb-1.5">
                <Sparkles className="w-4 h-4" />
                <span>Customize Future Bowls</span>
              </div>
              <p className="text-sm font-bold mb-4">
                Complete your 2-minute onboarding to unlock customized calorie-calibrated bowls!
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <Link
                  href="/profile-setup"
                  className="flex-1 py-3 px-4 rounded-xl bg-[#F97316] text-white font-bold text-xs text-center"
                >
                  Complete Onboarding
                </Link>
                <Link
                  href="/app"
                  className="py-3 px-4 rounded-xl bg-white/15 text-white font-bold text-xs text-center"
                >
                  Back to Dashboard
                </Link>
              </div>
            </div>
          ) : (
            <Link
              href="/app/orders"
              className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#6C0EAD] text-white font-bold text-sm"
            >
              View My Orders
            </Link>
          )}
        </motion.div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-[28px] p-10 shadow-lg border border-gray-100 text-center max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#6C0EAD] flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black text-gray-900 mb-1">Your cart is empty</h2>
          <p className="text-xs text-gray-500 mb-5">
            Explore our fresh bowls and drop your favorites into the bag.
          </p>
          <Link
            href="/app/menu"
            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#6C0EAD] text-white text-xs font-extrabold shadow-md"
          >
            Browse Menu
          </Link>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {step === "cart" ? (
            /* ── STEP 1: CART VIEW (Matches Ref Left Screen) ──────────────── */
            <motion.div
              key="cart-step"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
              className="max-w-2xl mx-auto pt-10 sm:pt-12"
            >
              {/* Top Header Row */}
              <div className="flex items-center justify-between mb-4">
                <Link
                  href="/app/menu"
                  className="w-9 h-9 rounded-full border-2 border-[#F47835] text-[#F47835] bg-white flex items-center justify-center shadow-xs hover:scale-105 transition"
                  aria-label="Back to menu"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <h2 className="text-xl font-black text-neutral-900">Cart</h2>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("warning");
                    setConfirmTarget({ type: "clear" });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F47835] hover:bg-[#e06524] text-white text-[11px] font-bold shadow-xs cursor-pointer transition"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Cart</span>
                </button>
              </div>

              {/* White Cart Container */}
              <div className="bg-white rounded-[28px] border border-gray-200/80 shadow-[0_8px_28px_rgba(0,0,0,0.05)] p-3.5 sm:p-5 min-h-[190px] sm:min-h-[280px] flex flex-col justify-between">
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <SwipeableCartItem
                        key={item.bowl_ulid}
                        item={item}
                        onUpdateQty={updateQty}
                        onRequestRemove={(targetItem) =>
                          setConfirmTarget({ type: "item", item: targetItem })
                        }
                      />
                    ))}
                  </AnimatePresence>
                </div>
                <p className="text-[10px] text-center text-neutral-400 italic pt-4">
                  Swipe left on any item to remove
                </p>
              </div>

              {/* Macro Summary Bar */}
              <div className="mt-5 flex items-center justify-between gap-3 sm:gap-5 px-1">
                <div className="bg-[#41A64E] text-white rounded-2xl px-4 py-3 text-center shrink-0 shadow-sm min-w-[96px]">
                  <p className="text-lg font-black leading-none">{cartMacros.calories}</p>
                  <p className="text-[10px] font-semibold opacity-95 mt-1">
                    / {targetKcal} kcal
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-4 flex-1 text-center">
                  {[
                    { l: "Protein", v: cartMacros.protein, t: `${targetProtein}g` },
                    { l: "Carb", v: cartMacros.carbs, t: `${targetCarbs}g` },
                    { l: "Fiber", v: cartMacros.fiber, t: `${targetFiber}g` },
                    { l: "Fat", v: cartMacros.fat, t: `${targetFat}g` },
                  ].map((m) => (
                    <div key={m.l}>
                      <p className="text-base sm:text-lg font-black text-[#41A64E] leading-tight">
                        {m.v}
                      </p>
                      <p className="text-[9px] text-neutral-400">/{m.t}</p>
                      <p className="text-[10px] font-bold text-neutral-700 mt-0.5">{m.l}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Proceed to Checkout CTA */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("impact");
                  setStep("checkout");
                }}
                className="w-full mt-5 py-4 rounded-2xl bg-[#6C0EAD] hover:bg-[#5B0B94] text-white font-bold text-sm shadow-lg cursor-pointer active:scale-[0.99] transition"
              >
                Proceed to Checkout
              </button>
            </motion.div>
          ) : (
            /* ── STEP 2: CHECKOUT VIEW (Matches Ref Middle/Right Screens) ──── */
            <motion.div
              key="checkout-step"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.22 }}
              className="max-w-3xl mx-auto space-y-5 pt-10 sm:pt-12"
            >
              {/* Back to Cart Bar */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("cart")}
                  className="inline-flex items-center gap-2 cursor-pointer group"
                >
                  <span className="w-8 h-8 rounded-full border-2 border-[#F47835] text-[#F47835] bg-white flex items-center justify-center group-hover:scale-105 transition">
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-[#F47835] text-white text-xs font-bold">
                    Back to Cart
                  </span>
                </button>
              </div>

              <h2 className="text-2xl font-black text-neutral-900">Checkout</h2>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Order Summary + Contact + Shipping */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Order Summary */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-extrabold text-neutral-900">Order Summary</h3>
                      <button
                        type="button"
                        onClick={() => setStep("cart")}
                        className="text-xs font-bold text-[#F47835] hover:underline cursor-pointer"
                      >
                        Edit Order
                      </button>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5">
                      <div className="grid grid-cols-12 text-[10px] font-bold text-neutral-400 uppercase pb-1 border-b border-gray-100">
                        <span className="col-span-7">Items</span>
                        <span className="col-span-2 text-center">Qty</span>
                        <span className="col-span-3 text-right">Price</span>
                      </div>
                      {items.map((item) => (
                        <div
                          key={item.bowl_ulid}
                          className="grid grid-cols-12 items-center text-xs py-1"
                        >
                          <div className="col-span-7 pr-2">
                            <span
                              style={{ color: getSlotColor(item.meal_slot) }}
                              className="block text-[10px] font-extrabold"
                            >
                              {item.meal_slot || "Lunch"}
                            </span>
                            <span className="font-bold text-neutral-900 truncate block">
                              {item.name}
                            </span>
                          </div>
                          <span className="col-span-2 text-center font-bold text-neutral-600">
                            x{item.quantity}
                          </span>
                          <span className="col-span-3 text-right font-black text-neutral-900">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-extrabold text-neutral-900">Contact Information</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                        <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                          Email address
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="youremail@example.com"
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent"
                        />
                      </div>
                      <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                        <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                          Delivery Date
                        </label>
                        <input
                          type="date"
                          value={targetDate}
                          min={new Date().toISOString().slice(0, 10)}
                          onChange={(e) => setTargetDate(e.target.value)}
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Shipping Address */}
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-neutral-900">Shipping Address</h3>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full bg-white rounded-2xl border border-gray-200 px-3.5 py-3 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                    />
                    <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                      <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                        <MapPin className="w-3 h-3 inline mr-1" />
                        Address Line
                      </label>
                      <textarea
                        rows={2}
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        placeholder="House number and full address"
                        className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                      <input
                        type="text"
                        value={zone}
                        onChange={(e) => setZone(e.target.value)}
                        placeholder="Zone"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                      <input
                        type="text"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="Pincode"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                    </div>

                    {/* Default Checkbox + Home / Office / Others Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-neutral-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={setDefaultAddress}
                          onChange={(e) => setSetDefaultAddress(e.target.checked)}
                          className="accent-[#41A64E] w-4 h-4 rounded"
                        />
                        <span>Set this as the default address</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        {[
                          { id: "Home", Icon: Home },
                          { id: "Office", Icon: Building2 },
                          { id: "Others", Icon: MapPin },
                        ].map(({ id, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setAddressLabel(id as any)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                              addressLabel === id
                                ? "bg-[#6C0EAD] text-white"
                                : "bg-purple-50 text-[#6C0EAD]"
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{id}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Payment Method + Promo + Totals + Slide to Pay */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Payment Method 4-card row */}
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 mb-2">Payment Method</h3>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { id: "UPI", label: "UPI", Icon: Smartphone },
                        { id: "CARD", label: "Credit/Debit Cards", Icon: CreditCard },
                        { id: "NETBANKING", label: "Mobile Banking", Icon: Landmark },
                        { id: "COD", label: "Cash-on Delivery", Icon: Truck },
                      ].map(({ id, label, Icon }) => {
                        const selected = paymentChoice === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("selection");
                              setPaymentChoice(id as any);
                            }}
                            className={`relative rounded-2xl border p-2.5 flex flex-col items-start justify-between min-h-[100px] text-left transition cursor-pointer ${
                              selected
                                ? "border-[#41A64E] bg-emerald-50/40 shadow-sm"
                                : "border-gray-300/80 bg-white hover:border-gray-400"
                            }`}
                          >
                            <span className="text-[10px] font-extrabold text-neutral-800 leading-tight">
                              {label}
                            </span>
                            <div className="w-full flex items-center justify-center my-1">
                              <Icon className="w-5 h-5 text-[#6C0EAD]" />
                            </div>
                            <span
                              className={`w-4 h-4 rounded-sm flex items-center justify-center border ${
                                selected
                                  ? "bg-[#41A64E] border-[#41A64E] text-white"
                                  : "border-gray-400 bg-white"
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Promo Code */}
                  <div className="bg-white rounded-2xl border border-gray-200 p-1.5 pl-3.5 flex items-center gap-2">
                    <span className="text-[11px] font-bold text-neutral-500 shrink-0">
                      Promo Code:
                    </span>
                    <input
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="WELCOME20"
                      className="flex-1 min-w-0 text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent"
                    />
                    <button
                      type="button"
                      onClick={handleApplyPromo}
                      className="px-4 py-2 rounded-xl bg-[#41A64E] hover:bg-[#389443] text-white text-xs font-bold cursor-pointer transition shrink-0"
                    >
                      Apply
                    </button>
                  </div>

                  {/* Totals Breakdown */}
                  <div className="px-1 space-y-1.5 text-xs">
                    <div className="flex justify-between text-neutral-600">
                      <span>Price</span>
                      <span className="font-semibold">₹{totalAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-600">
                      <span>Delivery Charge</span>
                      <span className="font-semibold">₹{deliveryCharge}</span>
                    </div>
                    {appliedPromo && (
                      <div className="flex justify-between text-[#F47835] font-bold">
                        <span>
                          Promo Code <span className="font-extrabold">({appliedPromo.code})</span>
                        </span>
                        <span>
                          - {promoDiscount.toFixed(2)} ({appliedPromo.discountPct}%)
                        </span>
                      </div>
                    )}
                    <div className="pt-2 flex justify-between items-baseline">
                      <span className="text-sm font-black text-neutral-900">Grand Total</span>
                      <div className="flex items-baseline gap-2">
                        {appliedPromo && (
                          <span className="text-xs text-neutral-400 line-through">
                            ₹{(totalAmount + deliveryCharge).toFixed(2)}
                          </span>
                        )}
                        <span className="text-base font-black text-neutral-900">
                          ₹{grandTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3 py-2">
                      {errorMsg}
                    </p>
                  )}

                  {/* Interactive Slide to Pay CTA */}
                  <div
                    ref={sliderTrackRef}
                    className="relative w-full h-14 rounded-2xl bg-[#6C0EAD] p-1.5 flex items-center overflow-hidden shadow-lg select-none"
                  >
                    <motion.div
                      drag={!isSubmitting ? "x" : false}
                      dragConstraints={{ left: 0, right: 200 }}
                      dragElastic={0.05}
                      dragSnapToOrigin
                      onDragEnd={(_e, info) => {
                        if (info.offset.x > 120) {
                          handleConfirmOrder();
                        }
                      }}
                      className="relative z-10 w-11 h-11 rounded-xl bg-white text-[#6C0EAD] flex items-center justify-center shadow-md cursor-grab active:cursor-grabbing shrink-0"
                    >
                      {isSubmitting ? (
                        <BowlLoader className="w-5 h-5 text-[#6C0EAD]" />
                      ) : (
                        <ChevronsRight className="w-5 h-5" />
                      )}
                    </motion.div>

                    <button
                      type="button"
                      onClick={handleConfirmOrder}
                      disabled={isSubmitting}
                      className="flex-1 text-center text-white font-extrabold text-sm tracking-tight cursor-pointer pr-4"
                    >
                      {isSubmitting
                        ? "Confirming Order..."
                        : `Slide to Pay  |  ₹${grandTotal.toFixed(2)}`}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Remove / Clear Confirmation Modal */}
      <AnimatePresence>
        {confirmTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmTarget(null)}
            className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs sm:max-w-sm bg-white rounded-3xl p-6 shadow-2xl text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#F47835] flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-neutral-900">
                {confirmTarget.type === "clear" ? "Clear your cart?" : "Remove from cart?"}
              </h3>
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                {confirmTarget.type === "clear"
                  ? "Are you sure you want to remove all bowls from your cart?"
                  : `Are you sure you want to remove "${confirmTarget.item.name}" from your cart?`}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  className="py-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-neutral-700 cursor-pointer transition"
                >
                  Keep It
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("impact");
                    if (confirmTarget.type === "clear") {
                      clear();
                    } else {
                      updateQty(confirmTarget.item.bowl_ulid, 0);
                    }
                    setConfirmTarget(null);
                  }}
                  className="py-2.5 rounded-xl bg-[#F47835] hover:bg-[#e06524] text-white text-xs font-extrabold shadow-sm cursor-pointer transition"
                >
                  Yes, Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </CustomerAppShell>
  );
}
