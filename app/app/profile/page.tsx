"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Bug,
  Camera,
  CheckCircle2,
  Heart,
  HelpCircle,
  LocateFixed,
  MapPin,
  Pencil,
  Plus,
  SlidersHorizontal,
  Tag,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { AddressBookModal, SavedLocationItem } from "@/components/app/AddressBookModal";
import { CalorieSplitBar, MealSlider } from "@/components/onboarding";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { DEFAULT_BOWL_IMAGE } from "@/components/app/RevolverBowlCarousel";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { useWishlist } from "@/lib/wishlistStore";
import { useCart, roundTo9 } from "@/lib/cartStore";
import { customerEndpoints } from "@/lib/customerApiService";
import { triggerHaptic } from "@/lib/haptics";

function WavyLines({ color = "#F47835" }: { color?: string }) {
  return (
    <svg width="68" height="12" viewBox="0 0 68 12" fill="none" className="mx-auto mt-1">
      <path
        d="M2 3.5C6.5 0.8 10.5 0.8 15 3.5C19.5 6.2 23.5 6.2 28 3.5C32.5 0.8 36.5 0.8 41 3.5C45.5 6.2 49.5 6.2 54 3.5C58.5 0.8 62.5 0.8 66 3.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M2 8.5C6.5 5.8 10.5 5.8 15 8.5C19.5 11.2 23.5 11.2 28 8.5C32.5 5.8 36.5 5.8 41 8.5C45.5 11.2 49.5 11.2 54 8.5C58.5 5.8 62.5 5.8 66 8.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function CustomerProfilePage() {
  const { token, profile, phone, onboardingCompleted, logout, refresh } = useCustomerSession();
  const { items: wishlistItems, count: wishlistCount, toggle: toggleWishlist } = useWishlist();
  const { addBowl } = useCart();

  const [mode, setMode] = useState<"view" | "edit">("view");
  const [expandedPanel, setExpandedPanel] = useState<
    "wishlist" | "addresses" | "coupons" | "faqs" | null
  >(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocationItem[]>([]);
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<SavedLocationItem | null>(null);
  const [pinningLocId, setPinningLocId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    customerEndpoints
      .getCustomerLocations(token)
      .then((res: any) => {
        if (Array.isArray(res?.locations)) {
          setSavedLocations(res.locations);
        }
      })
      .catch(() => {});
    customerEndpoints
      .getAvailableCustomerCoupons(token)
      .then((res: any) => {
        if (Array.isArray(res?.coupons)) {
          setAvailableCoupons(res.coupons);
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (!profile?.ulid) {
      setAvatarUrl(null);
      return;
    }
    try {
      localStorage.removeItem("probae_profile_avatar_v1");
      setAvatarUrl(localStorage.getItem(`probae_profile_avatar_v1_${profile.ulid}`));
    } catch {
      setAvatarUrl(null);
    }
  }, [profile?.ulid]);

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        try {
          if (profile?.ulid) {
            localStorage.setItem(`probae_profile_avatar_v1_${profile.ulid}`, dataUrl);
            window.dispatchEvent(new CustomEvent("probae-avatar-changed"));
          }
        } catch {}
        setAvatarUrl(dataUrl);
        triggerHaptic("success");
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  // Editable fields populated from onboarded profile
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState<number>(25);
  const [gender, setGender] = useState("male");
  const [heightCm, setHeightCm] = useState<number>(170);
  const [weightKg, setWeightKg] = useState<number>(75);
  const [heightUnit, setHeightUnit] = useState<"cm" | "ft">("cm");
  const [weightUnit, setWeightUnit] = useState<"kg" | "lb">("kg");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [goal, setGoal] = useState("Fat Loss");
  const [activityLevel, setActivityLevel] = useState("Moderately Active");
  const [mealSlots, setMealSlots] = useState<string[]>(["breakfast", "lunch", "dinner"]);
  const [calorieSplit, setCalorieSplit] = useState<Record<string, number>>({
    breakfast: 30,
    lunch: 40,
    dinner: 30,
  });
  const [customTargetKcal, setCustomTargetKcal] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState("");

  const isDummyEmail = (val?: string | null) => {
    if (!val) return true;
    const lower = val.toLowerCase().trim();
    return (
      !lower ||
      lower.endsWith("@probae.in") ||
      lower.endsWith("@customer.probae.in") ||
      lower.endsWith("@probae.local") ||
      lower.startsWith("customer_")
    );
  };

  const hasActivePlan = String(profile?.subscription_status || "").toUpperCase() === "ACTIVE";

  const syncFromProfile = () => {
    const rawName = profile?.name || "";
    setFullName(rawName && !rawName.startsWith("Customer ") ? rawName : "");
    setAge(Number(profile?.age || 25));
    setGender(String(profile?.sex || "male").toLowerCase());
    setHeightCm(Number(profile?.height || 170));
    setWeightKg(Number(profile?.weight || 75));
    setEmail(isDummyEmail(profile?.email) ? "" : profile?.email || "");
    setAddress(profile?.address || "");
    const pCp = profile?.calorie_profile || {};
    setGoal(profile?.goal || "Fat Loss");
    setActivityLevel(profile?.activity_level || "Moderately Active");
    const resolvedSlots =
      Array.isArray(pCp.mealSlots) && pCp.mealSlots.length > 0
        ? pCp.mealSlots
        : ["breakfast", "lunch", "dinner"];
    setMealSlots(resolvedSlots);
    if (pCp.calorieSplit && typeof pCp.calorieSplit === "object") {
      setCalorieSplit(pCp.calorieSplit);
    } else {
      const even = Math.floor(100 / resolvedSlots.length);
      const nextSplit: Record<string, number> = {};
      resolvedSlots.forEach((s: string, i: number) => {
        nextSplit[s] = i === 0 ? 100 - even * (resolvedSlots.length - 1) : even;
      });
      setCalorieSplit(nextSplit);
    }
    const tgt = Number(pCp.probaeTarget || pCp.total || 0);
    setCustomTargetKcal(tgt > 0 ? String(Math.round(tgt)) : "");
  };

  useEffect(() => {
    syncFromProfile();
  }, [profile]);

  const displayName =
    (profile?.name && !profile.name.startsWith("Customer ") ? profile.name : "") ||
    (phone ? `Member ${phone.slice(-4)}` : "Probae Member");

  const cp = profile?.calorie_profile || {};
  const dailyTotal = Number(cp.total || 0);
  const probaeTarget = Number(cp.probaeTarget || dailyTotal || 0);
  const maxAllowedCalories = Math.max(400, Math.round(dailyTotal || probaeTarget || 2000));

  const handleConfirmChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setSaveFeedback("");
    triggerHaptic("impact");

    try {
      if (!onboardingCompleted) {
        await customerEndpoints.updateCustomerBasicProfile(
          {
            name: fullName.trim() || displayName,
            email: email.trim() || undefined,
          },
          token
        );
        await refresh();
        triggerHaptic("success");
        setMode("view");
        return;
      }

      const parsedTarget = Number(customTargetKcal);
      if (
        !hasActivePlan &&
        customTargetKcal.trim() !== "" &&
        (Number.isNaN(parsedTarget) || parsedTarget < 400 || parsedTarget > maxAllowedCalories)
      ) {
        setSaveFeedback(
          `Calorie target must be between 400 and ${maxAllowedCalories} kcal based on your profile.`
        );
        setSaving(false);
        return;
      }

      await customerEndpoints.saveCustomerOnboardingProfile(
        {
          name: fullName.trim() || displayName,
          email: email.trim() || undefined,
          sex: gender || "male",
          age: Math.max(12, Math.min(110, Number(age) || 25)),
          height: Math.max(80, Math.min(260, Number(heightCm) || 170)),
          weight: Math.max(25, Math.min(300, Number(weightKg) || 75)),
          activity_level: hasActivePlan
            ? profile?.activity_level || "Moderately Active"
            : activityLevel,
          goal: hasActivePlan ? profile?.goal || "Fat Loss" : goal,
          meal_frequency: hasActivePlan
            ? Number(cp.mealFrequency || 3)
            : Math.max(1, mealSlots.length),
          meal_slots: hasActivePlan
            ? Array.isArray(cp.mealSlots)
              ? cp.mealSlots
              : ["breakfast", "lunch", "dinner"]
            : mealSlots,
          calorie_split: hasActivePlan ? cp.calorieSplit || undefined : calorieSplit,
          probae_target: hasActivePlan
            ? probaeTarget || undefined
            : parsedTarget >= 400 && parsedTarget <= maxAllowedCalories
            ? Math.round(parsedTarget)
            : undefined,
        },
        token
      );
      await refresh();
      window.dispatchEvent(new CustomEvent("customer-auth-changed"));
      triggerHaptic("success");
      setSaveFeedback("Profile updated!");
      setMode("view");
    } catch {
      triggerHaptic("error");
      setSaveFeedback("Could not update profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <CustomerAppShell
      headerContent={
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">My Profile</h1>
          <p className="text-white/80 text-xs sm:text-sm">
            {onboardingCompleted
              ? "Synced with your nutrition calibration"
              : "Complete onboarding to personalize your nutrition"}
          </p>
        </div>
      }
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarSelected}
        className="hidden"
      />
      <AnimatePresence mode="wait">
        {mode === "view" ? (
          /* ── PROFILE OVERVIEW VIEW ──────────────────────────────────── */
          <motion.div
            key="profile-view"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-xl mx-auto pt-8 sm:pt-10 space-y-5"
          >
            {/* Purple & White Hero Profile Card */}
            <div className="bg-white rounded-[28px] shadow-[0_14px_36px_rgba(0,0,0,0.09)] overflow-hidden border border-purple-100">
              <div className="bg-[#6C0EAD] pt-6 pb-16 px-6 text-center relative">
                <h2 className="text-xl font-black text-white">Profile</h2>
                <WavyLines color="#F47835" />

                {/* Curved White Bottom Arc */}
                <div className="absolute -bottom-1 inset-x-0 h-10 bg-white rounded-t-[100%]" />
              </div>

              <div className="px-6 pb-6 -mt-14 relative z-10 flex flex-col items-center text-center">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-24 h-24 rounded-full bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] border-4 border-white shadow-lg flex items-center justify-center text-3xl font-black text-[#6C0EAD] overflow-hidden cursor-pointer group"
                    title="Tap to change profile photo"
                  >
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                    ) : (
                      displayName.charAt(0).toUpperCase()
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("selection");
                      fileInputRef.current?.click();
                    }}
                    className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#F47835] text-white flex items-center justify-center shadow-md border-2 border-white cursor-pointer hover:scale-105 transition"
                    aria-label="Change profile photo"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>

                <h3 className="text-xl font-black text-neutral-900 mt-3">{displayName}</h3>

                <div className="mt-2 px-4 py-1.5 rounded-xl bg-[#F47835] text-white text-center shadow-xs">
                  <p className="text-[9px] font-medium opacity-90">
                    Curious about Healthy Food habits
                  </p>
                  <p className="text-xs font-extrabold tracking-wider">
                    {phone ? `+91 ${phone}` : "Probae Member"}
                  </p>
                </div>

                {onboardingCompleted && (
                  <div className="mt-4 w-full grid grid-cols-3 gap-2 bg-[#F8F6FC] rounded-2xl p-3 border border-purple-100 text-center">
                    <div>
                      <p className="text-xs font-black text-[#6C0EAD]">{dailyTotal} kcal</p>
                      <p className="text-[9px] text-neutral-500">Daily Goal</p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-[#41A64E]">{probaeTarget} kcal</p>
                      <p className="text-[9px] text-neutral-500">Probae Target</p>
                    </div>
                    <div>
                      <p className="text-xs font-black text-neutral-900 truncate">
                        {profile?.goal || "Balanced"}
                      </p>
                      <p className="text-[9px] text-neutral-500">Goal</p>
                    </div>
                  </div>
                )}

                {saveFeedback && (
                  <p className="mt-3 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {saveFeedback}
                  </p>
                )}
              </div>
            </div>

            {/* Action Menu List */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  setMode("edit");
                }}
                className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left cursor-pointer transition"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                  <UserIcon className="w-4 h-4 text-[#6C0EAD]" />
                  Manage Profile
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </button>

              {!onboardingCompleted && (
                <Link
                  href="/profile-setup"
                  className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left transition"
                >
                  <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                    <SlidersHorizontal className="w-4 h-4 text-[#6C0EAD]" />
                    Customise my experience
                  </span>
                  <ArrowRight className="w-4 h-4 text-neutral-400" />
                </Link>
              )}

              <button
                type="button"
                onClick={() =>
                  setExpandedPanel((p) => (p === "wishlist" ? null : "wishlist"))
                }
                className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left cursor-pointer transition"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                  <Heart className="w-4 h-4 text-[#F47835] fill-[#F47835]" />
                  <span>Liked Bowls &amp; Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-50 text-[#F47835] text-[10px] font-black">
                      {wishlistCount}
                    </span>
                  )}
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </button>

              {expandedPanel === "wishlist" && (
                <div className="bg-white rounded-2xl p-3.5 border border-orange-100 space-y-2.5">
                  <div className="flex justify-end">
                    <Link
                      href="/app/wishlist"
                      className="text-[11px] font-extrabold text-[#6C0EAD] hover:underline"
                    >
                      Open Full Wishlist →
                    </Link>
                  </div>
                  {wishlistItems.length === 0 ? (
                    <p className="text-xs text-neutral-500 text-center py-2">
                      No liked bowls yet. Tap the heart icon on any bowl to save it here!
                    </p>
                  ) : (
                    wishlistItems.map((w) => (
                      <div
                        key={w.ulid}
                        className="flex items-center justify-between gap-3 p-2 rounded-xl bg-gray-50/70 border border-gray-100"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative w-11 h-11 rounded-full overflow-hidden border border-gray-200 bg-white shrink-0">
                            <Image
                              src={w.image_url || DEFAULT_BOWL_IMAGE}
                              alt={w.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-neutral-900 truncate">
                              {w.name}
                            </p>
                            <p className="text-[10px] text-neutral-500">
                              ₹{roundTo9(w.price)} • {w.calories || 320} kcal
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("impact");
                              addBowl(
                                {
                                  ulid: w.ulid,
                                  name: w.name,
                                  price: w.price,
                                  image_url: w.image_url,
                                  macros: { calories: w.calories },
                                },
                                1,
                                onboardingCompleted ? "customized" : "standard"
                              );
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[#41A64E] text-white text-[10px] font-bold cursor-pointer"
                          >
                            + Add
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("selection");
                              toggleWishlist(w);
                            }}
                            className="w-7 h-7 rounded-lg bg-orange-50 text-[#F47835] flex items-center justify-center cursor-pointer"
                            aria-label="Remove from wishlist"
                          >
                            <Heart className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() =>
                  setExpandedPanel((p) => (p === "addresses" ? null : "addresses"))
                }
                className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left cursor-pointer transition"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                  <MapPin className="w-4 h-4 text-[#6C0EAD]" />
                  <span>Saved Addresses</span>
                  {savedLocations.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-black">
                      {savedLocations.length}
                    </span>
                  )}
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </button>

              {expandedPanel === "addresses" && (
                <div className="bg-white rounded-2xl p-4 border border-purple-100 text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-neutral-500">
                      Organize addresses by type ({savedLocations.length}/10 saved)
                    </p>
                    <button
                      type="button"
                      disabled={savedLocations.length >= 10}
                      onClick={() => {
                        setEditingLocation(null);
                        setAddressModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#6C0EAD] hover:bg-[#580B8E] disabled:bg-gray-300 disabled:cursor-not-allowed text-white text-[11px] font-extrabold cursor-pointer transition shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{savedLocations.length >= 10 ? "Limit Reached (10)" : "Add Address"}</span>
                    </button>
                  </div>

                  {savedLocations.length === 0 ? (
                    <p className="text-neutral-500 text-center py-3">
                      No saved addresses yet. Tap <strong>Add Address</strong> to save your first location.
                    </p>
                  ) : (
                    Object.entries(
                      savedLocations.reduce<Record<string, SavedLocationItem[]>>((acc, loc) => {
                        const key = loc.label || "Others";
                        if (!acc[key]) acc[key] = [];
                        acc[key].push(loc);
                        return acc;
                      }, {})
                    ).map(([typeLabel, list]) => (
                      <div key={typeLabel} className="space-y-2">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-black uppercase tracking-wider">
                            {typeLabel}
                          </span>
                          <span className="text-[10px] font-bold text-neutral-400">
                            ({list.length})
                          </span>
                        </div>
                        {list.map((loc) => (
                          <div
                            key={loc.id}
                            className="rounded-xl border border-gray-100 bg-gray-50/70 p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-bold text-neutral-800 leading-snug">
                                  {loc.full_address || loc.address_line}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  {loc.is_default && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#41A64E] text-[10px] font-extrabold">
                                      Default
                                    </span>
                                  )}
                                  {loc.latitude != null && loc.longitude != null ? (
                                    <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-bold">
                                      GPS: {Number(loc.latitude).toFixed(4)}, {Number(loc.longitude).toFixed(4)}
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={pinningLocId === loc.id}
                                      onClick={() => {
                                        if (!navigator.geolocation || !token) return;
                                        setPinningLocId(loc.id);
                                        navigator.geolocation.getCurrentPosition(
                                          async (pos) => {
                                            try {
                                              const res = await customerEndpoints.saveCustomerLocation(
                                                {
                                                  id: loc.id !== "default" ? loc.id : undefined,
                                                  label: loc.label || "Home",
                                                  address_line: loc.address_line || loc.full_address || "",
                                                  city: loc.city || "",
                                                  zone: loc.zone || "",
                                                  pincode: loc.pincode || "",
                                                  latitude: Number(pos.coords.latitude.toFixed(6)),
                                                  longitude: Number(pos.coords.longitude.toFixed(6)),
                                                  is_default: Boolean(loc.is_default),
                                                },
                                                token
                                              );
                                              if (Array.isArray(res?.locations)) {
                                                setSavedLocations(res.locations);
                                              }
                                              triggerHaptic("success");
                                            } finally {
                                              setPinningLocId(null);
                                            }
                                          },
                                          () => setPinningLocId(null),
                                          { enableHighAccuracy: true, timeout: 8000 }
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 text-[10px] font-bold text-[#6C0EAD] hover:underline cursor-pointer"
                                    >
                                      <LocateFixed className="w-3 h-3" />
                                      <span>
                                        {pinningLocId === loc.id ? "Pinning..." : "Pin Current Location"}
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingLocation(loc);
                                    setAddressModalOpen(true);
                                  }}
                                  aria-label="Edit address"
                                  className="p-1.5 rounded-lg bg-white border border-gray-200 text-neutral-600 hover:text-[#6C0EAD] cursor-pointer"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                {loc.id !== "default" && token && (
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      try {
                                        const res = await customerEndpoints.deleteCustomerLocation(loc.id, token);
                                        if (Array.isArray(res?.locations)) {
                                          setSavedLocations(res.locations);
                                        }
                                      } catch {}
                                    }}
                                    aria-label="Delete address"
                                    className="p-1.5 rounded-lg bg-white border border-gray-200 text-neutral-500 hover:text-red-600 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Highlighted Coupons Ticket Row */}
              <button
                type="button"
                onClick={() => setExpandedPanel((p) => (p === "coupons" ? null : "coupons"))}
                className="w-full rounded-2xl px-4 py-3.5 shadow-xs flex items-center justify-between text-left cursor-pointer transition bg-gradient-to-r from-white via-[#FEF3C7] to-[#FDBA74] border border-amber-200/70"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-900">
                  <Tag className="w-4 h-4 text-[#F47835]" />
                  Coupons
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-700" />
              </button>

              {expandedPanel === "coupons" && (
                <div className="bg-amber-50/70 rounded-2xl p-4 border border-amber-200 text-xs space-y-2">
                  {availableCoupons.length === 0 ? (
                    <p className="text-neutral-600 font-semibold">
                      No active coupons available for you right now.
                    </p>
                  ) : (
                    availableCoupons.map((c) => (
                      <div
                        key={c.ulid}
                        className="bg-white rounded-xl p-2.5 border border-amber-100 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-extrabold text-neutral-900">
                            {c.code} —{" "}
                            <span className="text-[#F47835]">
                              {c.discount_type === "PERCENT"
                                ? `${c.discount_value}% OFF`
                                : `₹${c.discount_value} OFF`}
                            </span>
                          </p>
                          {c.description && (
                            <p className="text-[11px] text-neutral-500">{c.description}</p>
                          )}
                          {c.valid_until && (
                            <p className="text-[10px] text-neutral-400 mt-0.5">
                              Valid until {new Date(c.valid_until).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#41A64E] text-[10px] font-bold shrink-0">
                          1 Use
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => setExpandedPanel((p) => (p === "faqs" ? null : "faqs"))}
                className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left cursor-pointer transition"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                  <HelpCircle className="w-4 h-4 text-[#6C0EAD]" />
                  FAQ&apos;s
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </button>

              {expandedPanel === "faqs" && (
                <div className="bg-white rounded-2xl p-4 border border-gray-100 text-xs text-neutral-600 space-y-2">
                  <p>
                    <strong className="text-neutral-900">How are my bowls customized?</strong>{" "}
                    Portions scale automatically to match your onboarding calorie & macro profile.
                  </p>
                  <p>
                    <strong className="text-neutral-900">Can I update my goal later?</strong>{" "}
                    Yes, use <em>Customise my experience</em> anytime.
                  </p>
                </div>
              )}

              <a
                href="mailto:support@probae.in?subject=Probae%20App%20Feedback"
                className="w-full bg-white hover:bg-gray-50 rounded-2xl px-4 py-3.5 border border-gray-100 shadow-xs flex items-center justify-between text-left transition"
              >
                <span className="inline-flex items-center gap-3 text-sm font-bold text-neutral-800">
                  <Bug className="w-4 h-4 text-[#6C0EAD]" />
                  Report a bug
                </span>
                <ArrowRight className="w-4 h-4 text-neutral-400" />
              </a>
            </div>

            {/* Footer Auth Actions */}
            <div className="pt-2 space-y-1.5 px-1">
              <Link
                href="/login"
                className="block text-xs font-extrabold text-[#6C0EAD] hover:underline"
              >
                Switch to a different profile
              </Link>
              <button
                type="button"
                onClick={logout}
                className="block text-xs font-extrabold text-[#F47835] hover:underline cursor-pointer"
              >
                Log out
              </button>
            </div>
          </motion.div>
        ) : (
          /* ── EDIT PROFILE VIEW ──────────────────────────────────────── */
          <motion.form
            key="profile-edit"
            onSubmit={handleConfirmChanges}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="max-w-xl mx-auto pt-8 sm:pt-10"
          >
            <div className="bg-[#FDF8EC] rounded-[28px] overflow-hidden shadow-[0_14px_36px_rgba(0,0,0,0.09)] border border-amber-100">
              {/* Yellow Top Header */}
              <div className="bg-[#FAD038] pt-5 pb-12 px-5 relative">
                <button
                  type="button"
                  onClick={() => setMode("view")}
                  className="w-8 h-8 rounded-full bg-white/80 text-[#6C0EAD] flex items-center justify-center shadow-xs cursor-pointer"
                  aria-label="Back to profile"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>

              {/* Centered Edit Profile Card */}
              <div className="px-5 pb-6 -mt-12 relative z-10 space-y-4">
                <div className="bg-white rounded-3xl p-5 shadow-md text-center max-w-[260px] mx-auto">
                  <h2 className="text-lg font-black text-[#6C0EAD] mb-3">Edit Profile</h2>
                  <div className="relative w-20 h-20 mx-auto">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-20 h-20 rounded-full bg-gradient-to-br from-[#EDE9FE] to-[#DDD6FE] border-4 border-white shadow-md flex items-center justify-center text-2xl font-black text-[#6C0EAD] overflow-hidden cursor-pointer"
                    >
                      {avatarUrl ? (
                        <img
                          src={avatarUrl}
                          alt={fullName || displayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        (fullName || displayName).charAt(0).toUpperCase()
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-[#F47835] text-white flex items-center justify-center shadow border-2 border-white cursor-pointer"
                      aria-label="Upload avatar"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Your full name"
                      className="w-full bg-white rounded-xl border border-neutral-300 px-3.5 py-2.5 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                    />
                  </div>

                  {onboardingCompleted && (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                        Age
                      </label>
                      <input
                        type="number"
                        min={12}
                        max={110}
                        value={age}
                        onChange={(e) => setAge(Number(e.target.value))}
                        className="w-full bg-white rounded-xl border border-neutral-300 px-3.5 py-2.5 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                        Gender
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full bg-white rounded-xl border border-neutral-300 px-3 py-2.5 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                        Height ({heightUnit})
                      </label>
                      <div className="bg-white rounded-xl border border-neutral-300 px-2.5 py-1.5 flex items-center justify-between gap-1">
                        <input
                          type="number"
                          value={
                            heightUnit === "cm"
                              ? heightCm
                              : Number((heightCm / 30.48).toFixed(1))
                          }
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setHeightCm(
                              heightUnit === "cm" ? v : Math.round(v * 30.48)
                            );
                          }}
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none"
                        />
                        <div className="flex bg-orange-50 rounded-md p-0.5 shrink-0">
                          {(["cm", "ft"] as const).map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => setHeightUnit(u)}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                                heightUnit === u
                                  ? "bg-[#F47835] text-white"
                                  : "text-[#F47835]"
                              }`}
                            >
                              {u}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                        Weight ({weightUnit})
                      </label>
                      <div className="bg-white rounded-xl border border-neutral-300 px-2.5 py-1.5 flex items-center justify-between gap-1">
                        <input
                          type="number"
                          value={
                            weightUnit === "kg"
                              ? weightKg
                              : Math.round(weightKg * 2.20462)
                          }
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setWeightKg(
                              weightUnit === "kg" ? v : Math.round(v / 2.20462)
                            );
                          }}
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none"
                        />
                        <div className="flex bg-orange-50 rounded-md p-0.5 shrink-0">
                          {(["kg", "lb"] as const).map((u) => (
                            <button
                              key={u}
                              type="button"
                              onClick={() => setWeightUnit(u)}
                              className={`px-1.5 py-0.5 rounded text-[9px] font-bold cursor-pointer ${
                                weightUnit === u
                                  ? "bg-[#F47835] text-white"
                                  : "text-[#F47835]"
                              }`}
                            >
                              {u}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  </>
                  )}

                  <div>
                    <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                      Email ID
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your real email (e.g. you@example.com)"
                      className="w-full bg-white rounded-xl border border-neutral-300 px-3.5 py-2.5 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                    />
                  </div>

                  {/* Calorie & Meal Preferences (Onboarded users only; locked if active plan) */}
                  {onboardingCompleted && (
                    <>
                      <div className="pt-2 border-t border-purple-100 space-y-3">
                        <p className="text-[11px] font-extrabold text-[#6C0EAD] uppercase tracking-wider">
                          Calorie &amp; Meal Preferences
                        </p>

                        {hasActivePlan ? (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1">
                            <p className="font-extrabold">Active Meal Plan in Progress</p>
                            <p className="text-[11px] leading-relaxed">
                              You currently have an active plan. You can update your calorie &amp; meal preferences after this plan ends, or connect with our team to end your current plan and set up a new one.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                                  Goal
                                </label>
                                <select
                                  value={goal}
                                  onChange={(e) => setGoal(e.target.value)}
                                  className="w-full bg-white rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                                >
                                  <option value="Fat Loss">Fat Loss</option>
                                  <option value="Maintenance">Maintenance</option>
                                  <option value="Muscle Gain">Muscle Gain</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-bold text-[#6C0EAD] mb-1">
                                  Activity Level
                                </label>
                                <select
                                  value={activityLevel}
                                  onChange={(e) => setActivityLevel(e.target.value)}
                                  className="w-full bg-white rounded-xl border border-neutral-300 px-3 py-2 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                                >
                                  <option value="Sedentary">Sedentary</option>
                                  <option value="Lightly Active">Lightly Active</option>
                                  <option value="Moderately Active">Moderately Active</option>
                                  <option value="Very Active">Very Active</option>
                                </select>
                              </div>
                            </div>

                            {/* Validated Daily Calorie Target Slider + Presets */}
                            <div className="bg-white rounded-2xl border border-purple-100 p-3.5 space-y-3">
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-bold text-[#6C0EAD] uppercase tracking-wider">
                                  Daily Calorie Target
                                </label>
                                <span className="text-sm font-black text-[#6C0EAD] tabular-nums">
                                  {Math.min(
                                    maxAllowedCalories,
                                    Math.max(400, Number(customTargetKcal) || probaeTarget || 1700)
                                  )}{" "}
                                  kcal
                                </span>
                              </div>
                              <input
                                type="range"
                                min={400}
                                max={maxAllowedCalories}
                                step={1}
                                value={Math.min(
                                  maxAllowedCalories,
                                  Math.max(400, Number(customTargetKcal) || probaeTarget || 1700)
                                )}
                                onChange={(e) => {
                                  triggerHaptic("digit");
                                  setCustomTargetKcal(e.target.value);
                                }}
                                className="w-full accent-[#6C0EAD] cursor-pointer"
                              />
                              <div className="grid grid-cols-3 gap-2">
                                {[
                                  { label: "50%", pct: 0.5 },
                                  { label: "75%", pct: 0.75 },
                                  { label: "100% Full", pct: 1 },
                                ].map((preset) => {
                                  const baseRef = dailyTotal || probaeTarget || 2000;
                                  const presetKcal =
                                    preset.pct === 1
                                      ? maxAllowedCalories
                                      : Math.min(
                                          maxAllowedCalories,
                                          Math.max(400, Math.round((baseRef * preset.pct) / 50) * 50)
                                        );
                                  const curVal = Number(customTargetKcal) || probaeTarget || 1700;
                                  const isSelected = Math.abs(curVal - presetKcal) <= 25;
                                  return (
                                    <button
                                      key={preset.label}
                                      type="button"
                                      onClick={() => {
                                        triggerHaptic("selection");
                                        setCustomTargetKcal(String(presetKcal));
                                      }}
                                      className={`py-1.5 px-2 rounded-xl text-[10px] font-extrabold border transition cursor-pointer ${
                                        isSelected
                                          ? "bg-[#6C0EAD] text-white border-[#6C0EAD] shadow-xs"
                                          : "bg-gray-50 text-neutral-700 border-gray-200 hover:bg-purple-50"
                                      }`}
                                    >
                                      {preset.label} ({presetKcal})
                                    </button>
                                  );
                                })}
                              </div>
                              <p className="text-[10px] text-neutral-400">
                                Allowed range: 400 – {maxAllowedCalories} kcal
                              </p>
                            </div>

                            {/* Onboarding MealSlider Design */}
                            <div>
                              <label className="block text-[10px] font-bold text-[#6C0EAD] mb-2">
                                Meal Frequency &amp; Slots
                              </label>
                              <div className="bg-white rounded-2xl border border-purple-100 p-3">
                                <MealSlider
                                  value={mealSlots.length}
                                  selectedSlots={mealSlots}
                                  onChange={(_count, slots) => {
                                    setMealSlots(slots);
                                    const even = Math.floor(100 / slots.length);
                                    const splitMap: Record<string, number> = {};
                                    slots.forEach((s, i) => {
                                      splitMap[s] = i === 0 ? 100 - even * (slots.length - 1) : even;
                                    });
                                    setCalorieSplit(splitMap);
                                  }}
                                />
                              </div>
                            </div>

                            {/* Calories Per Meal Slot */}
                            <div>
                              <label className="block text-[10px] font-bold text-[#6C0EAD] mb-2">
                                Calories Per Meal Slot
                              </label>
                              <div className="bg-white rounded-2xl border border-purple-100 p-3">
                                <CalorieSplitBar
                                  slots={mealSlots}
                                  totalCalories={Math.min(
                                    maxAllowedCalories,
                                    Math.max(400, Number(customTargetKcal) || probaeTarget || 1700)
                                  )}
                                  split={calorieSplit}
                                  onChange={setCalorieSplit}
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {saveFeedback && (
                  <p className="text-xs font-bold text-red-600 text-center">{saveFeedback}</p>
                )}

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      syncFromProfile();
                      setMode("view");
                    }}
                    className="py-3 rounded-xl bg-[#F47835] hover:bg-[#e06524] text-white text-xs font-extrabold shadow-sm cursor-pointer transition"
                  >
                    Discard Changes
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="py-3 rounded-xl bg-[#6C0EAD] hover:bg-[#5B0B94] text-white text-xs font-extrabold shadow-sm cursor-pointer transition flex items-center justify-center"
                  >
                    {saving ? <BowlLoader className="w-4 h-4 text-white" /> : "Confirm Changes"}
                  </button>
                </div>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
      <AddressBookModal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        token={token}
        initialLocation={editingLocation}
        onSaved={(_saved, all) => {
          setSavedLocations(all);
          refresh();
        }}
      />
    </CustomerAppShell>
  );
}
