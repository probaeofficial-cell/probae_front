"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  Salad,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
} from "lucide-react";
import Header from "@/components/user/Header";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { useCart } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

function CartCheckoutContent() {
  const router = useRouter();
  const { items, totalCount, totalAmount, updateQty, clear } = useCart();
  const { isLoggedIn, isLoading: sessionLoading, token, profile, onboardingCompleted } =
    useCustomerSession();

  const [address, setAddress] = useState("");
  const [targetDate, setTargetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CARD" | "COD">("UPI");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [orderResult, setOrderResult] = useState<any | null>(null);

  useEffect(() => {
    if (profile?.address && !address) {
      setAddress(profile.address);
    }
  }, [profile, address]);

  const loginRedirectUrl = `/login?redirect=${encodeURIComponent("/order")}`;

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    if (!isLoggedIn || !token) {
      router.push(loginRedirectUrl);
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");
    triggerHaptic("impact");

    try {
      const res = await customerEndpoints.createDirectOrder(
        {
          items: items.map((i) => ({
            bowl_ulid: i.bowl_ulid,
            quantity: i.quantity,
            meal_slot: i.meal_slot,
          })),
          target_date: targetDate,
          delivery_address: address.trim() || undefined,
          payment_method: paymentMethod,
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

  if (sessionLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] pb-16 pt-28 md:pt-36 px-4 sm:px-6 font-sans">
      <Header />

      <div className="max-w-2xl mx-auto">
        <Link
          href="/menu"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 hover:text-gray-900 mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Menu</span>
        </Link>

        {orderResult ? (
          /* ============================================================= */
          /* ORDER CONFIRMED -> ASK TO COMPLETE ONBOARDING TO CUSTOMIZE    */
          /* ============================================================= */
          <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-xl border border-gray-100 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <span className="text-xs font-black uppercase tracking-widest text-emerald-600 block mb-1">
              Order Confirmed
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-gray-900 mb-2">
              Order #{orderResult.order_number} is confirmed!
            </h1>
            <p className="text-sm text-gray-600 mb-6">
              <strong>{orderResult.bowl_name}</strong> • Total{" "}
              <strong>₹{orderResult.total_price}</strong> ({orderResult.payment_method})
            </p>

            {!orderResult.onboarding_completed && !onboardingCompleted ? (
              <div className="rounded-3xl bg-gradient-to-br from-[#6C0EAD] to-[#581C87] text-white p-6 sm:p-7 text-left mb-4 shadow-lg">
                <div className="flex items-center gap-2 text-[#FFD700] text-xs font-extrabold uppercase tracking-wider mb-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Customize Your Future Bowls</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black mb-2">
                  Complete onboarding to personalize your bowls!
                </h2>
                <p className="text-white/85 text-xs sm:text-sm leading-relaxed mb-5">
                  Take 2 minutes to set your height, weight, activity level, and goal so Probae can calibrate every bowl to your exact calories.
                </p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Link
                    href="/profile-setup"
                    className="flex-1 py-3.5 px-5 rounded-2xl bg-[#F97316] hover:bg-[#ea640c] text-white font-bold text-sm text-center shadow-md transition"
                  >
                    Complete Onboarding Now
                  </Link>
                  <Link
                    href="/"
                    className="py-3.5 px-5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm text-center transition"
                  >
                    Maybe Later
                  </Link>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link
                  href="/menu"
                  className="py-3.5 px-6 rounded-2xl bg-[#6C0EAD] text-white font-bold text-sm"
                >
                  Order More Bowls
                </Link>
                <Link
                  href="/"
                  className="py-3.5 px-6 rounded-2xl bg-gray-100 text-gray-800 font-bold text-sm"
                >
                  Back to Home
                </Link>
              </div>
            )}
          </div>
        ) : items.length === 0 ? (
          /* ============================================================= */
          /* EMPTY CART STATE                                              */
          /* ============================================================= */
          <div className="bg-white rounded-3xl p-8 sm:p-12 shadow-xl border border-gray-100 text-center">
            <div className="w-16 h-16 rounded-full bg-purple-50 text-[#6C0EAD] flex items-center justify-center mx-auto mb-4">
              <ShoppingBag className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-gray-900 mb-2">Your cart is empty</h1>
            <p className="text-sm text-gray-500 mb-6">
              Select fresh bowls from our menu and add them to your cart to place a direct order.
            </p>
            <Link
              href="/menu"
              className="inline-flex items-center justify-center px-6 py-3.5 rounded-2xl bg-[#6C0EAD] hover:bg-[#5a0b92] text-white font-bold text-sm shadow-md transition"
            >
              Browse Menu & Add Bowls
            </Link>
          </div>
        ) : (
          /* ============================================================= */
          /* CART ITEMS + LOGIN -> PAY -> CONFIRM                          */
          /* ============================================================= */
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl border border-gray-100">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h1 className="text-2xl font-black text-gray-900">Your Cart</h1>
                <p className="text-xs text-gray-500">
                  {totalCount} {totalCount === 1 ? "item" : "items"} ready for checkout
                </p>
              </div>
              <Link href="/menu" className="text-xs font-bold text-[#6C0EAD] hover:underline">
                + Add more bowls
              </Link>
            </div>

            {/* Cart Items List */}
            <div className="space-y-3 mb-6">
              {items.map((item) => (
                <div
                  key={item.bowl_ulid}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100"
                >
                  <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-white shrink-0">
                    {item.image_url ? (
                      <Image src={item.image_url} alt={item.name} fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Salad className="w-7 h-7 text-purple-300" />
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="font-extrabold text-gray-900 text-sm truncate">{item.name}</p>
                    <p className="text-xs text-gray-500">
                      {item.calories || 0} kcal • ₹{item.price} each
                    </p>
                    <p className="text-sm font-black text-[#6C0EAD] mt-0.5">
                      ₹{item.price * item.quantity}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-1 bg-white rounded-xl p-1 border border-purple-200 text-gray-900 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => updateQty(item.bowl_ulid, item.quantity - 1)}
                        className="w-7 h-7 rounded-lg bg-gray-50 hover:bg-purple-50 text-gray-800 flex items-center justify-center cursor-pointer transition"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-black text-gray-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.bowl_ulid, item.quantity + 1)}
                        className="w-7 h-7 rounded-lg bg-gray-50 hover:bg-purple-50 text-gray-800 flex items-center justify-center cursor-pointer transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateQty(item.bowl_ulid, 0)}
                      aria-label="Remove item"
                      className="p-2 text-gray-500 hover:text-red-600 cursor-pointer transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between py-3 px-4 rounded-2xl bg-gray-50 border border-gray-100 mb-6">
              <span className="text-sm font-bold text-gray-700">Cart Total</span>
              <span className="text-xl font-black text-gray-900">₹{totalAmount}</span>
            </div>

            {!isLoggedIn ? (
              <div className="rounded-2xl bg-orange-50 border border-orange-200 p-6 text-center">
                <ShieldCheck className="w-8 h-8 text-[#F97316] mx-auto mb-2" />
                <h3 className="font-extrabold text-gray-900 text-base mb-1">
                  Sign in to pay & confirm your cart
                </h3>
                <p className="text-xs text-gray-600 mb-4">
                  Verify your phone number in 10 seconds to complete checkout.
                </p>
                <Link
                  href={loginRedirectUrl}
                  className="inline-flex items-center justify-center w-full py-3.5 px-6 rounded-2xl bg-[#41A64E] hover:bg-[#389443] text-white font-bold text-sm shadow-md transition"
                >
                  Login / Register to Pay ₹{totalAmount}
                </Link>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                      Delivery Date
                    </label>
                    <input
                      type="date"
                      value={targetDate}
                      min={new Date().toISOString().slice(0, 10)}
                      onChange={(e) => setTargetDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm font-semibold text-gray-900 focus:outline-none focus:border-[#6C0EAD]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                      Payment Method
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "UPI", label: "UPI", Icon: Smartphone },
                        { id: "CARD", label: "Card", Icon: CreditCard },
                        { id: "COD", label: "COD", Icon: Truck },
                      ].map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPaymentMethod(id as any)}
                          className={`py-2.5 px-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition ${
                            paymentMethod === id
                              ? "bg-[#6C0EAD] text-white border-[#6C0EAD]"
                              : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> Delivery Address
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Enter your delivery address..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-50 border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#6C0EAD]"
                  />
                </div>

                {errorMsg && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 rounded-2xl bg-[#41A64E] hover:bg-[#389443] text-white font-bold text-base shadow-md transition disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <BowlLoader className="w-5 h-5" />
                      <span>Processing Order...</span>
                    </>
                  ) : (
                    <span>
                      {paymentMethod === "COD"
                        ? `Confirm COD Order (₹${totalAmount})`
                        : `Pay ₹${totalAmount} & Confirm Order`}
                    </span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function CartCheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
          <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
        </div>
      }
    >
      <CartCheckoutContent />
    </Suspense>
  );
}
