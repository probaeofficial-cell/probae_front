"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { customerEndpoints } from "@/lib/customerApiService";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { triggerHaptic } from "@/lib/haptics";
import {
  Sparkles,
  Flame,
  Calendar,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Lock,
  MessageSquare,
  XCircle,
  ArrowUpRight,
  RefreshCw,
  Utensils,
  ChevronRight,
} from "lucide-react";

interface OrderCalorieItem {
  bowl_name: string;
  meal_slot: string;
  quantity: number;
  calories: number;
}

interface OrderCalorieDetail {
  ulid: string;
  order_number: string;
  target_date: string | null;
  status: string;
  order_type: string;
  total_calories: number;
  macros: {
    protein: number;
    carbs: number;
    fiber: number;
    fat: number;
  };
  items: OrderCalorieItem[];
}

interface CustomizedPlan {
  ulid: string;
  name: string;
  category: string;
  duration: string;
  days: number;
  plan_type: string;
  included_meal_slots: string[];
  discount_percentage: number;
  matches_onboarding_slots: boolean;
  compatible_with_onboarding: boolean;
  estimated_daily_kcal: number;
}

interface PlanRequestItem {
  ulid: string;
  request_type: string;
  plan_interest: string | null;
  message: string | null;
  status: string;
  created_at: string | null;
}

export default function CustomerPlansPage() {
  const router = useRouter();
  const { token, isLoading: sessionLoading } = useCustomerSession();
  const [savedDraftPlanUlid, setSavedDraftPlanUlid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [overview, setOverview] = useState<any>(null);

  // Action modal / inline drawer states
  const [activeAction, setActiveAction] = useState<
    null | "CLOSURE" | "MESSAGE" | "EXTEND" | "UPGRADE"
  >(null);
  const [actionMessage, setActionMessage] = useState("");
  const [selectedUpgradePlanUlid, setSelectedUpgradePlanUlid] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [slotsInitialized, setSlotsInitialized] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | "CORE" | "PRO" | "PERFORMANCE">("ALL");

  // Paginated Plans Catalog state
  const [plansList, setPlansList] = useState<CustomizedPlan[]>([]);
  const [plansPage, setPlansPage] = useState(1);
  const [plansHasMore, setPlansHasMore] = useState(false);
  const [plansLoading, setPlansLoading] = useState(false);
  const [plansLoadingMore, setPlansLoadingMore] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState<Record<"ALL" | "CORE" | "PRO" | "PERFORMANCE", number>>({
    ALL: 0,
    CORE: 0,
    PRO: 0,
    PERFORMANCE: 0,
  });
  const plansStackRef = useRef<HTMLDivElement | null>(null);
  const [activePlanStackIdx, setActivePlanStackIdx] = useState(0);
  const plansSentinelRef = useRef<HTMLDivElement | null>(null);

  // Paginated Order Calories state
  const [orderCalorieDetails, setOrderCalorieDetails] = useState<OrderCalorieDetail[]>([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersHasMore, setOrdersHasMore] = useState(false);
  const [ordersLoadingMore, setOrdersLoadingMore] = useState(false);
  const ordersStackRef = useRef<HTMLDivElement | null>(null);
  const [activeOrderStackIdx, setActiveOrderStackIdx] = useState(0);
  const ordersSentinelRef = useRef<HTMLDivElement | null>(null);

  const loadPlansCatalog = useCallback(
    async (targetPage: number, mode: "reset" | "more" = "reset") => {
      if (!token) return;
      if (mode === "reset") setPlansLoading(true);
      else setPlansLoadingMore(true);
      try {
        const res = await customerEndpoints.getCustomerPlansCatalog(token, {
          page: targetPage,
          limit: 6,
          category: selectedCategory,
          meal_slots: selectedSlots,
        });
        const incoming: CustomizedPlan[] = Array.isArray(res?.plans) ? res.plans : [];
        if (targetPage === 1) {
          setPlansList(incoming);
        } else {
          setPlansList((prev) => {
            const seen = new Set(prev.map((p) => p.ulid));
            return [...prev, ...incoming.filter((p) => !seen.has(p.ulid))];
          });
        }
        setPlansPage(targetPage);
        setPlansHasMore(Boolean(res?.has_more));
        if (res?.category_counts) {
          setCategoryCounts(res.category_counts);
        }
      } catch {
        // Keep current list on transient error
      } finally {
        setPlansLoading(false);
        setPlansLoadingMore(false);
      }
    },
    [token, selectedCategory, selectedSlots]
  );

  const loadOrdersCalories = useCallback(
    async (targetPage: number) => {
      if (!token) return;
      if (targetPage > 1) setOrdersLoadingMore(true);
      try {
        const res = await customerEndpoints.getCustomerOrdersCalories(token, targetPage, 6);
        const incoming: OrderCalorieDetail[] = Array.isArray(res?.orders) ? res.orders : [];
        if (targetPage === 1) {
          setOrderCalorieDetails(incoming);
        } else {
          setOrderCalorieDetails((prev) => {
            const seen = new Set(prev.map((o) => o.ulid));
            return [...prev, ...incoming.filter((o) => !seen.has(o.ulid))];
          });
        }
        setOrdersPage(targetPage);
        setOrdersHasMore(Boolean(res?.has_more));
      } catch {
        // Ignore transient error
      } finally {
        setOrdersLoadingMore(false);
      }
    },
    [token]
  );

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      const res = await customerEndpoints.getCustomerPlansOverview(token);
      setOverview(res);
      if (res?.upgrade_options?.length > 0 && !selectedUpgradePlanUlid) {
        setSelectedUpgradePlanUlid(res.upgrade_options[0].ulid);
      }
      if (!slotsInitialized && Array.isArray(res?.onboarding_summary?.meal_slots)) {
        setSelectedSlots(
          res.onboarding_summary.meal_slots.map((s: string) => s.trim().toLowerCase()).filter(Boolean)
        );
        setSlotsInitialized(true);
      }
      void loadOrdersCalories(1);
      customerEndpoints
        .getCustomerPlanDraft(token)
        .then((dRes: any) => {
          setSavedDraftPlanUlid(dRes?.draft?.plan_ulid || null);
        })
        .catch(() => {});
    } catch (err: any) {
      setError(err?.message || "Could not load your plans overview.");
    } finally {
      setLoading(false);
    }
  }, [token, selectedUpgradePlanUlid, slotsInitialized, loadOrdersCalories]);

  useEffect(() => {
    if (!sessionLoading && token) {
      loadOverview();
    } else if (!sessionLoading && !token) {
      setLoading(false);
    }
  }, [sessionLoading, token, loadOverview]);

  // Fetch paginated plans using the customer's exact onboarding meal slots
  const onboardingSlots = useMemo(
    () =>
      Array.from(
        new Set(
          ((overview?.onboarding_summary?.meal_slots as string[]) || [])
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        )
      ),
    [overview?.onboarding_summary?.meal_slots]
  );

  useEffect(() => {
    if (!token || !overview?.onboarding_completed || overview?.has_active_plan) return;
    if (onboardingSlots.length > 0 && selectedSlots.join(",") !== onboardingSlots.join(",")) {
      setSelectedSlots(onboardingSlots);
      return;
    }
    void loadPlansCatalog(1, "reset");
  }, [token, overview?.onboarding_completed, overview?.has_active_plan, selectedCategory, selectedSlots, onboardingSlots, loadPlansCatalog]);

  // Auto-load next plans page on scroll inside the stack container
  useEffect(() => {
    const el = plansSentinelRef.current;
    const rootEl = plansStackRef.current;
    if (!el || !plansHasMore || plansLoading || plansLoadingMore || !token) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && plansHasMore && !plansLoadingMore) {
          void loadPlansCatalog(plansPage + 1, "more");
        }
      },
      { root: rootEl, rootMargin: "160px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [plansHasMore, plansLoading, plansLoadingMore, plansPage, token, loadPlansCatalog]);

  // Auto-load next order-calories page on scroll inside the stack container
  useEffect(() => {
    const el = ordersSentinelRef.current;
    const rootEl = ordersStackRef.current;
    if (!el || !ordersHasMore || ordersLoadingMore || !token) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && ordersHasMore && !ordersLoadingMore) {
          void loadOrdersCalories(ordersPage + 1);
        }
      },
      { root: rootEl, rootMargin: "160px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [ordersHasMore, ordersLoadingMore, ordersPage, token, loadOrdersCalories]);

  const handleSubmitRequest = async (
    reqType: "CLOSURE" | "EXTEND" | "UPGRADE" | "MESSAGE" | "ACTIVATE",
    targetPlanUlid?: string,
    customMsg?: string
  ) => {
    if (!token) return;
    triggerHaptic("impact");
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await customerEndpoints.submitCustomerPlanRequest(
        {
          request_type: reqType,
          target_plan_ulid: targetPlanUlid,
          message: customMsg !== undefined ? customMsg : actionMessage,
        },
        token
      );
      if (res?.success) {
        triggerHaptic("success");
        setFeedback({
          type: "ok",
          text:
            reqType === "CLOSURE"
              ? "Closure request sent to the Probae team."
              : reqType === "EXTEND"
              ? "Plan extension request submitted!"
              : reqType === "UPGRADE"
              ? "Plan upgrade request submitted!"
              : reqType === "ACTIVATE"
              ? "Plan request submitted! Our team will activate it shortly."
              : "Your message has been sent to the Probae team.",
        });
        setActiveAction(null);
        setActionMessage("");
        await loadOverview();
      }
    } catch (err: any) {
      triggerHaptic("error");
      setFeedback({
        type: "err",
        text: err?.message || "Failed to submit request. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const onboardingCompleted = Boolean(overview?.onboarding_completed);
  const hasActivePlan = Boolean(overview?.has_active_plan);
  const currentPlan = overview?.current_plan || null;
  const calorieSummary = overview?.calorie_summary || {
    daily_target: 0,
    today_consumed: 0,
    total_consumed: 0,
    total_protein: 0,
    total_carbs: 0,
    total_fiber: 0,
    total_fat: 0,
    total_orders: 0,
  };
  const upgradeOptions: CustomizedPlan[] = overview?.upgrade_options || [];
  const planRequests: PlanRequestItem[] = overview?.plan_requests || [];
  const onboardingSummary = overview?.onboarding_summary || null;

  const toggleSlotFilter = (slot: string) => {
    triggerHaptic("selection");
    const norm = slot.toLowerCase();
    setSelectedSlots((prev) =>
      prev.includes(norm) ? prev.filter((s) => s !== norm) : [...prev, norm]
    );
  };

  const groupedPlans = useMemo(() => {
    const groups: Record<"CORE" | "PRO" | "PERFORMANCE", CustomizedPlan[]> = {
      CORE: [],
      PRO: [],
      PERFORMANCE: [],
    };
    for (const p of plansList) {
      const cat = `${p.category || ""} ${p.name || ""}`.toLowerCase();
      if (cat.includes("performance")) {
        groups.PERFORMANCE.push(p);
      } else if (cat.includes("pro") || p.plan_type === "CUSTOM") {
        groups.PRO.push(p);
      } else {
        groups.CORE.push(p);
      }
    }
    return groups;
  }, [plansList]);

  return (
    <CustomerAppShell
      headerContent={
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-white/75">
              Meal Plans &amp; Calories
            </p>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Your Plans
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              loadOverview();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white cursor-pointer transition shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      }
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 space-y-6">

        {feedback && (
          <div
            className={`rounded-2xl px-4 py-3 text-xs font-bold flex items-center gap-2 border ${
              feedback.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-700"
            }`}
          >
            {feedback.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <BowlLoader />
            <p className="text-xs font-bold text-neutral-500">Loading your plans...</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-white border border-red-200 p-6 text-center space-y-3">
            <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
            <p className="text-sm font-bold text-neutral-900">{error}</p>
            <button
              type="button"
              onClick={loadOverview}
              className="px-4 py-2 rounded-xl bg-[#6C0EAD] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* =============================================================== */}
            {/* CASE 1: HAS ACTIVE PLAN (OR EXISTING PLAN RECORD)               */}
            {/* =============================================================== */}
            {currentPlan && (
              <motion.section
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 24 }}
                className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                          hasActivePlan
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {currentPlan.status}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-[#6C0EAD]">
                        {currentPlan.category} • {currentPlan.duration}
                      </span>
                      {currentPlan.days_remaining !== null && currentPlan.days_remaining !== undefined && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                            currentPlan.days_remaining <= 3
                              ? "bg-amber-100 text-amber-800"
                              : "bg-blue-50 text-blue-700"
                          }`}
                        >
                          {currentPlan.days_remaining >= 0
                            ? `${currentPlan.days_remaining} day${currentPlan.days_remaining === 1 ? "" : "s"} left`
                            : "Expired"}
                        </span>
                      )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-neutral-900 mt-2">
                      {currentPlan.plan_name}
                    </h2>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      Slots:{" "}
                      <span className="font-bold text-neutral-700">
                        {(currentPlan.included_meal_slots || []).join(", ") || "Custom"}
                      </span>
                      {currentPlan.start_date && currentPlan.end_date && (
                        <>
                          {" "}
                          • {currentPlan.start_date} → {currentPlan.end_date}
                        </>
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 shrink-0">
                    <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] px-4 py-2.5 text-center">
                      <p className="text-[10px] font-bold uppercase text-neutral-400">Bowls Left</p>
                      <p className="text-lg font-black text-[#6C0EAD] tabular-nums">
                        {currentPlan.remaining_bowl_count}
                        <span className="text-xs font-bold text-neutral-400">
                          /{currentPlan.total_bowls_allocated}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] px-4 py-2.5 text-center">
                      <p className="text-[10px] font-bold uppercase text-neutral-400">Delivery</p>
                      <p className="text-sm font-black text-neutral-800 mt-0.5">
                        {currentPlan.delivery_status}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Extend / Upgrade (only within 2-3 days before expiry) + Closure + Message */}
                <div className="pt-4 border-t border-gray-100 space-y-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {currentPlan.can_extend_or_upgrade ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("selection");
                            setActiveAction(activeAction === "EXTEND" ? null : "EXTEND");
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#41A64E] hover:bg-[#389443] text-white text-xs font-bold cursor-pointer"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Extend Plan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic("selection");
                            setActiveAction(activeAction === "UPGRADE" ? null : "UPGRADE");
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C0EAD] hover:bg-[#580b90] text-white text-xs font-bold cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          <span>Upgrade Plan</span>
                        </button>
                      </>
                    ) : (
                      <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 text-neutral-600 text-xs font-semibold">
                        <Lock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                        <span>
                          Extend &amp; Upgrade unlocks within 3 days of expiry
                          {currentPlan.extend_unlocks_in_days > 0
                            ? ` (in ${currentPlan.extend_unlocks_in_days} day${
                                currentPlan.extend_unlocks_in_days === 1 ? "" : "s"
                              })`
                            : ""}
                        </span>
                      </div>
                    )}

                    {hasActivePlan && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic("selection");
                          setActiveAction(activeAction === "CLOSURE" ? null : "CLOSURE");
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Request Closure</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        setActiveAction(activeAction === "MESSAGE" ? null : "MESSAGE");
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] border border-purple-200 text-xs font-bold cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Message About Plan</span>
                    </button>
                  </div>

                  {activeAction && (
                    <div className="rounded-2xl bg-[#FFFDF8] border border-[#E9DDF5] p-4 space-y-3">
                      <p className="text-xs font-black text-[#6C0EAD] uppercase tracking-wider">
                        {activeAction === "CLOSURE"
                          ? "Plan Closure Request"
                          : activeAction === "EXTEND"
                          ? "Extend Current Plan"
                          : activeAction === "UPGRADE"
                          ? "Upgrade Plan"
                          : "Message Probae Team About Your Plan"}
                      </p>

                      {activeAction === "UPGRADE" && upgradeOptions.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-bold text-neutral-600 mb-1">
                            Select Target Plan
                          </label>
                          <select
                            value={selectedUpgradePlanUlid}
                            onChange={(e) => setSelectedUpgradePlanUlid(e.target.value)}
                            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-800 outline-none focus:border-[#6C0EAD]"
                          >
                            {upgradeOptions.map((p) => (
                              <option key={p.ulid} value={p.ulid}>
                                {p.name} ({p.days} days • {p.included_meal_slots.join(", ")})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <textarea
                        rows={3}
                        value={actionMessage}
                        onChange={(e) => setActionMessage(e.target.value)}
                        placeholder={
                          activeAction === "CLOSURE"
                            ? "Let us know why you want to close your current plan..."
                            : activeAction === "MESSAGE"
                            ? "Write your message or question about your meal plan..."
                            : "Any preferred start date or notes for your extension/upgrade..."
                        }
                        className="w-full rounded-xl border border-gray-200 bg-white p-3 text-xs text-neutral-800 outline-none focus:border-[#6C0EAD]"
                      />

                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveAction(null)}
                          className="px-3.5 py-2 rounded-xl text-xs font-bold text-neutral-600 hover:bg-gray-100 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() =>
                            handleSubmitRequest(
                              activeAction,
                              activeAction === "UPGRADE" ? selectedUpgradePlanUlid : undefined
                            )
                          }
                          className="px-4 py-2 rounded-xl bg-[#6C0EAD] text-white text-xs font-bold hover:bg-[#580b90] disabled:opacity-50 cursor-pointer"
                        >
                          {submitting ? "Submitting..." : "Submit Request"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.section>
            )}

            {/* =============================================================== */}
            {/* CASE 2: NO ACTIVE PLAN                                          */}
            {/* =============================================================== */}
            {!hasActivePlan && (
              <>
                {!onboardingCompleted ? (
                  <section className="rounded-3xl bg-gradient-to-br from-[#6C0EAD] to-[#4B087B] text-white p-6 sm:p-8 shadow-md space-y-4">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Onboarding Required</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                      Complete your onboarding to unlock customized plans
                    </h2>
                    <p className="text-sm text-white/85 max-w-2xl">
                      Before choosing a meal plan, please complete your quick onboarding profile so we can calculate your daily calorie target, meal slots, and macro balance.
                    </p>
                    <div className="pt-1">
                      <Link
                        href="/profile-setup?from=plans"
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#41A64E] hover:bg-[#389443] text-white text-sm font-black shadow-sm transition"
                      >
                        <span>Start Onboarding</span>
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </section>
                ) : (
                  <motion.section
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ type: "spring", stiffness: 260, damping: 24 }}
                    className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 sm:p-6 space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-black uppercase tracking-widest text-[#6C0EAD]">
                          Tailored To Your Profile
                        </span>
                        <h2 className="text-xl font-black text-neutral-900 mt-0.5">
                          Recommended Plans for You
                        </h2>
                        {onboardingSummary && (
                          <p className="text-xs text-neutral-500 mt-1">
                            Target:{" "}
                            <span className="font-bold text-neutral-800">
                              {onboardingSummary.daily_target} kcal/day
                            </span>{" "}
                            • Slots:{" "}
                            <span className="font-bold text-neutral-800">
                              {(onboardingSummary.meal_slots || []).join(", ") || "Custom"}
                            </span>
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {savedDraftPlanUlid && (
                          <Link
                            href={`/app/plans/checkout?plan=${encodeURIComponent(savedDraftPlanUlid)}`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#41A64E] text-white text-xs font-bold hover:bg-[#389443]"
                          >
                            <span>Resume Saved Draft →</span>
                          </Link>
                        )}
                        <Link
                          href="/onboarding"
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 text-[#6C0EAD] text-xs font-bold hover:bg-purple-100"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Customize Bowls</span>
                        </Link>
                      </div>
                    </div>

                    {/* Your Onboarding Meal Slots (locked to onboarding selection) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
                          Your Onboarding Meal Slots
                        </span>
                        <Link
                          href="/app/profile"
                          className="text-[11px] font-extrabold text-[#6C0EAD] hover:underline"
                        >
                          Edit Slots in Profile →
                        </Link>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                        {[
                          { id: "breakfast", label: "Breakfast", time: "7:30 – 9:30 AM", color: "#F47835", unit: "Morning" },
                          { id: "lunch", label: "Lunch", time: "12:30 – 2:30 PM", color: "#55C443", unit: "Midday" },
                          { id: "dinner", label: "Dinner", time: "7:30 – 9:30 PM", color: "#6A0FAD", unit: "Evening" },
                        ].map((slot) => {
                          const active = selectedSlots.includes(slot.id);
                          return (
                            <div
                              key={slot.id}
                              className={`rounded-[16px] overflow-hidden text-left bg-white border-2 transition-all ${
                                active
                                  ? "shadow-[0_10px_24px_rgba(0,0,0,0.08)]"
                                  : "border-gray-100 opacity-45"
                              }`}
                              style={active ? { borderColor: slot.color } : undefined}
                            >
                              <div
                                style={{ backgroundColor: slot.color }}
                                className="px-3 py-1 text-[10px] font-bold italic text-white flex items-center justify-between"
                              >
                                <span>{slot.unit}</span>
                                {active && <span>✓</span>}
                              </div>
                              <div className="px-3 py-2">
                                <p className="text-xs sm:text-sm font-black text-neutral-900 leading-tight">
                                  {slot.label}
                                </p>
                                <p className="text-[9.5px] sm:text-[10px] italic text-neutral-500 mt-0.5 truncate">
                                  {slot.time}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Plan Category Tabs (All / Core / Pro / Performance) */}
                      <div className="grid grid-cols-4 gap-1.5 bg-neutral-100 p-1 rounded-2xl border border-neutral-200/80">
                        {(
                          [
                            { id: "ALL", label: "All", count: categoryCounts.ALL, color: "#6C0EAD" },
                            { id: "CORE", label: "Core", count: categoryCounts.CORE, color: "#16A34A" },
                            { id: "PRO", label: "Pro", count: categoryCounts.PRO, color: "#6A0FAD" },
                            { id: "PERFORMANCE", label: "Performance", count: categoryCounts.PERFORMANCE, color: "#EA580C" },
                          ] as const
                        ).map((tab) => {
                          const active = selectedCategory === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                triggerHaptic("selection");
                                setSelectedCategory(tab.id);
                                setActivePlanStackIdx(0);
                              }}
                              style={active ? { backgroundColor: tab.color } : undefined}
                              className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer truncate ${
                                active ? "text-white shadow-sm" : "text-neutral-600 hover:text-neutral-900"
                              }`}
                            >
                              {tab.label} ({tab.count})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Clean Snap-Mandatory Sticky Stack-Scroll Plans */}
                    <div className="space-y-2">
                      {plansLoading ? (
                          <div className="h-[240px] flex flex-col items-center justify-center gap-2">
                            <BowlLoader />
                            <p className="text-xs font-bold text-neutral-500">Loading tailored plans...</p>
                          </div>
                        ) : plansList.length === 0 ? (
                          <div className="h-[220px] flex flex-col items-center justify-center text-center space-y-2">
                            <p className="text-sm font-bold text-neutral-700">
                              No plans match the selected filters
                              {selectedSlots.length > 0 ? ` (${selectedSlots.join(", ")})` : ""}.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSlots([]);
                                setSelectedCategory("ALL");
                              }}
                              className="text-xs font-extrabold text-[#6C0EAD] hover:underline cursor-pointer"
                            >
                              Show all plans
                            </button>
                          </div>
                        ) : (
                          <>
                            <div
                              ref={plansStackRef}
                              onScroll={() => {
                                const el = plansStackRef.current;
                                if (!el) return;
                                const idx = Math.min(
                                  Math.max(0, Math.round(el.scrollTop / 260)),
                                  Math.max(0, plansList.length - 1)
                                );
                                setActivePlanStackIdx(idx);
                              }}
                              style={{ WebkitOverflowScrolling: "touch" }}
                              className="h-[310px] sm:h-[340px] overflow-y-auto overflow-x-hidden scroll-smooth snap-y snap-proximity hide-scrollbar space-y-4 pr-0.5 pb-12"
                            >
                              {plansList.map((plan, idx) => {
                                const cat = `${plan.category || ""} ${plan.name || ""}`.toLowerCase();
                                const accent = cat.includes("performance")
                                  ? "#EA580C"
                                  : cat.includes("pro") || plan.plan_type === "CUSTOM"
                                  ? "#6A0FAD"
                                  : "#16A34A";
                                const badgeText = plan.matches_onboarding_slots
                                  ? "BEST MATCH"
                                  : cat.includes("performance")
                                  ? "PERFORMANCE"
                                  : cat.includes("pro") || plan.plan_type === "CUSTOM"
                                  ? "PRO"
                                  : "CORE";
                                return (
                                  <motion.article
                                    key={plan.ulid}
                                    initial={{ opacity: 0, y: 18, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 260,
                                      damping: 24,
                                      delay: Math.min(idx * 0.04, 0.2),
                                    }}
                                    whileHover={{ y: -2 }}
                                    whileTap={{ scale: 0.99 }}
                                    style={{ backgroundColor: accent, zIndex: idx + 1 }}
                                    className="sticky top-0 w-full h-[245px] sm:h-[265px] snap-start relative flex flex-col justify-between overflow-hidden rounded-[22px] p-4 sm:p-5 text-white shadow-[0_14px_30px_rgba(0,0,0,0.16)] border border-white/15"
                                  >
                                    <span className="absolute right-4 top-4 rounded-full bg-[#FFD700] px-3 py-1 text-[10px] font-black tracking-wide text-neutral-900">
                                      {badgeText}
                                    </span>

                                    <div className="mb-3 rounded-2xl bg-white/20 p-3.5 sm:p-4">
                                      <div className="flex flex-wrap items-baseline gap-2">
                                        <p className="text-2xl sm:text-3xl font-black">
                                          {plan.days} Day Plan
                                        </p>
                                        <span className="text-xs font-semibold text-white/85">
                                          • {plan.duration}
                                        </span>
                                      </div>
                                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                                        {Array.from(
                                          new Set(
                                            (plan.included_meal_slots || [])
                                              .map((s) => s.trim().toLowerCase())
                                              .filter(Boolean)
                                          )
                                        ).map((slot, sIdx) => (
                                          <span
                                            key={`${plan.ulid}-${slot}-${sIdx}`}
                                            className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-bold uppercase"
                                          >
                                            {slot}
                                          </span>
                                        ))}
                                      </div>
                                      <p className="mt-2.5 border-t border-white/20 pt-2 text-xs font-semibold">
                                        {(plan.included_meal_slots || []).length} meal slot
                                        {(plan.included_meal_slots || []).length === 1 ? "" : "s"} • ~
                                        {plan.estimated_daily_kcal} kcal/day
                                      </p>
                                    </div>

                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                      <div>
                                        <h4 className="text-base sm:text-lg font-extrabold leading-tight">
                                          {plan.name}
                                        </h4>
                                        {plan.discount_percentage > 0 && (
                                          <p className="text-[11px] font-bold text-[#FFD700]">
                                            Includes {plan.discount_percentage}% plan savings
                                          </p>
                                        )}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          triggerHaptic("selection");
                                          router.push(`/app/plans/checkout?plan=${encodeURIComponent(plan.ulid)}`);
                                        }}
                                        className="rounded-xl bg-[#FFD700] px-4 py-2.5 font-extrabold text-xs text-neutral-900 transition hover:bg-yellow-300 cursor-pointer shrink-0"
                                      >
                                        Choose {plan.name}
                                      </button>
                                    </div>
                                  </motion.article>
                                );
                              })}

                              <div ref={plansSentinelRef} className="pt-2 flex items-center justify-center min-h-[28px]">
                                {plansLoadingMore && (
                                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 text-[#6C0EAD] text-xs font-bold">
                                    <BowlLoader className="w-4 h-4" />
                                    <span>Loading more plans...</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {plansList.length > 1 && (
                              <div className="flex items-center justify-center gap-1.5 pt-1">
                                {plansList.slice(0, 10).map((p, idx) => (
                                  <button
                                    key={p.ulid}
                                    type="button"
                                    aria-label={`Scroll to plan ${idx + 1}`}
                                    onClick={() => {
                                      triggerHaptic("selection");
                                      plansStackRef.current?.scrollTo({
                                        top: idx * 260,
                                        behavior: "smooth",
                                      });
                                    }}
                                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                      activePlanStackIdx === idx ? "w-5 bg-[#6C0EAD]" : "w-1.5 bg-purple-200 hover:bg-purple-300"
                                    }`}
                                  />
                                ))}
                              </div>
                            )}
                          </>
                        )}
                    </div>
                  </motion.section>
                )}
              </>
            )}

            {/* =============================================================== */}
            {/* CALORIE CONSUMPTION & PER-ORDER CALORIE DETAILS                 */}
            {/* =============================================================== */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 24, delay: 0.08 }}
              className="rounded-3xl bg-white border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#E6683B]" />
                <h2 className="text-lg font-black text-neutral-900">
                  Calorie Consumption &amp; Order Details
                </h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Today</p>
                  <p className="text-lg font-black text-neutral-900 tabular-nums mt-0.5">
                    {calorieSummary.today_consumed}
                    {calorieSummary.daily_target > 0 && (
                      <span className="text-xs font-bold text-neutral-400">
                        /{calorieSummary.daily_target} kcal
                      </span>
                    )}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Total Consumed</p>
                  <p className="text-lg font-black text-[#6C0EAD] tabular-nums mt-0.5">
                    {calorieSummary.total_consumed} kcal
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Total Orders</p>
                  <p className="text-lg font-black text-neutral-900 tabular-nums mt-0.5">
                    {calorieSummary.total_orders}
                  </p>
                </div>
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#F3EBD8] p-3.5">
                  <p className="text-[10px] font-bold uppercase text-neutral-400">Macros Logged</p>
                  <p className="text-xs font-bold text-neutral-700 mt-1 tabular-nums">
                    P {calorieSummary.total_protein}g • C {calorieSummary.total_carbs}g • F{" "}
                    {calorieSummary.total_fat}g
                  </p>
                </div>
              </div>

              {orderCalorieDetails.length === 0 ? (
                <div className="rounded-2xl bg-gray-50 border border-gray-100 p-5 text-center text-xs text-neutral-500">
                  No orders recorded yet. Your per-order calorie breakdown will appear here once you place orders.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-black uppercase tracking-wider text-neutral-500">
                      Calories Per Order
                    </p>
                    <span className="text-[11px] font-bold text-neutral-400">
                      {orderCalorieDetails.length} of {calorieSummary.total_orders}
                    </span>
                  </div>
                  <div
                    ref={ordersStackRef}
                    onScroll={() => {
                      const el = ordersStackRef.current;
                      if (!el) return;
                      const idx = Math.min(
                        Math.max(0, Math.round(el.scrollTop / 215)),
                        Math.max(0, orderCalorieDetails.length - 1)
                      );
                      setActiveOrderStackIdx(idx);
                    }}
                    style={{ WebkitOverflowScrolling: "touch" }}
                    className="h-[270px] sm:h-[300px] overflow-y-auto overflow-x-hidden scroll-smooth snap-y snap-proximity hide-scrollbar space-y-4 pr-0.5 pb-10"
                  >
                      {orderCalorieDetails.map((ord, idx) => (
                        <motion.div
                          key={ord.ulid}
                          initial={{ opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ type: "spring", stiffness: 260, damping: 24, delay: Math.min(idx * 0.03, 0.15) }}
                          style={{ zIndex: idx + 1 }}
                          className="sticky top-0 w-full min-h-[195px] sm:min-h-[210px] snap-start rounded-[20px] border border-orange-100 p-4 bg-gradient-to-br from-white via-white to-orange-50/40 shadow-[0_10px_26px_rgba(0,0,0,0.08)] flex flex-col justify-between gap-2"
                        >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-neutral-900">
                              {ord.order_number.startsWith("#")
                                ? ord.order_number
                                : `#${ord.order_number}`}
                            </span>
                            {ord.target_date && (
                              <span className="text-[11px] font-semibold text-neutral-500 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {ord.target_date}
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-gray-200 text-neutral-600">
                              {ord.status}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-black text-[#6C0EAD] tabular-nums">
                              {ord.total_calories} kcal
                            </span>
                            <p className="text-[10px] text-neutral-500 tabular-nums">
                              P {ord.macros.protein}g • C {ord.macros.carbs}g • Fib{" "}
                              {ord.macros.fiber}g • F {ord.macros.fat}g
                            </p>
                          </div>
                        </div>

                        {ord.items.length > 0 && (
                          <div className="pt-2 border-t border-gray-200/70 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            {ord.items.map((it, idx) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between text-xs bg-white rounded-xl px-2.5 py-1.5 border border-gray-100"
                              >
                                <span className="font-semibold text-neutral-800 truncate pr-2 flex items-center gap-1.5">
                                  <Utensils className="w-3 h-3 text-[#41A64E] shrink-0" />
                                  {it.bowl_name} × {it.quantity}
                                  {it.meal_slot ? ` (${it.meal_slot})` : ""}
                                </span>
                                <span className="font-bold text-neutral-700 shrink-0 tabular-nums">
                                  {it.calories * it.quantity} kcal
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </motion.div>
                    ))}
                      <div ref={ordersSentinelRef} className="pt-2 flex items-center justify-center min-h-[28px]">
                        {ordersLoadingMore && (
                          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-orange-50 text-[#E6683B] text-xs font-bold">
                            <BowlLoader className="w-4 h-4" />
                            <span>Loading more order calories...</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {orderCalorieDetails.length > 1 && (
                      <div className="flex items-center justify-center gap-1.5 pt-1">
                        {orderCalorieDetails.slice(0, 10).map((ord, idx) => (
                          <button
                            key={ord.ulid}
                            type="button"
                            aria-label={`Scroll to order ${idx + 1}`}
                            onClick={() => {
                              triggerHaptic("selection");
                              ordersStackRef.current?.scrollTo({
                                top: idx * 215,
                                behavior: "smooth",
                              });
                            }}
                            className={`h-1.5 rounded-full transition-all cursor-pointer ${
                              activeOrderStackIdx === idx ? "w-5 bg-[#E6683B]" : "w-1.5 bg-orange-200 hover:bg-orange-300"
                            }`}
                          />
                        ))}
                      </div>
                    )}
                </div>
              )}
            </motion.section>

            {/* =============================================================== */}
            {/* SUBMITTED PLAN REQUESTS & MESSAGES                              */}
            {/* =============================================================== */}
            {planRequests.length > 0 && (
              <section className="rounded-3xl bg-white border border-gray-200/80 shadow-sm p-5 sm:p-6 space-y-3">
                <h2 className="text-base font-black text-neutral-900">
                  Your Plan Requests &amp; Messages
                </h2>
                <div className="space-y-2">
                  {planRequests.map((req) => (
                    <div
                      key={req.ulid}
                      className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <p className="text-xs font-black text-neutral-900">
                          {req.plan_interest || req.request_type}
                        </p>
                        {req.message && (
                          <p className="text-xs text-neutral-600 mt-0.5">{req.message}</p>
                        )}
                      </div>
                      <span className="self-start sm:self-auto px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-50 text-[#6C0EAD] border border-purple-100">
                        {req.status}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </CustomerAppShell>
  );
}
