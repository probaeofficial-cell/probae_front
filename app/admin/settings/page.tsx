"use client";
import { BowlLoader } from "@/components/admin/BowlLoader";
import React, { useState, useEffect } from "react";
import { TwoFactorSetup } from "@/components/admin/TwoFactorSetup";
import { Header } from "@/components/admin/Header";
import { useAuth } from "@/lib/AuthContext";
import { useRouter } from "next/navigation";
import { Bell, User, Mail, Shield, ToggleLeft, ToggleRight, Check, Database } from "lucide-react";
import { endpoints } from "@/lib/apiService";
import { ProbaeButton } from "@/components/admin/ProbaeButton";
import { LocationPicker } from "@/components/admin/LocationPicker";
import { useInvalidateSettings } from "@/lib/queryHooks";

export default function SettingsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const invalidateSettings = useInvalidateSettings();

  // Notification preferences state (simulated)
  const [emailNotif, setEmailNotif] = useState(true);
  const [stockAlert, setStockAlert] = useState(true);
  const [orderUpdate, setOrderUpdate] = useState(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  // System Configurations state
  const [systemSettings, setSystemSettings] = useState({
    R2_BASE_URL: "",
    AUTO_ASSIGN_DRIVERS: "false",
    KITCHEN_OFF: "false",
    VALIDATE_CHECKOUT_STOCK: "true",
  });
  const [sysSaveStatus, setSysSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  // Delivery pricing config state
  const [deliveryConfig, setDeliveryConfig] = useState({
    KITCHEN_LAT: "", KITCHEN_LNG: "", FREE_DELIVERY_KM: "", DELIVERY_CHARGE_PER_KM: ""
  });
  const [deliverySaveStatus, setDeliverySaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const [recipients, setRecipients] = useState<string[]>([]);
  const [newRecipient, setNewRecipient] = useState('');

  const saveRecipients = async (list: string[]) => {
    await endpoints.settings.updateSystemSettings({ PAYMENT_RECIPIENTS: JSON.stringify(list) });
    await invalidateSettings();
  };
  const addRecipient = () => {
    if (!newRecipient.trim()) return;
    const updated = [...recipients, newRecipient.trim()];
    setRecipients(updated);
    setNewRecipient('');
    saveRecipients(updated);
  };
  const removeRecipient = (i: number) => {
    const updated = recipients.filter((_, idx) => idx !== i);
    setRecipients(updated);
    saveRecipients(updated);
  };

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/admin/login");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    async function fetchSystemSettings() {
      try {
        const data = await endpoints.settings.getSystemSettings() as any;
        if (data && data.R2_BASE_URL !== undefined) {
          setSystemSettings({
            R2_BASE_URL: data.R2_BASE_URL || "",
            AUTO_ASSIGN_DRIVERS: data.AUTO_ASSIGN_DRIVERS || "false",
            KITCHEN_OFF: data.KITCHEN_OFF || "false",
            VALIDATE_CHECKOUT_STOCK: data.VALIDATE_CHECKOUT_STOCK ?? "true",
          });
        }
        setDeliveryConfig({
          KITCHEN_LAT: data.KITCHEN_LAT || "",
          KITCHEN_LNG: data.KITCHEN_LNG || "",
          FREE_DELIVERY_KM: data.FREE_DELIVERY_KM || "",
          DELIVERY_CHARGE_PER_KM: data.DELIVERY_CHARGE_PER_KM || "",
        });
        if (data.PAYMENT_RECIPIENTS) {
          try { setRecipients(JSON.parse(data.PAYMENT_RECIPIENTS)); } catch {}
        }
      } catch (error) {
        console.error("Error fetching system settings:", error);
      }
    }
    if (user) {
      fetchSystemSettings();
    }
  }, [user]);

  const handleSaveSettings = async () => {
    setSaveStatus("saving");
    // Simulate api request
    await new Promise((r) => setTimeout(r, 650));
    setSaveStatus("saved");
    setTimeout(() => setSaveStatus("idle"), 2500);
  };

  const handleSaveSystemSettings = async () => {
    setSysSaveStatus("saving");
    try {
      await endpoints.settings.updateSystemSettings({
        R2_BASE_URL: systemSettings.R2_BASE_URL,
        AUTO_ASSIGN_DRIVERS: systemSettings.AUTO_ASSIGN_DRIVERS,
        KITCHEN_OFF: systemSettings.KITCHEN_OFF,
        VALIDATE_CHECKOUT_STOCK: systemSettings.VALIDATE_CHECKOUT_STOCK,
      });
      await invalidateSettings();
      setSysSaveStatus("saved");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("settings-updated"));
      }
    } catch (error) {
      console.error("Error saving system settings:", error);
      setSysSaveStatus("idle");
      return;
    }
    setTimeout(() => setSysSaveStatus("idle"), 2500);
  };

  const handleSaveDeliveryConfig = async () => {
    setDeliverySaveStatus("saving");
    try {
      await endpoints.settings.updateSystemSettings({
        KITCHEN_LAT: deliveryConfig.KITCHEN_LAT,
        KITCHEN_LNG: deliveryConfig.KITCHEN_LNG,
        FREE_DELIVERY_KM: deliveryConfig.FREE_DELIVERY_KM,
        DELIVERY_CHARGE_PER_KM: deliveryConfig.DELIVERY_CHARGE_PER_KM,
      });
      await invalidateSettings();
      setDeliverySaveStatus("saved");
    } catch (error) {
      console.error("Error saving delivery config:", error);
      setDeliverySaveStatus("idle");
      return;
    }
    setTimeout(() => setDeliverySaveStatus("idle"), 2500);
  };

  if (isLoading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#fafafa]">
        <BowlLoader className="h-8 w-8 text-[#6A0FAD]" />
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 h-full bg-[#fafafa]">
      <div className="p-4 sm:p-8 h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.1)] flex flex-col bg-white overflow-hidden">
        {/* Header Area */}
        <Header />

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto pr-4 scrollbar-thin">
          <div className="max-w-5xl mx-auto w-full">
          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-neutral-800">Settings</h1>
            <p className="text-neutral-500 text-sm mt-1">
              Manage your administrator credentials, notification configurations, and login safety preferences.
            </p>
          </div>

          <div className="space-y-6 pb-12">
            {/* ── Profile Information Card ─────────────────────────── */}
            <div className="bg-white border border-neutral-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-[#6A0FAD] shrink-0">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-neutral-800">Account Profile</h2>
                  <p className="text-sm text-neutral-500 mt-1">
                    Your registered account information details.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-6 pt-4 border-t border-neutral-50">
                <div>
                  <span className="text-xs text-neutral-400 font-semibold uppercase tracking-wider block mb-1">Email Address</span>
                  <div className="flex items-center gap-2 text-neutral-700 font-medium">
                    <Mail className="w-4 h-4 text-neutral-400" />
                    <span>{user.email}</span>
                  </div>
                </div>
                <div>
                  <span className="text-xs text-neutral-400 font-semibold uppercase tracking-wider block mb-1">Access Level Role</span>
                  <div className="flex items-center gap-2 text-neutral-700 font-medium">
                    <Shield className="w-4 h-4 text-neutral-400" />
                    <span className="capitalize">{user.role}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Two-Factor Authentication Setup ────────────────── */}
            <TwoFactorSetup />

            {/* ── System Configurations Card ─────────────────────── */}
            <div className="bg-white border border-neutral-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-[#6A0FAD] shrink-0">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-neutral-800">System Configurations</h2>
                  <p className="text-sm text-neutral-500 mt-1">
                    Manage global environmental variables and cloud storage endpoints.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-neutral-50">
                <div>
                  <label className="block text-xs font-semibold text-neutral-500 mb-1.5 uppercase tracking-wide">
                    Cloudflare R2 Base URL
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={systemSettings.R2_BASE_URL}
                      onChange={(e) =>
                        setSystemSettings({ ...systemSettings, R2_BASE_URL: e.target.value })
                      }
                      className="w-full px-4 py-2.5 rounded-xl border border-neutral-200 focus:outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 text-sm text-neutral-800 transition-all"
                      placeholder="e.g. https://pub-xxxxxx.r2.dev"
                    />
                  </div>
                </div>

                <div className="pt-4 mt-2 border-t border-neutral-100">
                  <label className="block text-sm font-semibold text-neutral-800 mb-1">
                    Auto-Assign Drivers on Dispatch
                  </label>
                  <p className="text-xs text-neutral-500 mb-3">
                    Automatically find and assign an available driver based on the customer's zone when an order is dispatched.
                  </p>
                  <button 
                    onClick={() => setSystemSettings({ ...systemSettings, AUTO_ASSIGN_DRIVERS: systemSettings.AUTO_ASSIGN_DRIVERS === "true" ? "false" : "true" })}
                    className="flex items-center gap-3 bg-neutral-50 px-4 py-3 rounded-xl border border-neutral-200 hover:bg-neutral-100 transition-colors w-full max-w-sm"
                  >
                    {systemSettings.AUTO_ASSIGN_DRIVERS === "true" ? <ToggleRight className="w-6 h-6 text-violet-600" /> : <ToggleLeft className="w-6 h-6 text-neutral-400" />}
                    <span className="text-sm font-bold text-neutral-700">{systemSettings.AUTO_ASSIGN_DRIVERS === "true" ? "Enabled (Auto-Assigns Driver)" : "Disabled (Manual Assignment Only)"}</span>
                  </button>
                </div>

                <div className="pt-4 mt-2 border-t border-neutral-100">
                  <label className="block text-sm font-semibold text-neutral-800 mb-1">
                    Kitchen Operations Status (Kitchen Off Mode)
                  </label>
                  <p className="text-xs text-neutral-500 mb-3">
                    When Kitchen is set to <strong>OFF</strong>, automated daily plan order generation is suspended and a notification banner is displayed on the dashboard.
                  </p>
                  <button 
                    onClick={() => setSystemSettings({ ...systemSettings, KITCHEN_OFF: systemSettings.KITCHEN_OFF === "true" ? "false" : "true" })}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors w-full max-w-sm ${
                      systemSettings.KITCHEN_OFF === "true"
                        ? "bg-rose-50 border-rose-200 text-rose-800 hover:bg-rose-100"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
                    }`}
                  >
                    {systemSettings.KITCHEN_OFF === "true" ? (
                      <ToggleRight className="w-6 h-6 text-rose-600" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-emerald-600" />
                    )}
                    <div className="text-left">
                      <span className="text-sm font-bold block">
                        {systemSettings.KITCHEN_OFF === "true" ? "Kitchen is OFF (Orders Paused)" : "Kitchen is OPEN (Normal Operations)"}
                      </span>
                      <span className="text-[11px] opacity-75">
                        {systemSettings.KITCHEN_OFF === "true" ? "Daily plan orders won't be auto-created" : "Automated daily orders generate as scheduled"}
                      </span>
                    </div>
                  </button>
                </div>

                <div className="pt-4 mt-2 border-t border-neutral-100">
                  <label className="block text-sm font-semibold text-neutral-800 mb-1">
                    Order Checkout Stock Validation
                  </label>
                  <p className="text-xs text-neutral-500 mb-3">
                    When enabled, admin order creation validates and reserves raw material and packaging component stock before checkout. Turn off to bypass component availability checks.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSystemSettings({
                        ...systemSettings,
                        VALIDATE_CHECKOUT_STOCK:
                          systemSettings.VALIDATE_CHECKOUT_STOCK === "true" ? "false" : "true",
                      })
                    }
                    className="flex items-center gap-3 bg-neutral-50 px-4 py-3 rounded-xl border border-neutral-200 hover:bg-neutral-100 transition-colors w-full max-w-sm"
                  >
                    {systemSettings.VALIDATE_CHECKOUT_STOCK === "true" ? (
                      <ToggleRight className="w-6 h-6 text-violet-600" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-neutral-400" />
                    )}
                    <span className="text-sm font-bold text-neutral-700">
                      {systemSettings.VALIDATE_CHECKOUT_STOCK === "true"
                        ? "Enabled (Validate Component Stock)"
                        : "Disabled (Skip Stock Validation)"}
                    </span>
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <div className="flex justify-end mt-6 pt-4 border-t border-neutral-100">
                <ProbaeButton
                  type="button"
                  onClick={handleSaveSystemSettings}
                  disabled={sysSaveStatus === "saving" || sysSaveStatus === "saved"}
                  className="!w-auto px-5 py-2.5 text-sm"
                >
                  {sysSaveStatus === "saving" && (
                    <BowlLoader className="w-4 h-4 mr-2" />
                  )}
                  {sysSaveStatus === "saved" && <Check className="w-4 h-4 mr-2" />}
                  {sysSaveStatus === "saving"
                    ? "Saving..."
                    : sysSaveStatus === "saved"
                    ? "Configurations Saved!"
                    : "Save Configurations"}
                </ProbaeButton>
              </div>
            </div>

            {/* ── Delivery Pricing Config Card ─────────────────────── */}
            <div className="bg-white border border-neutral-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-500 shrink-0">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a2 2 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                </div>
                <div>
                  <h2 className="font-bold text-neutral-800 text-lg">Delivery Pricing</h2>
                  <p className="text-sm text-neutral-500 mt-0.5">
                    Set the kitchen location and per-km delivery charge. Orders within the free radius are not charged.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-6">
                <div className="sm:col-span-2 mb-2">
                  <LocationPicker
                    label="Kitchen Location"
                    latitude={deliveryConfig.KITCHEN_LAT ? parseFloat(deliveryConfig.KITCHEN_LAT) : null}
                    longitude={deliveryConfig.KITCHEN_LNG ? parseFloat(deliveryConfig.KITCHEN_LNG) : null}
                    onChange={(lat, lng) => {
                      setDeliveryConfig(prev => ({
                        ...prev,
                        KITCHEN_LAT: lat ? lat.toString() : "",
                        KITCHEN_LNG: lng ? lng.toString() : ""
                      }));
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Free Delivery Radius (km)</label>
                  <input
                    type="number" step="0.1" min="0" placeholder="e.g. 5"
                    value={deliveryConfig.FREE_DELIVERY_KM}
                    onChange={e => setDeliveryConfig({ ...deliveryConfig, FREE_DELIVERY_KM: e.target.value })}
                    className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400 transition-all"
                  />
                  <p className="text-[11px] text-neutral-400 mt-1">Customers within this radius get free delivery</p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Charge Per km (₹)</label>
                  <input
                    type="number" step="0.5" min="0" placeholder="e.g. 10"
                    value={deliveryConfig.DELIVERY_CHARGE_PER_KM}
                    onChange={e => setDeliveryConfig({ ...deliveryConfig, DELIVERY_CHARGE_PER_KM: e.target.value })}
                    className="w-full border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 text-sm focus:outline-none focus:ring-2 focus:ring-orange-200 focus:border-orange-400 transition-all"
                  />
                  <p className="text-[11px] text-neutral-400 mt-1">Charged for each km beyond the free radius</p>
                </div>
              </div>
              <div className="flex justify-end">
                <ProbaeButton
                  onClick={handleSaveDeliveryConfig}
                  disabled={deliverySaveStatus === "saving" || deliverySaveStatus === "saved"}
                  className="!w-auto px-6"
                >
                  {deliverySaveStatus === "saving" && (
                    <BowlLoader className="w-4 h-4 mr-2" />
                  )}
                  {deliverySaveStatus === "saved" && <Check className="w-4 h-4 mr-2" />}
                  {deliverySaveStatus === "saving" ? "Saving..." : deliverySaveStatus === "saved" ? "Saved!" : "Save Delivery Config"}
                </ProbaeButton>
              </div>
            </div>

            {/* ── Payment Recipients Card ──────────────────── */}
            <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 p-6">
              <h3 className="text-lg font-black text-neutral-900 mb-4">Payment Recipients</h3>
              <p className="text-sm text-neutral-500 mb-4">These names appear in the payment log dropdown when recording customer payments.</p>
              
              {/* Current list */}
              <div className="flex flex-wrap gap-2 mb-4">
                {recipients.map((name, i) => (
                  <span key={i} className="flex items-center gap-1 bg-neutral-100 text-neutral-700 text-sm font-medium px-3 py-1 rounded-full">
                    {name}
                    <button onClick={() => removeRecipient(i)} className="text-neutral-400 hover:text-red-500 ml-1">×</button>
                  </span>
                ))}
                {recipients.length === 0 && <p className="text-sm text-neutral-400">No recipients added yet.</p>}
              </div>
              
              {/* Add new */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Recipient name..."
                  value={newRecipient}
                  onChange={e => setNewRecipient(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && addRecipient()}
                  className="flex-1 border border-neutral-200 rounded-xl px-4 py-2 text-neutral-900 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20"
                />
                <button onClick={addRecipient} className="bg-[#6A0FAD] text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-[#5a0d93] transition-colors">Add</button>
              </div>
            </div>

            {/* ── Notification Preferences Card ──────────────────── */}
            <div className="bg-white border border-neutral-100 rounded-2xl p-6 shadow-sm">
              <div className="flex items-start gap-4 mb-6">
                <div className="w-12 h-12 rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center text-[#6A0FAD] shrink-0">
                  <Bell className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-neutral-800">Notification Preferences</h2>
                  <p className="text-sm text-neutral-500 mt-1">
                    Control which real-time alerts and reports you receive as an administrator.
                  </p>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-neutral-50">
                {/* Email Notifs */}
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-semibold text-neutral-800">Email Notifications</p>
                    <p className="text-xs text-neutral-400 mt-0.5">Receive daily activity summaries and critical alerts.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEmailNotif(!emailNotif)}
                    className="transition-colors duration-200 outline-none rounded-full"
                  >
                    {emailNotif ? (
                      <ToggleRight className="w-12 h-8 text-[#6A0FAD] cursor-pointer" />
                    ) : (
                      <ToggleLeft className="w-12 h-8 text-neutral-300 cursor-pointer" />
                    )}
                  </button>
                </div>

                <div className="h-[1px] bg-neutral-50" />

                {/* Low Stock Notifs */}
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-semibold text-neutral-800">Low Stock Alerts</p>
                    <p className="text-xs text-neutral-400 mt-0.5">Alerts when inventory level of any item drops below threshold limit.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStockAlert(!stockAlert)}
                    className="transition-colors duration-200 outline-none rounded-full"
                  >
                    {stockAlert ? (
                      <ToggleRight className="w-12 h-8 text-[#6A0FAD] cursor-pointer" />
                    ) : (
                      <ToggleLeft className="w-12 h-8 text-neutral-300 cursor-pointer" />
                    )}
                  </button>
                </div>

                <div className="h-[1px] bg-neutral-50" />

                {/* Order Updates */}
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="text-sm font-semibold text-neutral-800">Order Updates</p>
                    <p className="text-xs text-neutral-400 mt-0.5">Alerts when a new order is received or dispatched.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOrderUpdate(!orderUpdate)}
                    className="transition-colors duration-200 outline-none rounded-full"
                  >
                    {orderUpdate ? (
                      <ToggleRight className="w-12 h-8 text-[#6A0FAD] cursor-pointer" />
                    ) : (
                      <ToggleLeft className="w-12 h-8 text-neutral-300 cursor-pointer" />
                    )}
                  </button>
                </div>
              </div>

              {/* Action Button */}
              <div className="flex justify-end mt-6 pt-4 border-t border-neutral-100">
                <ProbaeButton
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={saveStatus === "saving" || saveStatus === "saved"}
                  className="!w-auto px-5 py-2.5 text-sm"
                >
                  {saveStatus === "saving" && (
                    <BowlLoader className="w-4 h-4 mr-2" />
                  )}
                  {saveStatus === "saved" && <Check className="w-4 h-4 mr-2" />}
                  {saveStatus === "saving" ? "Saving..." : saveStatus === "saved" ? "Preferences Saved!" : "Save Preferences"}
                </ProbaeButton>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
}
