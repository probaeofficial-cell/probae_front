"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  CreditCard,
  Flame,
  MapPin,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tag,
  Truck,
  Utensils,
  Wallet,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { customerEndpoints } from "@/lib/customerApiService";
import { triggerHaptic } from "@/lib/haptics";

function getTomorrowIST(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000 + 86400_000);
  return ist.toISOString().slice(0, 10);
}

function PlanCheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramPlanUlid = searchParams.get("plan") || "";
  const { token, isLoading: sessionLoading } = useCustomerSession();

  const [planUlid, setPlanUlid] = useState(paramPlanUlid);
  const [startDate, setStartDate] = useState(() => getTomorrowIST());
  const [includeDelivery, setIncludeDelivery] = useState(true);
  const [locations, setLocations] = useState<any[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string>("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);
  const [customSchedule, setCustomSchedule] = useState<any[] | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<"UPI" | "CARD" | "NETBANKING">("UPI");

  const [loading, setLoading] = useState(true);
  const [previewing, setPreviewing] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [error, setError] = useState("");
  const [draftNotice, setDraftNotice] = useState("");
  const [confirmedResult, setConfirmedResult] = useState<any>(null);

  const loadPreview = useCallback(
    async (
      targetPlanUlid: string,
      opts: {
        deliv?: boolean;
        locId?: string;
        coupon?: string;
        sched?: any[];
      } = {}
    ) => {
      if (!token || !targetPlanUlid) return;
      setPreviewing(true);
      setError("");
      try {
        const res = await customerEndpoints.previewCustomerPlanCheckout(
          {
            plan_ulid: targetPlanUlid,
            include_delivery: opts.deliv ?? includeDelivery,
            saved_location_id: opts.locId ?? (selectedLocationId || undefined),
            coupon_code: opts.coupon !== undefined ? opts.coupon : appliedCouponCode || undefined,
            custom_schedule: opts.sched ?? customSchedule,
          },
          token
        );
        setPreview(res);
      } catch (err: any) {
        setError(err?.message || "Could not load plan checkout details.");
      } finally {
        setPreviewing(false);
        setLoading(false);
      }
    },
    [token, includeDelivery, selectedLocationId, appliedCouponCode, customSchedule]
  );

  // Initialize from URL param or saved Redis draft + fetch locations & coupons
  useEffect(() => {
    if (sessionLoading || !token) return;
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const [draftRes, locRes, coupRes] = await Promise.all([
          customerEndpoints.getCustomerPlanDraft(token).catch(() => null),
          customerEndpoints.getCustomerLocations(token).catch(() => null),
          customerEndpoints.getAvailableCustomerCoupons(token).catch(() => null),
        ]);
        if (!active) return;

        const locs = Array.isArray(locRes?.locations) ? locRes.locations : [];
        setLocations(locs);
        const defaultLoc = locs.find((l: any) => l.is_default) || locs[0];

        const coupons = Array.isArray(coupRes?.coupons)
          ? coupRes.coupons.filter(
              (c: any) => String(c.coupon_type || "").toUpperCase() === "PLAN"
            )
          : [];
        setAvailableCoupons(coupons);

        const draft = draftRes?.draft;
        const resolvedPlan = paramPlanUlid || draft?.plan_ulid || "";
        if (!resolvedPlan) {
          setLoading(false);
          return;
        }

        const useDraft = draft && (!paramPlanUlid || draft.plan_ulid === paramPlanUlid);
        const initDeliv = useDraft && draft.include_delivery !== undefined ? Boolean(draft.include_delivery) : true;
        const initLocId = (useDraft && draft.saved_location_id) || defaultLoc?.id || "";
        const initCoupon = (useDraft && draft.coupon_code) || "";
        const initSched = (useDraft && draft.custom_schedule) || undefined;

        setPlanUlid(resolvedPlan);
        if (useDraft && draft.plan_start_date) setStartDate(draft.plan_start_date);
        setIncludeDelivery(initDeliv);
        setSelectedLocationId(initLocId);
        setCouponInput(initCoupon);
        setAppliedCouponCode(initCoupon);
        setCustomSchedule(initSched);
        if (useDraft) {
          setDraftNotice("Loaded your saved plan draft.");
        }

        await loadPreview(resolvedPlan, {
          deliv: initDeliv,
          locId: initLocId || undefined,
          coupon: initCoupon || undefined,
          sched: initSched,
        });
      } catch {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, token, paramPlanUlid]);

  const handleSaveDraft = async () => {
    if (!token || !planUlid) return;
    triggerHaptic("selection");
    setSavingDraft(true);
    setDraftNotice("");
    try {
      await customerEndpoints.saveCustomerPlanDraft(
        {
          plan_ulid: planUlid,
          plan_start_date: startDate,
          include_delivery: includeDelivery,
          saved_location_id: selectedLocationId || undefined,
          coupon_code: appliedCouponCode || undefined,
          custom_schedule: customSchedule,
        },
        token
      );
      triggerHaptic("success");
      setDraftNotice("Plan draft saved! You can resume anytime.");
    } catch {
      triggerHaptic("error");
      setDraftNotice("Could not save draft.");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleApplyCoupon = async (codeOverride?: string) => {
    const code = (codeOverride !== undefined ? codeOverride : couponInput).trim().toUpperCase();
    triggerHaptic("selection");
    setCouponInput(code);
    setAppliedCouponCode(code);
    await loadPreview(planUlid, { coupon: code });
  };

  const handleConfirmPaymentAndAssign = async () => {
    if (!token || !planUlid || !preview) return;
    triggerHaptic("impact");
    setSubmitting(true);
    setError("");
    try {
      // Gateway payment confirmation placeholder (will integrate live Razorpay/gateway callback later)
      const paymentRef = `PAY-${Date.now()}`;
      const res = await customerEndpoints.confirmCustomerPlanCheckout(
        {
          plan_ulid: planUlid,
          plan_start_date: startDate,
          include_delivery: includeDelivery,
          saved_location_id: selectedLocationId || undefined,
          coupon_code: appliedCouponCode || undefined,
          custom_schedule: customSchedule,
          payment_method: paymentMethod,
          payment_confirmed: true,
          payment_reference: paymentRef,
        },
        token
      );
      triggerHaptic("success");
      setConfirmedResult(res);
    } catch (err: any) {
      triggerHaptic("error");
      const detail = err?.detail;
      if (detail && typeof detail === "object" && detail.payment_rollback_required) {
        setError(`${detail.message} Payment was rolled back safely.`);
      } else {
        setError(err?.message || "Checkout failed. Any pending charge was rolled back.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const scheduleByDay = useMemo(() => {
    const items: any[] = preview?.schedule || [];
    const grouped: Record<number, any[]> = {};
    for (const it of items) {
      const d = Number(it.day_index ?? 0) + 1;
      if (!grouped[d]) grouped[d] = [];
      grouped[d].push(it);
    }
    return Object.entries(grouped).sort(([a], [b]) => Number(a) - Number(b));
  }, [preview?.schedule]);

  return (
    <CustomerAppShell
      headerContent={
        <div className="flex items-center justify-between gap-3">
          <div>
            <Link
              href="/app/plans"
              className="inline-flex items-center gap-1 text-xs font-bold text-white/80 hover:text-white mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Plans</span>
            </Link>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Plan Checkout
            </h1>
          </div>
          {planUlid && !confirmedResult && (
            <button
              type="button"
              disabled={savingDraft}
              onClick={handleSaveDraft}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white cursor-pointer transition disabled:opacity-60 shrink-0"
            >
              <BookmarkCheck className="w-3.5 h-3.5" />
              <span>{savingDraft ? "Saving..." : "Save Draft"}</span>
            </button>
          )}
        </div>
      }
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-12 space-y-6">
        {draftNotice && (
          <div className="rounded-2xl bg-purple-50 border border-purple-200 px-4 py-2.5 text-xs font-bold text-[#6C0EAD] flex items-center justify-between gap-2">
            <span>{draftNotice}</span>
            <button
              type="button"
              onClick={() => setDraftNotice("")}
              className="text-purple-400 hover:text-[#6C0EAD] cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
            <p className="text-xs font-bold text-neutral-500">Preparing your customized plan...</p>
          </div>
        ) : confirmedResult ? (
          <motion.section
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="rounded-3xl bg-white border border-emerald-200 shadow-lg p-7 sm:p-10 text-center space-y-4"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-black text-neutral-900">
              {confirmedResult.plan_name} Activated!
            </h2>
            <p className="text-sm text-neutral-600 max-w-md mx-auto">
              Payment of <span className="font-black text-neutral-900">₹{confirmedResult.payable_total}</span>{" "}
              ({confirmedResult.payment_method}) was confirmed and your meal schedule has been assigned.
            </p>
            <div className="pt-3 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => router.push("/app/plans")}
                className="px-6 py-3 rounded-2xl bg-[#6C0EAD] text-white text-xs font-extrabold cursor-pointer hover:bg-[#580B8E]"
              >
                View My Active Plan
              </button>
              <Link
                href="/app/dashboard"
                className="px-6 py-3 rounded-2xl bg-purple-50 text-[#6C0EAD] text-xs font-extrabold hover:bg-purple-100"
              >
                Go to Dashboard
              </Link>
            </div>
          </motion.section>
        ) : !planUlid || !preview ? (
          <div className="rounded-3xl bg-white border border-purple-100 p-8 text-center space-y-3">
            <p className="text-sm font-bold text-neutral-800">
              {error || "No plan selected for checkout."}
            </p>
            <Link
              href="/app/plans"
              className="inline-flex px-5 py-2.5 rounded-2xl bg-[#6C0EAD] text-white text-xs font-extrabold"
            >
              Browse Plans
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            {/* LEFT: Day-by-Day Customized Bowls & Per-Bowl Cost */}
            <div className="lg:col-span-2 space-y-5">
              {/* Plan Banner */}
              <div className="rounded-3xl bg-gradient-to-br from-[#6C0EAD] to-[#4B087B] text-white p-5 sm:p-6 shadow-md space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="px-3 py-1 rounded-full bg-white/15 text-[10px] font-black uppercase tracking-wider">
                    {preview.plan.category} • {preview.plan.duration} • {preview.plan.days} Days
                  </span>
                  <span className="text-xs font-bold text-[#FFD700]">
                    {(preview.schedule || []).length} total bowls
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black">{preview.plan.name}</h2>
                <p className="text-xs text-white/80">
                  Slots: {(preview.plan.included_meal_slots || []).join(", ")}
                </p>
              </div>

              {/* Start Date & Delivery Options */}
              <div className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 space-y-4">
                <h3 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#6C0EAD]" />
                  <span>Schedule &amp; Delivery</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-500 uppercase mb-1.5">
                      Plan Start Date
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      min={getTomorrowIST()}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-xs font-bold text-neutral-900 outline-none focus:border-[#6C0EAD]"
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="w-full flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 cursor-pointer">
                      <span className="inline-flex items-center gap-2 text-xs font-bold text-neutral-800">
                        <Truck className="w-4 h-4 text-[#41A64E]" />
                        Include Doorstep Delivery
                      </span>
                      <input
                        type="checkbox"
                        checked={includeDelivery}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setIncludeDelivery(next);
                          void loadPreview(planUlid, { deliv: next });
                        }}
                        className="accent-[#6C0EAD] w-4 h-4"
                      />
                    </label>
                  </div>
                </div>

                {includeDelivery && locations.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-bold text-neutral-500 uppercase mb-1.5">
                      Delivery Address
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {locations.map((loc: any) => {
                        const active = selectedLocationId === loc.id;
                        return (
                          <button
                            key={loc.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("selection");
                              setSelectedLocationId(loc.id);
                              void loadPreview(planUlid, { locId: loc.id });
                            }}
                            className={`text-left rounded-2xl p-3 border text-xs transition cursor-pointer ${
                              active
                                ? "border-[#6C0EAD] bg-purple-50/70"
                                : "border-gray-200 bg-white hover:border-purple-200"
                            }`}
                          >
                            <div className="flex items-center gap-1.5 font-black text-neutral-900">
                              <MapPin className="w-3.5 h-3.5 text-[#6C0EAD]" />
                              <span>{loc.label || "Home"}</span>
                            </div>
                            <p className="text-[11px] text-neutral-600 mt-0.5 line-clamp-2">
                              {loc.full_address}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Day-by-Day Customized Bowls & Per-Bowl Price */}
              <div className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                    <Utensils className="w-4 h-4 text-[#41A64E]" />
                    <span>Your Meal Schedule &amp; Cost Per Bowl</span>
                  </h3>
                  {previewing && <span className="text-[11px] font-bold text-[#6C0EAD]">Updating...</span>}
                </div>

                <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                  {scheduleByDay.map(([dayNum, items]) => (
                    <div
                      key={dayNum}
                      className="rounded-2xl border border-gray-100 bg-[#FAFAFC] p-3.5 space-y-2"
                    >
                      <p className="text-[11px] font-black uppercase tracking-wider text-[#6C0EAD]">
                        Day {dayNum}
                      </p>
                      <div className="space-y-2">
                        {items.map((it: any, idx: number) => (
                          <div
                            key={`${dayNum}-${it.meal_type}-${idx}`}
                            className="rounded-xl bg-white border border-gray-100 px-3 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-black uppercase">
                                  {it.meal_type}
                                </span>
                                <p className="text-xs font-extrabold text-neutral-900 truncate">
                                  {it.bowl_name}
                                </p>
                              </div>
                              <p className="text-[10px] text-neutral-500 mt-1 flex items-center gap-2">
                                <span className="inline-flex items-center gap-0.5 text-[#E6683B] font-bold">
                                  <Flame className="w-3 h-3" /> {Math.round(it.scaled_calories || 0)} kcal
                                </span>
                                <span>
                                  P {Math.round(it.scaled_protein || 0)}g • C {Math.round(it.scaled_carbs || 0)}g • F{" "}
                                  {Math.round(it.scaled_fats || 0)}g
                                </span>
                              </p>
                            </div>
                            <span className="text-xs font-black text-neutral-900 shrink-0 tabular-nums">
                              ₹{Math.round(it.scaled_price || 0)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* RIGHT: Coupons + Price Breakdown + Payment & Confirm */}
            <div className="space-y-5 lg:sticky lg:top-24">
              {/* Coupons */}
              <div className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 space-y-3">
                <h3 className="text-sm font-black text-neutral-900 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#E6683B]" />
                  <span>Apply Plan Coupon</span>
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="flex-1 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-bold uppercase text-neutral-900 outline-none focus:border-[#6C0EAD]"
                  />
                  <button
                    type="button"
                    disabled={previewing}
                    onClick={() => void handleApplyCoupon()}
                    className="px-4 py-2 rounded-xl bg-[#6C0EAD] text-white text-xs font-extrabold cursor-pointer hover:bg-[#580B8E] disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>

                {preview.coupon_error && (
                  <p className="text-[11px] font-bold text-red-500">{preview.coupon_error}</p>
                )}
                {preview.coupon_code && preview.coupon_discount > 0 && (
                  <p className="text-[11px] font-bold text-emerald-700">
                    Applied {preview.coupon_code}: -₹{preview.coupon_discount}
                  </p>
                )}

                {availableCoupons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {availableCoupons.map((c: any) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => void handleApplyCoupon(c.code)}
                        className="px-2.5 py-1 rounded-full bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] text-[10px] font-black cursor-pointer border border-purple-200"
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Price Summary + Payment */}
              <div className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 space-y-4">
                <h3 className="text-sm font-black text-neutral-900">Payment Summary</h3>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between text-neutral-600">
                    <span>Meals Subtotal</span>
                    <span className="font-bold text-neutral-900">₹{preview.total_food_cost}</span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>
                      Delivery{" "}
                      {preview.delivery_distance_km > 0 ? `(${preview.delivery_distance_km} km)` : ""}
                    </span>
                    <span className="font-bold text-neutral-900">₹{preview.total_delivery_cost}</span>
                  </div>
                  {preview.discount_amount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Plan Discount ({preview.discount_percentage}%)</span>
                      <span className="font-bold">-₹{preview.discount_amount}</span>
                    </div>
                  )}
                  {preview.coupon_discount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon ({preview.coupon_code})</span>
                      <span className="font-bold">-₹{preview.coupon_discount}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-gray-100 flex justify-between text-base font-black text-neutral-900">
                    <span>Total Payable</span>
                    <span className="text-[#6C0EAD]">₹{preview.payable_total}</span>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2 pt-2 border-t border-gray-100">
                  <p className="text-[11px] font-bold text-neutral-500 uppercase">Payment Method</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: "UPI" as const, label: "UPI", Icon: Smartphone },
                      { id: "CARD" as const, label: "Card", Icon: CreditCard },
                      { id: "NETBANKING" as const, label: "Bank", Icon: Wallet },
                    ].map(({ id, label, Icon }) => {
                      const active = paymentMethod === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            triggerHaptic("selection");
                            setPaymentMethod(id);
                          }}
                          className={`py-2 px-2 rounded-xl border text-xs font-bold flex flex-col items-center gap-1 cursor-pointer transition ${
                            active
                              ? "border-[#6C0EAD] bg-purple-50 text-[#6C0EAD]"
                              : "border-gray-200 text-neutral-600 hover:bg-gray-50"
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && <p className="text-xs font-bold text-red-600">{error}</p>}

                <button
                  type="button"
                  disabled={submitting || previewing}
                  onClick={handleConfirmPaymentAndAssign}
                  className="w-full py-3.5 rounded-2xl bg-[#41A64E] hover:bg-[#389443] text-white font-black text-sm shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {submitting
                      ? "Confirming Payment & Assigning..."
                      : `Pay ₹${preview.payable_total} & Activate Plan`}
                  </span>
                </button>
                <p className="text-[10px] text-center text-neutral-400">
                  Plan assignment runs atomically after payment confirmation and rolls back safely on any error.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </CustomerAppShell>
  );
}

export default function PlanCheckoutPage() {
  return (
    <Suspense
      fallback={
        <CustomerAppShell>
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
            <p className="text-xs font-bold text-neutral-500">Loading plan checkout...</p>
          </div>
        </CustomerAppShell>
      }
    >
      <PlanCheckoutContent />
    </Suspense>
  );
}
