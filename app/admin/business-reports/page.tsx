"use client";

import { useEffect, useState } from "react";
import { Download, FileSpreadsheet, Lock, RefreshCw } from "lucide-react";
import { Header } from "@/components/admin/Header";
import { Breadcrumbs } from "@/components/admin/Breadcrumbs";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { endpoints } from "@/lib/apiService";
import { useAuth } from "@/lib/AuthContext";

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function BusinessReportsPage() {
  const { isAdmin, isLoading: authLoading } = useAuth();
  const [months, setMonths] = useState<number>(6);
  const [loading, setLoading] = useState<boolean>(true);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<any>(null);

  const loadSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await endpoints.businessReports.summary(months);
      setSummary(data);
    } catch (err: any) {
      const msg =
        typeof err?.detail === "string"
          ? err.detail
          : err?.message || "Failed to load business data summary";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && isAdmin) {
      loadSummary();
    } else if (!authLoading) {
      setLoading(false);
    }
  }, [authLoading, isAdmin, months]);

  const handleDownloadZip = async () => {
    setDownloadingKey("ALL_ZIP");
    try {
      const blob = await endpoints.businessReports.downloadAllZip(months);
      triggerBlobDownload(blob, `probae_business_data_${months}m.zip`);
    } catch (err: any) {
      const msg = typeof err?.detail === "string" ? err.detail : err?.message || "Failed to download ZIP bundle";
      alert(msg);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadSingle = async (fileKey: string) => {
    setDownloadingKey(fileKey);
    try {
      const blob = await endpoints.businessReports.downloadFile(fileKey, months);
      triggerBlobDownload(blob, fileKey);
    } catch (err: any) {
      const msg = typeof err?.detail === "string" ? err.detail : err?.message || `Failed to download ${fileKey}`;
      alert(msg);
    } finally {
      setDownloadingKey(null);
    }
  };

  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <BowlLoader className="w-8 h-8 text-[#6A0FAD]" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
        <div className="p-8 h-full rounded-tl-3xl bg-white flex flex-col items-center justify-center text-center">
          <Lock className="w-12 h-12 text-neutral-400 mb-3" />
          <h1 className="text-xl font-black text-neutral-900">Admin Access Only</h1>
          <p className="text-sm text-neutral-500 mt-1">
            This standalone export tool is restricted to administrator accounts.
          </p>
        </div>
      </div>
    );
  }

  const kpis = summary?.kpis || {};
  const reports: { file: string; title: string; desc: string }[] = summary?.reports || [];
  const untrackedItems: string[] = summary?.untracked_items || [];

  return (
    <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
      <div className="p-4 sm:p-8 h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.05)] flex flex-col bg-white overflow-hidden">
        <Header />
        <Breadcrumbs segments={["Admin", "Business Data Export"]} />

        <div className="mt-4 flex-1 overflow-y-auto space-y-6 pr-1">
          {/* Header & Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-neutral-50 border border-neutral-200 rounded-2xl p-5">
            <div>
              <h1 className="text-2xl font-black text-neutral-900 tracking-tight">
                Business Data Export
              </h1>
              <p className="text-sm text-neutral-500 mt-1">
                Anonymized CSV exports (Customer 1, Customer 2 + ULID — no names, phone numbers, or emails).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={months}
                onChange={(e) => setMonths(Number(e.target.value))}
                className="px-3.5 py-2.5 bg-white border border-neutral-300 rounded-xl text-sm font-bold text-neutral-800 outline-none focus:ring-2 focus:ring-[#6A0FAD]"
              >
                <option value={3}>Last 3 Months</option>
                <option value={6}>Last 6 Months</option>
                <option value={12}>Last 12 Months</option>
              </select>

              <button
                type="button"
                onClick={loadSummary}
                disabled={loading}
                className="p-2.5 bg-white border border-neutral-300 rounded-xl text-neutral-700 hover:bg-neutral-100 transition-colors cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>

              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={downloadingKey !== null || loading}
                className="px-5 py-2.5 bg-[#6A0FAD] text-white text-sm font-bold rounded-xl flex items-center gap-2 hover:bg-[#5A0A9D] transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                {downloadingKey === "ALL_ZIP" ? "Preparing ZIP..." : "Download All (.ZIP)"}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-sm font-medium text-rose-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="py-16 flex justify-center">
              <BowlLoader className="w-8 h-8 text-[#6A0FAD]" />
            </div>
          ) : (
            <>
              {/* Quick KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: "Orders (30d)", value: kpis.orders_30d ?? 0 },
                  { label: "Revenue (30d)", value: `₹${Number(kpis.revenue_30d || 0).toLocaleString("en-IN")}` },
                  { label: "Total Buyers", value: kpis.total_buyers_in_period ?? 0 },
                  { label: "Repeat Buyers", value: kpis.repeat_buyers ?? 0 },
                  { label: "First-Time", value: kpis.first_time_buyers ?? 0 },
                  { label: "Active Bowls", value: kpis.active_bowls ?? 0 },
                ].map((card) => (
                  <div key={card.label} className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4">
                    <p className="text-xs font-bold text-neutral-500 uppercase">{card.label}</p>
                    <p className="text-xl font-black text-neutral-900 mt-1">{card.value}</p>
                  </div>
                ))}
              </div>

              {/* Simple Report List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reports.map((rep) => (
                  <div
                    key={rep.file}
                    className="flex items-center justify-between gap-4 p-4 bg-neutral-50 border border-neutral-200 rounded-2xl"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <FileSpreadsheet className="w-5 h-5 text-[#6A0FAD] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <h3 className="text-sm font-black text-neutral-900">{rep.title}</h3>
                        <p className="text-xs text-neutral-500 mt-0.5">{rep.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDownloadSingle(rep.file)}
                      disabled={downloadingKey !== null}
                      className="px-3.5 py-2 bg-white border border-neutral-300 rounded-xl text-xs font-bold text-neutral-800 hover:bg-neutral-100 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {downloadingKey === rep.file ? "..." : "Download CSV"}
                    </button>
                  </div>
                ))}
              </div>

              {/* Short Untracked Note */}
              {untrackedItems.length > 0 && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-5">
                  <h2 className="text-sm font-black text-neutral-800 mb-2">
                    Not Tracked in Database (marked &ldquo;Not tracked&rdquo; in exports)
                  </h2>
                  <ul className="list-disc pl-5 text-xs text-neutral-600 space-y-1">
                    {untrackedItems.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
