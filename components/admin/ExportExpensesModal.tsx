"use client";

import React, { useEffect, useState } from "react";
import { Download, X, Calendar, FileSpreadsheet, AlertCircle } from "lucide-react";
import { endpoints } from "@/lib/apiService";
import { ProbaeButton } from "@/components/admin/ProbaeButton";
import { BowlLoader } from "@/components/admin/BowlLoader";
import AsyncExpenseCategorySelect from "@/components/admin/AsyncExpenseCategorySelect";
import { ExpenseFilters, EMPTY_EXPENSE_FILTERS } from "@/components/admin/ExpenseFiltersModal";

interface ExportExpensesModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialFilters: ExpenseFilters;
  paymentRecipients: string[];
}

type DatePreset = "this_month" | "last_month" | "last_7_days" | "all_time" | "custom";

const toLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function getPresetDates(preset: DatePreset): { date_from: string; date_to: string } {
  const today = new Date();
  if (preset === "this_month") {
    return {
      date_from: toLocalDate(new Date(today.getFullYear(), today.getMonth(), 1)),
      date_to: toLocalDate(new Date(today.getFullYear(), today.getMonth() + 1, 0)),
    };
  }
  if (preset === "last_month") {
    return {
      date_from: toLocalDate(new Date(today.getFullYear(), today.getMonth() - 1, 1)),
      date_to: toLocalDate(new Date(today.getFullYear(), today.getMonth(), 0)),
    };
  }
  if (preset === "last_7_days") {
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    return {
      date_from: toLocalDate(start),
      date_to: toLocalDate(today),
    };
  }
  return { date_from: "", date_to: "" };
}

export function ExportExpensesModal({
  isOpen,
  onClose,
  initialFilters,
  paymentRecipients,
}: ExportExpensesModalProps) {
  const [preset, setPreset] = useState<DatePreset>("this_month");
  const [filters, setFilters] = useState<ExpenseFilters>(initialFilters);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg("");
    const thisMonth = getPresetDates("this_month");
    if (
      initialFilters.date_from === thisMonth.date_from &&
      initialFilters.date_to === thisMonth.date_to
    ) {
      setPreset("this_month");
      setFilters(initialFilters);
    } else if (initialFilters.date_from || initialFilters.date_to) {
      setPreset("custom");
      setFilters(initialFilters);
    } else {
      setPreset("this_month");
      setFilters({ ...EMPTY_EXPENSE_FILTERS, ...thisMonth });
    }
  }, [isOpen, initialFilters]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isExporting) onClose();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, isExporting, onClose]);

  if (!isOpen) return null;

  const handlePresetClick = (nextPreset: DatePreset) => {
    setPreset(nextPreset);
    setErrorMsg("");
    if (nextPreset !== "custom") {
      const range = getPresetDates(nextPreset);
      setFilters((prev) => ({ ...prev, ...range }));
    }
  };

  const validationError =
    filters.date_from && filters.date_to && filters.date_from > filters.date_to
      ? "Start date must be on or before end date."
      : filters.min_amount &&
        filters.max_amount &&
        Number(filters.min_amount) > Number(filters.max_amount)
      ? "Minimum amount cannot exceed maximum amount."
      : "";

  const handleDownloadExcel = async () => {
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setIsExporting(true);
    setErrorMsg("");
    try {
      const blob = await endpoints.expenses.exportExcel({
        category_ulid: filters.category_ulid || undefined,
        date_from: filters.date_from || undefined,
        date_to: filters.date_to || undefined,
        min_amount: filters.min_amount === "" ? undefined : Number(filters.min_amount),
        max_amount: filters.max_amount === "" ? undefined : Number(filters.max_amount),
        sent_from: filters.sent_from || undefined,
        recorded_by: filters.recorded_by.trim() || undefined,
        search: filters.search.trim() || undefined,
      });

      const rangeSuffix =
        filters.date_from && filters.date_to
          ? `${filters.date_from}_to_${filters.date_to}`
          : filters.date_from
          ? `from_${filters.date_from}`
          : filters.date_to
          ? `until_${filters.date_to}`
          : "all";

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `probae-expenses-${rangeSuffix}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to export expenses. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl border border-neutral-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-neutral-900">Export Expenses to Excel</h2>
              <p className="text-xs text-neutral-500">Choose a date range and optional filters to download instantly.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isExporting}
            className="p-2 rounded-full hover:bg-neutral-100 text-neutral-500 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Date Presets */}
        <div className="mb-5">
          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">
            Date Range Preset
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "this_month", label: "This Month" },
              { id: "last_month", label: "Last Month" },
              { id: "last_7_days", label: "Last 7 Days" },
              { id: "all_time", label: "All Time" },
              { id: "custom", label: "Custom Dates" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handlePresetClick(item.id as DatePreset)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  preset === item.id
                    ? "bg-[#6A0FAD] text-white border-[#6A0FAD]"
                    : "bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom / Active Date Range Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              From Date
            </label>
            <div className="relative">
              <input
                type="date"
                value={filters.date_from}
                onChange={(e) => {
                  setPreset("custom");
                  setFilters((prev) => ({ ...prev, date_from: e.target.value }));
                }}
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              To Date
            </label>
            <div className="relative">
              <input
                type="date"
                value={filters.date_to}
                onChange={(e) => {
                  setPreset("custom");
                  setFilters((prev) => ({ ...prev, date_to: e.target.value }));
                }}
                className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
              />
            </div>
          </div>
        </div>

        {/* Category & Sent From */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              Category (Optional)
            </label>
            <AsyncExpenseCategorySelect
              value={filters.category_ulid}
              onChange={(ulid) => setFilters((prev) => ({ ...prev, category_ulid: ulid }))}
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              Sent From (Optional)
            </label>
            <select
              value={filters.sent_from}
              onChange={(e) => setFilters((prev) => ({ ...prev, sent_from: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
            >
              <option value="">All Senders</option>
              {paymentRecipients.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Amount Range & Search */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              Min Amount (₹)
            </label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={filters.min_amount}
              onChange={(e) => setFilters((prev) => ({ ...prev, min_amount: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
              Max Amount (₹)
            </label>
            <input
              type="number"
              min="0"
              placeholder="No limit"
              value={filters.max_amount}
              onChange={(e) => setFilters((prev) => ({ ...prev, max_amount: e.target.value }))}
              className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
            />
          </div>
        </div>

        <div className="mb-5">
          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1.5">
            Search Notes / Recorded By (Optional)
          </label>
          <input
            type="text"
            placeholder="Keyword in notes, sender, or staff name..."
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
            className="w-full px-3.5 py-2.5 bg-neutral-50 border border-neutral-200 rounded-xl text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
          />
        </div>

        {(validationError || errorMsg) && (
          <div className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{validationError || errorMsg}</span>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-neutral-100">
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-bold text-sm transition cursor-pointer"
          >
            Cancel
          </button>
          <ProbaeButton
            type="button"
            disabled={isExporting || !!validationError}
            onClick={handleDownloadExcel}
            className="!w-auto px-6 py-2.5 flex items-center gap-2 text-sm"
          >
            {isExporting ? (
              <>
                <BowlLoader className="w-4 h-4" />
                <span>Exporting...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>OK & Download Excel</span>
              </>
            )}
          </ProbaeButton>
        </div>
      </div>
    </div>
  );
}
