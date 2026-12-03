"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calendar, CheckCircle2, Clock, Package, Search, XCircle } from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { triggerHaptic } from "@/lib/haptics";

const STATUS_FILTERS = [
  { id: "ALL", label: "All Orders" },
  { id: "ACTIVE", label: "Active" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

export default function AppOrdersPage() {
  const { token } = useCustomerSession();
  const [orders, setOrders] = useState<any[]>([]);
  const [dbCategories, setDbCategories] = useState<{ ulid: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");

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

  useEffect(() => {
    if (!token) return;
    customerEndpoints
      .getCustomerOrders(token)
      .then((res: any) => setOrders(res?.orders || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token]);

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
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">My Orders</h1>
          <p className="text-white/80 text-xs sm:text-sm">Track your active &amp; past bowl deliveries</p>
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
        <div className="bg-white rounded-3xl p-8 text-center text-xs font-bold text-gray-400 shadow-md">
          Loading your orders...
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
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> {o.target_date}
                  </span>
                  <span className="font-black text-gray-900">
                    ₹{o.billed_price} {o.requires_cod ? "(COD)" : o.is_billed ? "(Paid)" : ""}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </CustomerAppShell>
  );
}
