"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Flame,
  LayoutDashboard,
  PieChart as PieChartIcon,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Utensils,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { customerEndpoints } from "@/lib/customerApiService";
import { triggerHaptic } from "@/lib/haptics";

type PeriodType = "day" | "week" | "month" | "year";

function getTodayIST(): string {
  const now = new Date();
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  return ist.toISOString().slice(0, 10);
}

function shiftDate(iso: string, deltaDays: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

// Token-scoped short-lived cache for instant filter switching while keeping real-time freshness
const dashboardCache = new Map<string, { ts: number; data: any }>();

export default function CustomerDashboardPage() {
  const { token, isLoading: sessionLoading } = useCustomerSession();
  const [period, setPeriod] = useState<PeriodType>("day");
  const [targetDate, setTargetDate] = useState<string>(() => getTodayIST());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const todayIST = useMemo(() => getTodayIST(), []);

  const fetchDashboard = useCallback(
    async (targetPage = 1, forceRefresh = false) => {
      if (!token) return;
      const cacheKey = `${token.slice(-16)}:${period}:${targetDate}`;
      if (targetPage === 1 && !forceRefresh) {
        const cached = dashboardCache.get(cacheKey);
        if (cached && Date.now() - cached.ts < 30_000) {
          setData(cached.data);
          setOrders(cached.data?.orders || []);
          setHasMore(Boolean(cached.data?.pagination?.has_more));
          setPage(1);
          setLoading(false);
        }
      }

      if (targetPage === 1) {
        if (!dashboardCache.has(cacheKey) || forceRefresh) {
          if (data) setRefreshing(true);
          else setLoading(true);
        } else {
          setRefreshing(true);
        }
      } else {
        setLoadingMore(true);
      }
      setError("");

      try {
        const res = await customerEndpoints.getCustomerDashboard(token, {
          period,
          target_date: targetDate,
          page: targetPage,
          limit: 10,
        });
        if (targetPage === 1) {
          setData(res);
          setOrders(res?.orders || []);
          dashboardCache.set(cacheKey, { ts: Date.now(), data: res });
        } else {
          const incoming: any[] = res?.orders || [];
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.ulid));
            return [...prev, ...incoming.filter((o) => !seen.has(o.ulid))];
          });
        }
        setPage(targetPage);
        setHasMore(Boolean(res?.pagination?.has_more));
      } catch (err: any) {
        setError(err?.message || "Failed to load your dashboard.");
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [token, period, targetDate, data]
  );

  useEffect(() => {
    if (!sessionLoading && token) {
      void fetchDashboard(1, false);
    } else if (!sessionLoading && !token) {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionLoading, token, period, targetDate]);

  // Real-time refresh when tab regains focus
  useEffect(() => {
    if (!token) return;
    const onFocus = () => void fetchDashboard(1, true);
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, period, targetDate]);

  // Auto-load next page of orders on scroll
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore || loading || loadingMore || !token) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && hasMore && !loadingMore) {
          void fetchDashboard(page + 1, false);
        }
      },
      { rootMargin: "200px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [hasMore, loading, loadingMore, page, token, fetchDashboard]);

  const summary = data?.summary || {
    calories_consumed: 0,
    protein: 0,
    carbs: 0,
    fiber: 0,
    fat: 0,
    bowls_consumed: 0,
    total_orders: 0,
    delivered_orders: 0,
    plan_orders: 0,
    direct_orders: 0,
    plan_calories: 0,
    direct_calories: 0,
  };
  const chartSeries: any[] = data?.chart_series || [];
  const maxChartCal = useMemo(
    () => Math.max(100, ...chartSeries.map((c) => Number(c.calories || 0))),
    [chartSeries]
  );

  const macroSegments = useMemo(() => {
    const raw = [
      { label: "Protein", value: Number(summary.protein || 0), color: "#6C0EAD" },
      { label: "Carbs", value: Number(summary.carbs || 0), color: "#F47835" },
      { label: "Fiber", value: Number(summary.fiber || 0), color: "#41A64E" },
      { label: "Fat", value: Number(summary.fat || 0), color: "#F59E0B" },
    ];
    const total = raw.reduce((s, r) => s + r.value, 0);
    let offset = 0;
    return {
      total,
      items: raw.map((r) => {
        const pct = total > 0 ? (r.value / total) * 100 : 0;
        const start = offset;
        offset += pct;
        return { ...r, pct: Math.round(pct), start, end: offset };
      }),
    };
  }, [summary.protein, summary.carbs, summary.fiber, summary.fat]);

  const donutGradient = useMemo(() => {
    if (macroSegments.total <= 0) {
      return "conic-gradient(#E5E7EB 0% 100%)";
    }
    const stops = macroSegments.items.map(
      (seg) => `${seg.color} ${seg.start.toFixed(1)}% ${seg.end.toFixed(1)}%`
    );
    return `conic-gradient(${stops.join(", ")})`;
  }, [macroSegments]);

  const stepAmount = period === "day" ? 1 : period === "week" ? 7 : period === "month" ? 30 : 365;

  return (
    <CustomerAppShell
      headerContent={
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-white/75 flex items-center gap-1.5">
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Personal Nutrition Analytics</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              My Dashboard
            </h1>
          </div>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => {
              triggerHaptic("selection");
              void fetchDashboard(1, true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-bold text-white cursor-pointer transition shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Syncing..." : "Refresh"}</span>
          </button>
        </div>
      }
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-10 space-y-6">
        {/* Filter Bar: Period Tabs + Date Picker + Previous/Next Day Navigation */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className="rounded-3xl bg-white border border-purple-100 shadow-sm p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Day / Week / Month / Year */}
            <div className="grid grid-cols-4 gap-1 bg-neutral-100 p-1 rounded-2xl border border-neutral-200/80">
              {(["day", "week", "month", "year"] as const).map((p) => {
                const active = period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      triggerHaptic("selection");
                      setPeriod(p);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold capitalize transition cursor-pointer ${
                      active
                        ? "bg-[#6C0EAD] text-white shadow-xs"
                        : "text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>

            {/* Date Search + Previous / Next Day Controls */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  setTargetDate((prev) => shiftDate(prev, -stepAmount));
                }}
                aria-label="Previous period"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] text-xs font-extrabold cursor-pointer transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Prev</span>
              </button>

              <div className="relative flex items-center">
                <Calendar className="w-3.5 h-3.5 text-[#6C0EAD] absolute left-3 pointer-events-none" />
                <input
                  type="date"
                  value={targetDate}
                  max={todayIST}
                  onChange={(e) => {
                    if (e.target.value) {
                      triggerHaptic("selection");
                      setTargetDate(e.target.value);
                    }
                  }}
                  className="pl-8 pr-3 py-2 rounded-xl border border-gray-200 bg-gray-50/70 text-xs font-bold text-neutral-800 outline-none focus:border-[#6C0EAD]"
                />
              </div>

              <button
                type="button"
                disabled={targetDate >= todayIST}
                onClick={() => {
                  triggerHaptic("selection");
                  setTargetDate((prev) => {
                    const next = shiftDate(prev, stepAmount);
                    return next > todayIST ? todayIST : next;
                  });
                }}
                aria-label="Next period"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] text-xs font-extrabold cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>

              {targetDate !== todayIST && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    setTargetDate(todayIST);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#41A64E]/15 text-[#2E7D32] text-xs font-extrabold hover:bg-[#41A64E]/25 cursor-pointer transition"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          {data?.start_date && data?.end_date && (
            <p className="text-[11px] font-semibold text-neutral-500">
              Showing delivered nutrition &amp; order logs for{" "}
              <span className="font-bold text-neutral-800">
                {data.start_date === data.end_date
                  ? data.start_date
                  : `${data.start_date} → ${data.end_date}`}
              </span>
            </p>
          )}
        </motion.section>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
            <p className="text-xs font-bold text-neutral-500">Loading your dashboard...</p>
          </div>
        ) : error ? (
          <div className="rounded-3xl bg-white border border-red-200 p-6 text-center space-y-3">
            <p className="text-sm font-bold text-red-600">{error}</p>
            <button
              type="button"
              onClick={() => void fetchDashboard(1, true)}
              className="px-4 py-2 rounded-xl bg-[#6C0EAD] text-white text-xs font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* KPI Summary Cards */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.04 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
            >
              <div className="rounded-3xl bg-white border border-purple-100 p-4 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
                  <span>Calories Consumed</span>
                  <Flame className="w-4 h-4 text-[#E6683B]" />
                </div>
                <p className="text-2xl font-black text-[#6C0EAD] mt-1 tabular-nums">
                  {summary.calories_consumed}
                  <span className="text-xs font-bold text-neutral-400 ml-1">kcal</span>
                </p>
                {data?.period_target > 0 && (
                  <p className="text-[11px] font-semibold text-neutral-500 mt-1">
                    Target: {data.period_target} kcal
                  </p>
                )}
              </div>

              <div className="rounded-3xl bg-white border border-purple-100 p-4 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
                  <span>Bowls Consumed</span>
                  <Utensils className="w-4 h-4 text-[#41A64E]" />
                </div>
                <p className="text-2xl font-black text-neutral-900 mt-1 tabular-nums">
                  {summary.bowls_consumed}
                </p>
                <p className="text-[11px] font-semibold text-neutral-500 mt-1">
                  From {summary.delivered_orders} delivered order{summary.delivered_orders === 1 ? "" : "s"}
                </p>
              </div>

              <div className="rounded-3xl bg-white border border-purple-100 p-4 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
                  <span>Plan vs Direct</span>
                  <Sparkles className="w-4 h-4 text-[#6C0EAD]" />
                </div>
                <p className="text-lg font-black text-neutral-900 mt-1 tabular-nums">
                  {summary.plan_orders} Plan • {summary.direct_orders} Direct
                </p>
                <p className="text-[11px] font-semibold text-neutral-500 mt-1 tabular-nums">
                  {summary.plan_calories} / {summary.direct_calories} kcal
                </p>
              </div>

              <div className="rounded-3xl bg-white border border-purple-100 p-4 shadow-xs">
                <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
                  <span>Total Orders</span>
                  <ShoppingBag className="w-4 h-4 text-[#F47835]" />
                </div>
                <p className="text-2xl font-black text-neutral-900 mt-1 tabular-nums">
                  {summary.total_orders}
                </p>
                <p className="text-[11px] font-semibold text-neutral-500 mt-1">
                  In selected {period}
                </p>
              </div>
            </motion.section>

            {/* Charts Row: Bowl & Calorie Consumption Trend + Macro Pie Chart */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Bar Trend Chart */}
              <motion.section
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 250, damping: 24, delay: 0.08 }}
                className="lg:col-span-2 rounded-3xl bg-white border border-purple-100 shadow-sm p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-black text-neutral-900 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-[#6C0EAD]" />
                      <span>Calorie &amp; Bowl Consumption</span>
                    </h2>
                    <p className="text-[11px] text-neutral-500">
                      Plan bowls (purple) vs Direct bowls (green)
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-bold">
                    <span className="inline-flex items-center gap-1.5 text-neutral-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#6C0EAD]" />
                      Plan
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-neutral-600">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#41A64E]" />
                      Direct
                    </span>
                  </div>
                </div>

                {chartSeries.length === 0 ? (
                  <div className="h-48 flex items-center justify-center text-xs text-neutral-400">
                    No delivered consumption data for this period.
                  </div>
                ) : (
                  <div className="h-52 flex items-end gap-1.5 sm:gap-2 pt-4 overflow-x-auto hide-scrollbar">
                    {chartSeries.map((pt, idx) => {
                      const planH = Math.round((Number(pt.plan_calories || 0) / maxChartCal) * 140);
                      const directH = Math.round((Number(pt.direct_calories || 0) / maxChartCal) * 140);
                      return (
                        <div
                          key={pt.key || idx}
                          className="flex-1 min-w-[26px] flex flex-col items-center gap-1.5 group"
                          title={`${pt.label}: ${pt.calories} kcal (${pt.bowls} bowls)`}
                        >
                          <span className="text-[9px] font-bold text-neutral-400 opacity-0 group-hover:opacity-100 transition tabular-nums">
                            {pt.calories > 0 ? pt.calories : ""}
                          </span>
                          <div className="w-full max-w-[28px] h-[144px] bg-gray-100/80 rounded-xl flex flex-col justify-end overflow-hidden p-0.5">
                            {directH > 0 && (
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: Math.max(4, directH) }}
                                transition={{ duration: 0.45, delay: Math.min(idx * 0.02, 0.3) }}
                                className="w-full bg-[#41A64E] rounded-t-md"
                              />
                            )}
                            {planH > 0 && (
                              <motion.div
                                initial={{ height: 0 }}
                                animate={{ height: Math.max(4, planH) }}
                                transition={{ duration: 0.45, delay: Math.min(idx * 0.02, 0.3) }}
                                className="w-full bg-[#6C0EAD] rounded-b-md"
                              />
                            )}
                          </div>
                          <span className="text-[10px] font-bold text-neutral-500 truncate max-w-full">
                            {pt.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </motion.section>

              {/* Macro Pie / Donut Chart */}
              <motion.section
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 250, damping: 24, delay: 0.12 }}
                className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <h2 className="text-base font-black text-neutral-900 flex items-center gap-2">
                    <PieChartIcon className="w-4 h-4 text-[#E6683B]" />
                    <span>Macro Distribution</span>
                  </h2>
                  <p className="text-[11px] text-neutral-500">
                    Delivered macros breakdown
                  </p>
                </div>

                <div className="flex items-center justify-center py-2">
                  <div
                    className="relative w-36 h-36 rounded-full flex items-center justify-center shadow-inner transition-all duration-500"
                    style={{ background: donutGradient }}
                  >
                    <div className="w-24 h-24 rounded-full bg-white flex flex-col items-center justify-center shadow-xs">
                      <span className="text-lg font-black text-neutral-900 tabular-nums">
                        {Math.round(macroSegments.total)}g
                      </span>
                      <span className="text-[10px] font-bold text-neutral-400 uppercase">
                        Total Macros
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {macroSegments.items.map((m) => (
                    <div
                      key={m.label}
                      className="rounded-xl bg-gray-50 border border-gray-100 px-2.5 py-2 flex items-center justify-between"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-neutral-700">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.color }}
                        />
                        {m.label}
                      </span>
                      <span className="text-[11px] font-black text-neutral-900 tabular-nums">
                        {m.value}g
                      </span>
                    </div>
                  ))}
                </div>
              </motion.section>
            </div>

            {/* Order & Calorie Log (Plan vs Direct tagged) */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: "spring", stiffness: 240, damping: 24, delay: 0.16 }}
              className="rounded-3xl bg-white border border-purple-100 shadow-sm p-5 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-black text-neutral-900">
                    Order &amp; Calorie Log
                  </h2>
                  <p className="text-xs text-neutral-500">
                    Every order in this period, showing Plan vs Direct status and calories
                  </p>
                </div>
                <Link
                  href="/app/orders"
                  className="text-xs font-extrabold text-[#6C0EAD] hover:underline shrink-0"
                >
                  All Orders →
                </Link>
              </div>

              {orders.length === 0 ? (
                <div className="rounded-2xl bg-gray-50 border border-gray-100 p-6 text-center text-xs text-neutral-500">
                  No orders found for this {period}. Try switching to Week/Month or stepping to a previous day.
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => {
                    const orderNum = String(ord.order_number || "");
                    const displayNum = orderNum.startsWith("#") ? orderNum : `#${orderNum}`;
                    return (
                      <div
                        key={ord.ulid}
                        className="rounded-2xl border border-gray-200/80 bg-[#FAFAFC] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-[#6C0EAD]">{displayNum}</span>
                            {ord.is_plan_order ? (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-[#6C0EAD]">
                                Under Plan{ord.plan_name ? `: ${ord.plan_name}` : ""}
                              </span>
                            ) : (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 text-[#2E7D32]">
                                Direct Order
                              </span>
                            )}
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-gray-200 text-neutral-600">
                              {ord.status}
                            </span>
                            {ord.target_date && (
                              <span className="text-[11px] font-semibold text-neutral-500">
                                {ord.target_date}
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-black text-neutral-900 tabular-nums">
                              {ord.total_calories} kcal
                            </span>
                            <p className="text-[10px] text-neutral-500 tabular-nums">
                              P {ord.macros.protein}g • C {ord.macros.carbs}g • Fib{" "}
                              {ord.macros.fiber}g • F {ord.macros.fat}g
                            </p>
                          </div>
                        </div>

                        {ord.items?.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-2 border-t border-gray-200/70">
                            {ord.items.map((it: any, idx: number) => (
                              <div
                                key={idx}
                                className="flex items-center justify-between text-xs bg-white rounded-xl px-3 py-1.5 border border-gray-100"
                              >
                                <span className="font-semibold text-neutral-800 truncate pr-2">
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
                      </div>
                    );
                  })}

                  <div ref={loadMoreRef} className="pt-2 flex items-center justify-center min-h-[28px]">
                    {loadingMore && (
                      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-50 text-[#6C0EAD] text-xs font-bold">
                        <BowlLoader className="w-4 h-4" />
                        <span>Loading more logs...</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </motion.section>
          </>
        )}
      </div>
    </CustomerAppShell>
  );
}
