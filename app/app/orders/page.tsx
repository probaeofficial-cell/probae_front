"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Flame,
  MapPin,
  Package,
  RefreshCw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { triggerHaptic } from "@/lib/haptics";

const ORDERS_PAGE_LIMIT = 10;

interface OrdersCacheEntry {
  token: string;
  orders: any[];
  total: number;
  hasMore: boolean;
  page: number;
}

let ordersCache: OrdersCacheEntry | null = null;

const STATUS_FILTERS = [
  { id: "ALL", label: "All Orders" },
  { id: "ACTIVE", label: "Active" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

export default function AppOrdersPage() {
  const { token } = useCustomerSession();
  const hasCachedForToken = Boolean(token && ordersCache?.token === token);
  const [orders, setOrders] = useState<any[]>(() =>
    hasCachedForToken ? ordersCache!.orders : []
  );
  const [dbCategories, setDbCategories] = useState<{ ulid: string; name: string }[]>([]);
  const [loading, setLoading] = useState<boolean>(() => !hasCachedForToken);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(() => (hasCachedForToken ? ordersCache!.page : 1));
  const [hasMore, setHasMore] = useState<boolean>(() =>
    hasCachedForToken ? ordersCache!.hasMore : false
  );
  const [totalOrders, setTotalOrders] = useState<number>(() =>
    hasCachedForToken ? ordersCache!.total : 0
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const handleDownloadBill = (order: any) => {
    triggerHaptic("impact");
    const subtotal = Math.max(
      0,
      Number(order.billed_price || 0) - Number(order.delivery_cost || 0)
    );
    const itemsHtml = (order.items || [])
      .map((item: any) => {
        const contentsList = (item.contents || [])
          .map((c: any) => `${c.name}${c.weight_g ? ` (${c.weight_g}g)` : ""}`)
          .join(", ");
        const m = item.macros || {};
        return `
          <tr>
            <td style="padding:10px 8px;border-bottom:1px solid #eee;">
              <div style="font-weight:700;color:#111;">${item.quantity}x ${item.bowl_name}</div>
              <div style="font-size:11px;color:#6C0EAD;font-weight:600;">${item.meal_slot || "Lunch"}${item.category_name ? ` • ${item.category_name}` : ""}</div>
              <div style="font-size:11px;color:#555;margin-top:2px;">${item.calories || 0} kcal • P ${m.protein || 0}g • C ${m.carbs || 0}g • Fi ${m.fiber || 0}g • F ${m.fat || 0}g</div>
              ${contentsList ? `<div style="font-size:10px;color:#777;margin-top:2px;">Contents: ${contentsList}</div>` : ""}
            </td>
            <td style="padding:10px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:700;vertical-align:top;">
              ₹${(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
            </td>
          </tr>`;
      })
      .join("");

    const totMacros = order.total_macros || {};
    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Probae Bill - #${order.order_number}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #18181b; margin: 0; padding: 32px; background: #fff; }
    .card { max-width: 680px; margin: 0 auto; border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; }
    .header { background: #6C0EAD; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .body { padding: 24px 28px; }
    .meta { display: flex; justify-content: space-between; gap: 16px; font-size: 12px; color: #52525b; margin-bottom: 20px; background: #faf5ff; padding: 14px; border-radius: 12px; }
    .nutrition { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; background: #f4f4f5; padding: 12px; border-radius: 12px; text-align: center; margin-bottom: 20px; }
    .nutrition b { display: block; font-size: 15px; color: #111; }
    .nutrition span { font-size: 11px; color: #71717a; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .totals { margin-top: 16px; border-top: 2px solid #e4e4e7; padding-top: 12px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .grand { font-size: 16px; font-weight: 900; color: #6C0EAD; margin-top: 8px; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div>
        <div style="font-size:22px;font-weight:900;letter-spacing:-0.5px;">probae</div>
        <div style="font-size:12px;opacity:0.85;">Tax Invoice / Order Receipt</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:16px;font-weight:800;">#${order.order_number}</div>
        <div style="font-size:11px;opacity:0.85;">Delivery: ${order.target_date || "-"}</div>
      </div>
    </div>
    <div class="body">
      <div class="meta">
        <div>
          <div style="font-weight:700;color:#111;margin-bottom:4px;">Billed To</div>
          <div>${order.customer_name || "Customer"}</div>
          <div>${order.customer_phone || ""}</div>
          ${order.delivery_address ? `<div style="margin-top:4px;">${order.delivery_address}</div>` : ""}
        </div>
        <div style="text-align:right;">
          <div style="font-weight:700;color:#111;margin-bottom:4px;">Order Info</div>
          <div>Status: <b>${order.status}</b></div>
          <div>Payment: <b>${order.requires_cod ? "Cash on Delivery" : order.is_billed ? "Paid Online" : "Pending"}</b></div>
        </div>
      </div>
      <div class="nutrition">
        <div><b>${order.total_calories || 0}</b><span>Calories (kcal)</span></div>
        <div><b>${totMacros.protein || 0}g</b><span>Protein</span></div>
        <div><b>${totMacros.carbs || 0}g</b><span>Carbs</span></div>
        <div><b>${totMacros.fiber || 0}g</b><span>Fiber</span></div>
        <div><b>${totMacros.fat || 0}g</b><span>Fat</span></div>
      </div>
      <table>
        <thead>
          <tr style="border-bottom:2px solid #e4e4e7;font-size:11px;text-transform:uppercase;color:#71717a;">
            <th style="text-align:left;padding:8px;">Item & Nutrition Contents</th>
            <th style="text-align:right;padding:8px;">Amount</th>
          </tr>
        </thead>
        <tbody>${itemsHtml}</tbody>
      </table>
      <div class="totals">
        <div class="totals-row"><span>Items Subtotal</span><span>₹${subtotal.toFixed(2)}</span></div>
        <div class="totals-row"><span>Delivery Charge</span><span>₹${Number(order.delivery_cost || 0).toFixed(2)}</span></div>
        <div class="totals-row grand"><span>Grand Total</span><span>₹${Number(order.billed_price || 0).toFixed(2)}</span></div>
      </div>
    </div>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank", "width=760,height=900");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    } else {
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `probae-bill-${order.order_number}.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  useEffect(() => {
    customerEndpoints
      .getBowlCategories()
      .then((res: any) => {
        if (Array.isArray(res?.categories)) {
          setDbCategories(res.categories);
        }
      })
      .catch(() => {});
  }, []);

  const fetchOrdersPage = useCallback(
    async (targetPage: number, mode: "initial" | "refresh" | "more" = "refresh") => {
      if (!token) return;
      if (mode === "initial") setLoading(true);
      else if (mode === "more") setLoadingMore(true);
      else setRefreshing(true);

      try {
        const res: any = await customerEndpoints.getCustomerOrders(
          token,
          targetPage,
          ORDERS_PAGE_LIMIT
        );
        const incoming: any[] = Array.isArray(res?.orders) ? res.orders : [];
        const total = Number(res?.total ?? incoming.length);
        const nextHasMore = Boolean(res?.has_more);

        if (targetPage === 1) {
          setOrders(incoming);
          setPage(1);
          setTotalOrders(total);
          setHasMore(nextHasMore);
          ordersCache = {
            token,
            orders: incoming,
            total,
            hasMore: nextHasMore,
            page: 1,
          };
        } else {
          setOrders((prev) => {
            const seen = new Set(prev.map((o) => o.ulid));
            const merged = [...prev, ...incoming.filter((o) => !seen.has(o.ulid))];
            ordersCache = {
              token,
              orders: merged,
              total,
              hasMore: nextHasMore,
              page: targetPage,
            };
            return merged;
          });
          setPage(targetPage);
          setTotalOrders(total);
          setHasMore(nextHasMore);
        }
      } catch {
      } finally {
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
      }
    },
    [token]
  );

  // Always revalidate real-time data on page entry and when returning to app (Capacitor / tab focus)
  useEffect(() => {
    if (!token) return;
    const isCached = ordersCache?.token === token;
    if (isCached && ordersCache) {
      setOrders(ordersCache.orders);
      setTotalOrders(ordersCache.total);
      setHasMore(ordersCache.hasMore);
      setPage(ordersCache.page);
      setLoading(false);
    }
    void fetchOrdersPage(1, isCached ? "refresh" : "initial");

    const onResume = () => {
      if (document.visibilityState === "visible") {
        void fetchOrdersPage(1, "refresh");
      }
    };
    const onFocus = () => void fetchOrdersPage(1, "refresh");

    document.addEventListener("visibilitychange", onResume);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onResume);
      window.removeEventListener("focus", onFocus);
    };
  }, [token, fetchOrdersPage]);

  const categoryOptions = useMemo(() => {
    const names = new Set<string>(dbCategories.map((c) => c.name));
    orders.forEach((o) => {
      o.items?.forEach((item: any) => {
        if (item.category_name) names.add(item.category_name);
      });
    });
    return Array.from(names);
  }, [dbCategories, orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const st = String(o.status || "").toUpperCase();
      if (statusFilter === "DELIVERED" && st !== "DELIVERED") return false;
      if (statusFilter === "CANCELLED" && st !== "CANCELLED") return false;
      if (statusFilter === "ACTIVE" && (st === "DELIVERED" || st === "CANCELLED")) return false;

      if (categoryFilter !== "ALL") {
        const hasCat = (o.items || []).some(
          (item: any) => item.category_name === categoryFilter
        );
        if (!hasCat) return false;
      }

      if (q) {
        const numMatch = String(o.order_number || "").toLowerCase().includes(q);
        const bowlMatch = (o.items || []).some((item: any) =>
          String(item.bowl_name || "").toLowerCase().includes(q)
        );
        if (!numMatch && !bowlMatch) return false;
      }
      return true;
    });
  }, [orders, search, statusFilter, categoryFilter]);

  return (
    <CustomerAppShell
      headerContent={
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">My Orders</h1>
            <p className="text-white/80 text-xs sm:text-sm">
              Track your active &amp; past bowl deliveries
              {refreshing ? " • Updating..." : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              void fetchOrdersPage(1, "refresh");
            }}
            disabled={refreshing}
            aria-label="Refresh orders"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center text-white cursor-pointer transition disabled:opacity-60 shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
      }
    >
      {/* Search + Status & DB Category Filters Card */}
      <div className="bg-white rounded-3xl p-4 shadow-lg border border-purple-100 mb-5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order # or bowl name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-gray-200 bg-gray-50/70 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C0EAD]/25 focus:border-[#6C0EAD]"
          />
        </div>

        {/* Status Pills */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setStatusFilter(f.id);
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                statusFilter === f.id
                  ? "bg-[#6C0EAD] text-white shadow-xs"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* DB Bowl Category Pills */}
        {categoryOptions.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pt-1 border-t border-gray-100">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-gray-400 shrink-0">
              Category:
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setCategoryFilter("ALL");
              }}
              className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                categoryFilter === "ALL"
                  ? "bg-[#F47835] text-white"
                  : "bg-orange-50 text-[#F47835] hover:bg-orange-100"
              }`}
            >
              All
            </button>
            {categoryOptions.map((catName) => (
              <button
                key={catName}
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  setCategoryFilter(catName);
                }}
                className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                  categoryFilter === catName
                    ? "bg-[#F47835] text-white"
                    : "bg-orange-50 text-[#F47835] hover:bg-orange-100"
                }`}
              >
                {catName}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl p-10 flex flex-col items-center justify-center gap-3 shadow-md border border-gray-100">
          <BowlLoader className="w-9 h-9 text-[#6C0EAD]" />
          <p className="text-xs font-bold text-gray-500">Loading your orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 text-center shadow-lg border border-gray-100">
          <Package className="w-10 h-10 text-purple-300 mx-auto mb-3" />
          <h2 className="text-lg font-black text-gray-900 mb-1">
            {orders.length === 0 ? "No orders yet" : "No matching orders"}
          </h2>
          <p className="text-xs text-gray-500 mb-5">
            {orders.length === 0
              ? "Add bowls from the menu to place your first order."
              : "Try clearing your search or category filter."}
          </p>
          {orders.length === 0 ? (
            <Link
              href="/app/menu"
              className="inline-flex px-5 py-3 rounded-2xl bg-[#6C0EAD] text-white text-xs font-bold"
            >
              Browse Menu
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("ALL");
                setCategoryFilter("ALL");
              }}
              className="inline-flex px-5 py-2.5 rounded-2xl bg-[#6C0EAD] text-white text-xs font-bold cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((o) => {
            const st = String(o.status || "").toUpperCase();
            const isDelivered = st === "DELIVERED";
            const isCancelled = st === "CANCELLED";
            return (
              <div
                key={o.ulid}
                className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-black text-[#6C0EAD]">#{o.order_number}</span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isDelivered
                        ? "bg-emerald-50 text-emerald-700"
                        : isCancelled
                        ? "bg-red-50 text-red-700"
                        : "bg-orange-50 text-orange-700"
                    }`}
                  >
                    {isDelivered ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : isCancelled ? (
                      <XCircle className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {o.status}
                  </span>
                </div>
                <div className="space-y-1.5 mb-2.5">
                  {o.items?.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-gray-900">
                        {item.quantity}x {item.bowl_name}{" "}
                        <span className="text-xs font-normal text-gray-400">
                          ({item.calories} kcal)
                        </span>
                      </p>
                      {item.category_name && (
                        <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-bold shrink-0">
                          {item.category_name}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-gray-100 text-xs text-gray-500">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" /> {o.target_date}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[#F47835] font-bold">
                      <Flame className="w-3.5 h-3.5" /> {o.total_calories || 0} kcal
                    </span>
                  </div>
                  <span className="font-black text-gray-900">
                    ₹{o.billed_price} {o.requires_cod ? "(COD)" : o.is_billed ? "(Paid)" : ""}
                  </span>
                </div>

                <div className="mt-3 pt-2.5 border-t border-gray-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("selection");
                      setSelectedOrder(o);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#6C0EAD] text-[11px] font-bold cursor-pointer transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Order Details</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadBill(o)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#41A64E] text-[11px] font-bold cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Bill</span>
                  </button>
                </div>
              </div>
            );
          })}

          {hasMore && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => {
                  triggerHaptic("selection");
                  void fetchOrdersPage(page + 1, "more");
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#6C0EAD] hover:bg-[#580B8E] text-white text-xs font-extrabold shadow-md cursor-pointer transition disabled:opacity-60"
              >
                {loadingMore && <BowlLoader className="w-4 h-4 text-white" />}
                <span>
                  {loadingMore
                    ? "Loading more orders..."
                    : `Load More Orders (${orders.length} of ${totalOrders})`}
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Order Details Modal (Calories, Macros, Bowl Contents & Bill Breakdown) */}
      <AnimatePresence>
        {selectedOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 z-[120] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 24, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="bg-[#6C0EAD] text-white px-5 py-4 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/75 block">
                    Order Details
                  </span>
                  <h3 className="text-lg font-black">#{selectedOrder.order_number}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  aria-label="Close details"
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Content */}
              <div className="p-5 overflow-y-auto space-y-4">
                {/* Total Nutrition Summary */}
                <div className="bg-[#FFFBE8] border border-amber-100 rounded-2xl p-3.5">
                  <p className="text-[11px] font-extrabold text-neutral-600 uppercase tracking-wider mb-2">
                    Total Order Nutrition
                  </p>
                  <div className="grid grid-cols-5 gap-2 text-center">
                    <div className="bg-white rounded-xl py-2 px-1 shadow-2xs">
                      <p className="text-sm font-black text-[#F47835]">
                        {selectedOrder.total_calories || 0}
                      </p>
                      <p className="text-[10px] text-neutral-500 font-semibold">kcal</p>
                    </div>
                    <div className="bg-white rounded-xl py-2 px-1 shadow-2xs">
                      <p className="text-sm font-black text-neutral-900">
                        {selectedOrder.total_macros?.protein || 0}g
                      </p>
                      <p className="text-[10px] text-neutral-500 font-semibold">Protein</p>
                    </div>
                    <div className="bg-white rounded-xl py-2 px-1 shadow-2xs">
                      <p className="text-sm font-black text-neutral-900">
                        {selectedOrder.total_macros?.carbs || 0}g
                      </p>
                      <p className="text-[10px] text-neutral-500 font-semibold">Carbs</p>
                    </div>
                    <div className="bg-white rounded-xl py-2 px-1 shadow-2xs">
                      <p className="text-sm font-black text-neutral-900">
                        {selectedOrder.total_macros?.fiber || 0}g
                      </p>
                      <p className="text-[10px] text-neutral-500 font-semibold">Fiber</p>
                    </div>
                    <div className="bg-white rounded-xl py-2 px-1 shadow-2xs">
                      <p className="text-sm font-black text-neutral-900">
                        {selectedOrder.total_macros?.fat || 0}g
                      </p>
                      <p className="text-[10px] text-neutral-500 font-semibold">Fat</p>
                    </div>
                  </div>
                </div>

                {/* Bowl Items & Ingredient Contents */}
                <div className="space-y-3">
                  <p className="text-xs font-extrabold text-neutral-900">
                    Bowls &amp; Contents ({selectedOrder.items?.length || 0})
                  </p>
                  {selectedOrder.items?.map((item: any, idx: number) => (
                    <div
                      key={idx}
                      className="rounded-2xl border border-gray-100 bg-gray-50/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-extrabold text-[#F47835] uppercase">
                            {item.meal_slot || "Lunch"}
                            {item.category_name ? ` • ${item.category_name}` : ""}
                          </span>
                          <h4 className="text-sm font-black text-neutral-900">
                            {item.quantity}x {item.bowl_name}
                          </h4>
                        </div>
                        <span className="text-sm font-black text-neutral-900 shrink-0">
                          ₹{(Number(item.price || 0) * Number(item.quantity || 1)).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-neutral-600">
                        <span className="text-[#6C0EAD] font-bold">{item.calories || 0} kcal</span>
                        <span>• P {item.macros?.protein || 0}g</span>
                        <span>• C {item.macros?.carbs || 0}g</span>
                        <span>• Fi {item.macros?.fiber || 0}g</span>
                        <span>• F {item.macros?.fat || 0}g</span>
                      </div>

                      {Array.isArray(item.contents) && item.contents.length > 0 && (
                        <div className="pt-1.5 border-t border-gray-200/70">
                          <p className="text-[10px] font-bold text-neutral-400 uppercase mb-1.5">
                            Bowl Contents
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {item.contents.map((c: any, cIdx: number) => (
                              <span
                                key={cIdx}
                                className="px-2 py-0.5 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-neutral-700"
                              >
                                {c.name}
                                {c.weight_g ? ` (${c.weight_g}g)` : ""}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Delivery & Bill Summary */}
                <div className="rounded-2xl border border-gray-100 bg-white p-3.5 space-y-2 text-xs">
                  {selectedOrder.delivery_address && (
                    <div className="flex items-start gap-2 text-neutral-600 pb-2 border-b border-gray-100">
                      <MapPin className="w-3.5 h-3.5 text-[#6C0EAD] shrink-0 mt-0.5" />
                      <span>{selectedOrder.delivery_address}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-600">
                    <span>Items Subtotal</span>
                    <span className="font-bold">
                      ₹{Math.max(0, Number(selectedOrder.billed_price || 0) - Number(selectedOrder.delivery_cost || 0)).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-neutral-600">
                    <span>Delivery Charge</span>
                    <span className="font-bold">
                      ₹{Number(selectedOrder.delivery_cost || 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline pt-1.5 border-t border-gray-100">
                    <span className="font-black text-neutral-900">
                      Grand Total ({selectedOrder.requires_cod ? "COD" : selectedOrder.is_billed ? "Paid" : "Pending"})
                    </span>
                    <span className="text-base font-black text-[#6C0EAD]">
                      ₹{Number(selectedOrder.billed_price || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-gray-100 bg-gray-50 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDownloadBill(selectedOrder)}
                  className="flex-1 py-3 rounded-2xl bg-[#41A64E] hover:bg-[#379243] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Download / Print Bill</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </CustomerAppShell>
  );
}
