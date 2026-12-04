"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, CheckCircle2, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { endpoints } from "@/lib/apiService";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { Header } from "@/components/admin/Header";
import { Breadcrumbs } from "@/components/admin/Breadcrumbs";
import { ProbaeButton } from "@/components/admin/ProbaeButton";

interface CouponItem {
  ulid: string;
  code: string;
  coupon_type: "ORDER" | "PLAN";
  discount_type: "PERCENT" | "FLAT";
  discount_value: number;
  max_discount?: number | null;
  min_order_amount: number;
  valid_from?: string | null;
  valid_until?: string | null;
  is_active: boolean;
  description?: string | null;
  redemptions_count: number;
}

function toLocalInputValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CouponItem | null>(null);

  const [code, setCode] = useState("");
  const [couponType, setCouponType] = useState<"ORDER" | "PLAN">("ORDER");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FLAT">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const res: any = await endpoints.coupons.list();
      setCoupons(res?.coupons || []);
    } catch {
      setCoupons([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const openCreate = () => {
    setEditing(null);
    setCode("");
    setCouponType("ORDER");
    setDiscountType("PERCENT");
    setDiscountValue("20");
    setMaxDiscount("");
    setMinOrderAmount("0");
    setValidFrom("");
    setValidUntil("");
    setDescription("");
    setIsActive(true);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (c: CouponItem) => {
    setEditing(c);
    setCode(c.code);
    setCouponType(c.coupon_type);
    setDiscountType(c.discount_type);
    setDiscountValue(String(c.discount_value));
    setMaxDiscount(c.max_discount != null ? String(c.max_discount) : "");
    setMinOrderAmount(String(c.min_order_amount || 0));
    setValidFrom(toLocalInputValue(c.valid_from));
    setValidUntil(toLocalInputValue(c.valid_until));
    setDescription(c.description || "");
    setIsActive(c.is_active);
    setError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      setError("Coupon code is required.");
      return;
    }
    setSaving(true);
    setError("");

    const payload: any = {
      coupon_type: couponType,
      discount_type: discountType,
      discount_value: Number(discountValue),
      max_discount: maxDiscount ? Number(maxDiscount) : null,
      min_order_amount: Number(minOrderAmount || 0),
      valid_from: validFrom ? new Date(validFrom).toISOString() : null,
      valid_until: validUntil ? new Date(validUntil).toISOString() : null,
      is_active: isActive,
      description: description.trim() || null,
    };

    try {
      if (editing) {
        await endpoints.coupons.update(editing.ulid, payload);
      } else {
        await endpoints.coupons.create({ ...payload, code: code.trim().toUpperCase() });
      }
      setModalOpen(false);
      await loadCoupons();
    } catch (err: any) {
      setError(err?.message || "Failed to save coupon.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c: CouponItem) => {
    try {
      await endpoints.coupons.update(c.ulid, { is_active: !c.is_active });
      await loadCoupons();
    } catch {}
  };

  const handleDelete = async (c: CouponItem) => {
    if (!confirm(`Delete coupon "${c.code}"?`)) return;
    try {
      await endpoints.coupons.delete(c.ulid);
      await loadCoupons();
    } catch {}
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#E6E6E6]">
      <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-tl-3xl bg-white p-3 shadow-[0_0_15px_rgba(0,0,0,0.05)] sm:p-5 lg:p-8">
        <Header />
        <Breadcrumbs segments={["Admin", "Coupons"]} />

        <div className="mt-4 flex flex-col items-start justify-between gap-3 sm:mt-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-black text-neutral-900">Coupons &amp; Promo Codes</h1>
            <p className="mt-1 text-sm text-neutral-500">
              Create time-limited, single-use-per-customer coupons for Normal Orders or Meal Plans.
            </p>
          </div>
          <ProbaeButton onClick={openCreate} className="!w-full sm:!w-auto">
            <Plus className="mr-2 h-4 w-4" />
            Create Coupon
          </ProbaeButton>
        </div>

        <div className="mt-4 min-h-0 flex-1 overflow-y-auto sm:mt-5 pr-1">

      {loading ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-12 flex justify-center">
          <BowlLoader className="w-8 h-8 text-[#6C0EAD]" />
        </div>
      ) : coupons.length === 0 ? (
        <div className="bg-white rounded-2xl border border-neutral-200 p-12 text-center space-y-2">
          <Tag className="w-10 h-10 text-neutral-300 mx-auto" />
          <p className="text-base font-bold text-neutral-800">No coupons created yet</p>
          <p className="text-xs text-neutral-500">
            Create your first order or plan coupon with an expiry time limit.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {coupons.map((c) => {
            const isExpired =
              c.valid_until && new Date(c.valid_until).getTime() < Date.now();
            return (
              <div
                key={c.ulid}
                className="bg-white rounded-2xl border border-neutral-200 p-4 shadow-xs flex flex-col justify-between space-y-3"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-purple-50 text-[#6C0EAD] font-black text-sm tracking-wide">
                        {c.code}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            c.coupon_type === "ORDER"
                              ? "bg-orange-50 text-[#F47835]"
                              : "bg-indigo-50 text-indigo-700"
                          }`}
                        >
                          {c.coupon_type === "ORDER" ? "Normal Orders" : "Meal Plans"}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            !c.is_active
                              ? "bg-neutral-100 text-neutral-500"
                              : isExpired
                              ? "bg-red-50 text-red-600"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {!c.is_active ? "Inactive" : isExpired ? "Expired" : "Active"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="p-1.5 rounded-lg hover:bg-neutral-100 text-neutral-600 cursor-pointer"
                        aria-label="Edit coupon"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-600 cursor-pointer"
                        aria-label="Delete coupon"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-lg font-black text-neutral-900">
                    {c.discount_type === "PERCENT"
                      ? `${c.discount_value}% OFF`
                      : `₹${c.discount_value} OFF`}
                    {c.max_discount ? (
                      <span className="text-xs font-semibold text-neutral-500 ml-1.5">
                        (up to ₹{c.max_discount})
                      </span>
                    ) : null}
                  </p>

                  {c.description && (
                    <p className="text-xs text-neutral-600">{c.description}</p>
                  )}

                  <div className="text-[11px] text-neutral-500 space-y-1 pt-1">
                    {c.min_order_amount > 0 && (
                      <p>Min order: ₹{c.min_order_amount}</p>
                    )}
                    <p className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                      <span>
                        {c.valid_until
                          ? `Expires: ${new Date(c.valid_until).toLocaleString()}`
                          : "No expiry set"}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-neutral-600">
                    Used by {c.redemptions_count} customer{c.redemptions_count === 1 ? "" : "s"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(c)}
                    className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                      c.is_active
                        ? "bg-neutral-100 hover:bg-neutral-200 text-neutral-700"
                        : "bg-emerald-50 hover:bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {c.is_active ? "Disable" : "Enable"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
        </div>
      </div>

      {/* Create / Edit Coupon Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden relative flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="p-6 border-b border-neutral-100 flex items-center justify-between shrink-0">
              <h2 className="text-xl font-bold text-neutral-900">
                {editing ? `Edit Coupon (${editing.code})` : "Create New Coupon"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-neutral-400 hover:text-neutral-700 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex flex-col min-h-0 flex-1">
              {/* Body */}
              <div className="p-6 space-y-4 overflow-y-auto">
                <div>
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    value={code}
                    disabled={Boolean(editing)}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. WELCOME20"
                    className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-2.5 text-sm text-neutral-900 font-bold uppercase focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                    Coupon Type
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { id: "ORDER", label: "Normal Orders" },
                      { id: "PLAN", label: "Meal Plans" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCouponType(t.id as "ORDER" | "PLAN")}
                        className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer transition-all ${
                          couponType === t.id
                            ? "bg-[#4B0082] text-white border-[#4B0082] shadow-xs"
                            : "bg-[#f8f5fb] text-neutral-700 border-neutral-200 hover:border-neutral-300"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Discount Type
                    </label>
                    <select
                      value={discountType}
                      onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FLAT")}
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-3.5 py-2.5 text-xs text-neutral-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    >
                      <option value="PERCENT">Percentage (%)</option>
                      <option value="FLAT">Flat Amount (₹)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Discount Value *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-2.5 text-xs text-neutral-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Max Discount Cap (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={maxDiscount}
                      onChange={(e) => setMaxDiscount(e.target.value)}
                      placeholder="Optional"
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-2.5 text-xs text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Min Order Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={minOrderAmount}
                      onChange={(e) => setMinOrderAmount(e.target.value)}
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-2.5 text-xs text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Valid From
                    </label>
                    <input
                      type="datetime-local"
                      value={validFrom}
                      onChange={(e) => setValidFrom(e.target.value)}
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-3 py-2.5 text-xs text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                      Valid Until (Time Limit)
                    </label>
                    <input
                      type="datetime-local"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                      className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-3 py-2.5 text-xs text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
                    Description
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Flat 20% off on your first order"
                    className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-2.5 text-xs text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="accent-[#4B0082] w-4 h-4 rounded"
                  />
                  <span>Coupon is Active (1 use per customer)</span>
                </label>

                {error && (
                  <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}
              </div>

              {/* Footer */}
              <div className="p-5 bg-[#faf5ff] border-t border-neutral-100 flex items-center justify-end gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-6 py-2.5 rounded-full border border-neutral-300 bg-white text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 rounded-full bg-[#4B0082] text-white text-xs font-bold hover:bg-[#3a0066] transition-colors disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                >
                  {saving && <BowlLoader className="w-4 h-4" />}
                  <span>{editing ? "Update Coupon" : "Create Coupon"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
