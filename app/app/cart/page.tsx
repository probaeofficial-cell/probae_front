"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, animate, motion, PanInfo, useMotionValue, useTransform } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  ChevronsRight,
  Clock,
  CreditCard,
  FileText,
  Home,
  Landmark,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Salad,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { AddressBookModal } from "@/components/app/AddressBookModal";
import { DEFAULT_BOWL_IMAGE } from "@/components/app/RevolverBowlCarousel";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { customerEndpoints } from "@/lib/customerApiService";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { CartItem, useCart } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

function getSlotColor(slot?: string): string {
  const s = (slot || "").toLowerCase();
  if (s.includes("break")) return "#FAD038";
  if (s.includes("snack")) return "#55C443";
  if (s.includes("din")) return "#7E3AF2";
  return "#F47835";
}

function getTomorrowISTDateStr(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function checkOrderWindow(settings: Record<string, string>) {
  if (String(settings.KITCHEN_OFF || "").trim().toLowerCase() === "true") {
    return {
      isOpen: false,
      label: "Kitchen Closed",
      message: "The kitchen is currently closed for new pre-orders.",
    };
  }
  const startStr = (settings.ORDER_WINDOW_START || "").trim();
  const endStr = (settings.ORDER_WINDOW_END || "").trim();
  if (!startStr || !endStr) {
    return { isOpen: true, label: "Pre-orders Open", message: "" };
  }
  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) {
    return { isOpen: true, label: "Pre-orders Open", message: "" };
  }
  const now = new Date();
  const istParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  })
    .format(now)
    .split(":")
    .map(Number);
  const curMins = (istParts[0] || 0) * 60 + (istParts[1] || 0);
  const startMins = sh * 60 + sm;
  const endMins = eh * 60 + em;
  const isOpen =
    startMins <= endMins
      ? curMins >= startMins && curMins <= endMins
      : curMins >= startMins || curMins <= endMins;
  return {
    isOpen,
    label: `Order Window: ${startStr} – ${endStr}`,
    message: isOpen
      ? ""
      : `Orders are only accepted between ${startStr} and ${endStr}.`,
  };
}

function SwipeableCartItem({
  item,
  onUpdateQty,
  onRequestRemove,
}: {
  item: CartItem;
  onUpdateQty: (ulid: string, qty: number) => void;
  onRequestRemove: (item: CartItem) => void;
}) {
  const slotColor = getSlotColor(item.meal_slot);
  const isYellow = slotColor === "#FAD038";

  const handleDragEnd = (_e: any, info: PanInfo) => {
    if (info.offset.x < -110) {
      triggerHaptic("warning");
      onRequestRemove(item);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -80, height: 0 }}
      transition={{ duration: 0.22 }}
      className="relative overflow-hidden rounded-2xl"
    >
      {/* Revealed Trash Action Behind Card */}
      <div className="absolute inset-y-0 right-0 w-20 flex items-center justify-end pr-1">
        <button
          type="button"
          onClick={() => {
            triggerHaptic("warning");
            onRequestRemove(item);
          }}
          className="w-14 h-full rounded-2xl bg-[#F47835] hover:bg-[#e06524] text-white flex items-center justify-center shadow-inner cursor-pointer"
          aria-label={`Remove ${item.name}`}
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>

      {/* Draggable Foreground Card */}
      <motion.div
        drag="x"
        dragConstraints={{ left: -72, right: 0 }}
        dragElastic={0.15}
        onDragEnd={handleDragEnd}
        className="relative z-10 bg-white rounded-2xl border border-gray-100 shadow-xs p-3 flex items-center gap-3 cursor-grab active:cursor-grabbing"
      >
        {/* Bowl Image inside Slot-Colored Ring */}
        <div
          style={{ borderColor: slotColor }}
          className="relative w-16 h-16 rounded-full border-2 overflow-hidden bg-white shrink-0 shadow-xs"
        >
          <Image
            src={item.image_url || DEFAULT_BOWL_IMAGE}
            alt={item.name}
            fill
            className="object-cover"
          />
        </div>

        {/* Middle Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span
              style={{ backgroundColor: slotColor }}
              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${
                isYellow ? "text-neutral-900" : "text-white"
              }`}
            >
              {item.meal_slot || "Lunch"}
            </span>
            <span className="text-[11px] font-bold text-neutral-400">
              {(item.calories || 320) * item.quantity} kcal
            </span>
          </div>

          <p className="text-sm font-black text-neutral-900 truncate mt-1">{item.name}</p>
          <div className="text-[10px] text-neutral-400 leading-tight mt-0.5 space-y-0.5">
            <p>• {item.portion_type === "customized" ? "Customized Portion" : "Standard Portion"}</p>
            <p>• Fresh Chef Dressing</p>
          </div>

          <div className="flex items-center justify-between mt-2">
            <span className="text-sm font-black text-neutral-900">
              ₹{item.price * item.quantity}/-
            </span>

            {/* Slot-Colored Stepper */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  if (item.quantity <= 1) {
                    triggerHaptic("warning");
                    onRequestRemove(item);
                  } else {
                    onUpdateQty(item.bowl_ulid, item.quantity - 1);
                  }
                }}
                className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span
                style={{ backgroundColor: slotColor }}
                className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-black ${
                  isYellow ? "text-neutral-900" : "text-white"
                }`}
              >
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => onUpdateQty(item.bowl_ulid, item.quantity + 1)}
                className="w-6 h-6 rounded-md border border-gray-200 bg-white flex items-center justify-center text-gray-600 hover:bg-gray-50 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function AppCartPage() {
  const router = useRouter();
  const { items, totalCount, totalAmount, updateQty, clear } = useCart();
  const { token, profile, onboardingCompleted, logout } = useCustomerSession();

  const [step, setStep] = useState<"cart" | "checkout">("cart");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [zone, setZone] = useState("");
  const [pincode, setPincode] = useState("");
  const [addressLabel, setAddressLabel] = useState<"Home" | "Office" | "Others">("Home");
  const [setDefaultAddress, setSetDefaultAddress] = useState(true);
  const tomorrowStr = useMemo(() => getTomorrowISTDateStr(), []);
  const [targetDate, setTargetDate] = useState(() => getTomorrowISTDateStr());
  const [sysSettings, setSysSettings] = useState<Record<string, string>>({});
  const [savedLocations, setSavedLocations] = useState<any[]>([]);
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(null);
  const [pinnedCoords, setPinnedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [paymentChoice, setPaymentChoice] = useState<"UPI" | "CARD" | "NETBANKING" | "COD">("UPI");
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountAmount: number;
    label: string;
  } | null>(null);
  const [availableCoupons, setAvailableCoupons] = useState<any[]>([]);
  const [validatingPromo, setValidatingPromo] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [paymentStage, setPaymentStage] = useState<"idle" | "awaiting" | "confirming">("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [orderResult, setOrderResult] = useState<any | null>(null);
  const [confirmedAddress, setConfirmedAddress] = useState<{ label: string; text: string }>({
    label: "Home",
    text: "",
  });
  const [redirectSeconds, setRedirectSeconds] = useState(5);
  const [confirmTarget, setConfirmTarget] = useState<
    { type: "item"; item: CartItem } | { type: "clear" } | null
  >(null);
  const sliderTrackRef = useRef<HTMLDivElement>(null);
  const [maxSlideX, setMaxSlideX] = useState(240);
  const slideX = useMotionValue(0);
  const slideFillWidth = useTransform(slideX, (v) => Math.max(0, v + 48));
  const slideTextOpacity = useTransform(slideX, [0, Math.max(80, maxSlideX * 0.55)], [1, 0]);

  useEffect(() => {
    const updateWidth = () => {
      if (sliderTrackRef.current) {
        // track width - horizontal padding (12px) - thumb width (44px)
        const next = Math.max(120, sliderTrackRef.current.clientWidth - 56);
        setMaxSlideX(next);
      }
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [step, items.length]);

  useEffect(() => {
    if (!isSubmitting && !orderResult) {
      animate(slideX, 0, { type: "spring", stiffness: 320, damping: 28 });
    }
  }, [isSubmitting, orderResult, slideX]);

  useEffect(() => {
    customerEndpoints
      .getSystemSettings()
      .then((res) => {
        if (res && typeof res === "object") {
          setSysSettings(res);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) return;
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
    if (!token) return;
    customerEndpoints
      .getCustomerLocations(token)
      .then((res: any) => {
        const locs: any[] = res?.locations || [];
        setSavedLocations(locs);
        const def = locs.find((l) => l.is_default) || locs[0];
        if (def && !addressLine) {
          setSelectedLocationId(def.id);
          setAddressLine(def.address_line || def.full_address || "");
          setCity(def.city || "");
          setZone(def.zone || "");
          setPincode(def.pincode || "");
          if (def.label === "Home" || def.label === "Office" || def.label === "Others") {
            setAddressLabel(def.label);
          }
          if (def.latitude != null && def.longitude != null) {
            setPinnedCoords({ lat: Number(def.latitude), lng: Number(def.longitude) });
          }
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    if (profile?.name && !profile.name.startsWith("Customer ") && !fullName) {
      setFullName(profile.name);
    }
    if (profile?.email && !email) {
      setEmail(profile.email);
    }
    if (profile?.address && !addressLine && savedLocations.length === 0) {
      setAddressLine(profile.address);
    }
  }, [profile, fullName, email, addressLine, savedLocations.length]);

  const cp = profile?.calorie_profile || {};
  const targetKcal = Number(cp.total || cp.probaeTarget || 1700);
  const targetProtein = Number(cp.protein || 120);
  const targetCarbs = Number(cp.carbs || 80);
  const targetFiber = Number(cp.fiber || 60);
  const targetFat = Number(cp.fat || 12);

  const cartMacros = useMemo(() => {
    return items.reduce(
      (acc, item) => ({
        calories: acc.calories + (item.calories || 320) * item.quantity,
        protein: acc.protein + (item.protein || 0) * item.quantity,
        carbs: acc.carbs + (item.carbs || 0) * item.quantity,
        fiber: acc.fiber + Math.round((item.carbs || 0) * 0.25) * item.quantity,
        fat: acc.fat + (item.fat || 0) * item.quantity,
      }),
      { calories: 0, protein: 0, carbs: 0, fiber: 0, fat: 0 }
    );
  }, [items]);

  const distinctMealSlots = useMemo(() => {
    const seen = new Map<string, string>();
    items.forEach((i) => {
      const raw = (i.meal_slot || "Lunch").trim();
      const key = raw.toLowerCase();
      if (!seen.has(key)) seen.set(key, raw);
    });
    return Array.from(seen.values());
  }, [items]);

  const hasMultipleMealSlots = distinctMealSlots.length > 1;

  const handleKeepOnlySlot = (slotToKeep: string) => {
    const targetKey = slotToKeep.trim().toLowerCase();
    items.forEach((i) => {
      if ((i.meal_slot || "Lunch").trim().toLowerCase() !== targetKey) {
        updateQty(i.bowl_ulid, 0);
      }
    });
    setErrorMsg("");
    triggerHaptic("impact");
  };

  const orderWindowStatus = useMemo(() => checkOrderWindow(sysSettings), [sysSettings]);

  const distanceKm = useMemo(() => {
    if (!pinnedCoords) return null;
    const kLat = Number(sysSettings.KITCHEN_LAT || 0);
    const kLng = Number(sysSettings.KITCHEN_LNG || 0);
    if (!kLat || !kLng) return null;
    return haversineKm(kLat, kLng, pinnedCoords.lat, pinnedCoords.lng);
  }, [pinnedCoords, sysSettings]);

  const deliveryCharge = useMemo(() => {
    if (totalAmount <= 0 || distanceKm === null) return 0;
    const freeKm = Number(sysSettings.FREE_DELIVERY_KM || 0);
    const perKm = Number(sysSettings.DELIVERY_CHARGE_PER_KM || 0);
    if (perKm <= 0) return 0;
    const billable = Math.max(0, distanceKm - freeKm);
    return Math.round(billable * perKm * 100) / 100;
  }, [totalAmount, distanceKm, sysSettings]);

  const promoDiscount = appliedPromo ? appliedPromo.discountAmount : 0;
  const grandTotal = Math.max(0, totalAmount + deliveryCharge - promoDiscount);

  const handleApplyPromo = async (overrideCode?: string) => {
    const code = (overrideCode ?? promoInput).trim().toUpperCase();
    if (!code || !token || validatingPromo) return;
    setValidatingPromo(true);
    setErrorMsg("");
    try {
      const res = await customerEndpoints.validateCustomerCoupon(code, totalAmount, token);
      if (res?.valid && res?.coupon) {
        const c = res.coupon;
        const label =
          c.discount_type === "PERCENT"
            ? `${c.discount_value}% OFF`
            : `₹${c.discount_value} OFF`;
        setPromoInput(c.code);
        setAppliedPromo({
          code: c.code,
          discountAmount: Number(res.discount_amount || 0),
          label,
        });
        triggerHaptic("success");
      }
    } catch (err: any) {
      setAppliedPromo(null);
      setErrorMsg(err?.message || "Invalid or expired coupon code.");
      triggerHaptic("error");
    } finally {
      setValidatingPromo(false);
    }
  };

  useEffect(() => {
    if (!orderResult) return;
    setRedirectSeconds(5);
    const interval = setInterval(() => {
      setRedirectSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [orderResult]);

  useEffect(() => {
    if (orderResult && redirectSeconds === 0) {
      router.push("/app/orders");
    }
  }, [orderResult, redirectSeconds, router]);

  const handleConfirmOrder = async () => {
    if (items.length === 0 || !token || isSubmitting) return;
    if (hasMultipleMealSlots) {
      setErrorMsg(
        `One order can only include bowls from a single meal slot (${distinctMealSlots.join(", ")}). Please keep one meal slot to proceed.`
      );
      triggerHaptic("error");
      return;
    }
    if (!orderWindowStatus.isOpen) {
      setErrorMsg(orderWindowStatus.message || "Orders are currently outside the order window.");
      return;
    }
    if (!targetDate || targetDate < tomorrowStr) {
      setErrorMsg("Only scheduled pre-orders for tomorrow or later dates are accepted.");
      return;
    }

    const fullAddressParts = [
      addressLine.trim(),
      city.trim(),
      zone.trim(),
      pincode.trim(),
    ].filter(Boolean);
    const composedAddress = fullAddressParts.join(", ");

    setIsSubmitting(true);
    setPaymentStage("awaiting");
    setErrorMsg("");
    triggerHaptic("impact");

    const apiPaymentMethod: "UPI" | "CARD" | "COD" =
      paymentChoice === "NETBANKING" ? "CARD" : paymentChoice;

    try {
      // Brief awaiting payment approval animation before confirming order
      await new Promise((resolve) => setTimeout(resolve, 1100));
      setPaymentStage("confirming");

      const res = await customerEndpoints.createDirectOrder(
        {
          items: items.map((i) => ({
            bowl_ulid: i.bowl_ulid,
            quantity: i.quantity,
            meal_slot: i.meal_slot,
            scaling_strategy: i.scaling_strategy || (i.portion_type === "customized" ? "PROFILE_SCALED" : "STANDARD"),
            target_calories: i.target_calories,
          })),
          target_date: targetDate,
          delivery_address: composedAddress || undefined,
          latitude: pinnedCoords?.lat,
          longitude: pinnedCoords?.lng,
          location_id: selectedLocationId || undefined,
          save_location: setDefaultAddress && Boolean(composedAddress),
          location_label: addressLabel,
          coupon_code: appliedPromo?.code,
          payment_method: apiPaymentMethod,
        },
        token
      );
      setConfirmedAddress({
        label: addressLabel,
        text: composedAddress || profile?.address || "Your saved delivery address",
      });
      clear();
      setOrderResult(res);
      triggerHaptic("success");
    } catch (err: any) {
      triggerHaptic("error");
      if (err?.status === 401) {
        setErrorMsg("Your session expired. Redirecting to login...");
        logout();
        router.replace("/login?redirect=/app/cart");
      } else {
        setErrorMsg(err?.message || "Could not place your order. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
      setPaymentStage("idle");
    }
  };

  return (
    <CustomerAppShell
      hideBottomNav={step === "checkout" || Boolean(orderResult)}
      headerContent={
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {orderResult ? "Order Confirmed" : step === "checkout" ? "Checkout" : "Your Cart"}
          </h1>
          <p className="text-white/80 text-xs sm:text-sm">
            {orderResult
              ? "Your fresh bowls are on the way"
              : `${totalCount} ${totalCount === 1 ? "item" : "items"} selected`}
          </p>
        </div>
      }
    >
      {orderResult ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="bg-white rounded-[32px] overflow-hidden shadow-2xl border border-gray-100 max-w-md mx-auto mt-2"
        >
          {/* Green Hero Top with Wavy Lines & Curved Bottom Arc */}
          <div className="relative bg-[#41A64E] text-white pt-7 pb-14 px-6 text-center overflow-hidden">
            {/* Subtle Wavy Background Lines */}
            <svg
              className="absolute inset-x-0 bottom-10 w-full h-36 opacity-15 pointer-events-none"
              viewBox="0 0 400 120"
              preserveAspectRatio="none"
            >
              <path d="M0 30 Q 40 10, 80 30 T 160 30 T 240 30 T 320 30 T 400 30" fill="none" stroke="white" strokeWidth="6" />
              <path d="M0 55 Q 40 35, 80 55 T 160 55 T 240 55 T 320 55 T 400 55" fill="none" stroke="white" strokeWidth="6" />
              <path d="M0 80 Q 40 60, 80 80 T 160 80 T 240 80 T 320 80 T 400 80" fill="none" stroke="white" strokeWidth="6" />
            </svg>

            {/* Probae Logo */}
            <div className="relative z-10 flex justify-center mb-5">
              <img
                src="/images/logos/probae-logo-white.svg"
                alt="Probae"
                className="h-7 w-auto object-contain"
              />
            </div>

            {/* White Scalloped Seal with Checkmark */}
            <motion.div
              initial={{ scale: 0.5, rotate: -15 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
              className="relative z-10 w-16 h-16 mx-auto mb-3 flex items-center justify-center"
            >
              <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-md">
                <path
                  d="M50 3 L60 11 L73 8 L78 20 L91 23 L90 36 L98 46 L91 58 L95 70 L84 77 L82 90 L69 90 L60 98 L48 92 L36 98 L28 89 L15 90 L13 77 L3 69 L8 57 L2 46 L10 36 L9 23 L22 20 L27 8 L40 11 Z"
                  fill="white"
                />
              </svg>
              <Check className="w-7 h-7 text-[#41A64E] stroke-[3.5] absolute" />
            </motion.div>

            <h2 className="relative z-10 text-2xl font-black tracking-tight text-white">
              {Array.isArray(orderResult.orders) && orderResult.orders.length > 1
                ? `${orderResult.orders.length} Orders Placed!`
                : "Order Placed!"}
            </h2>
            <p className="relative z-10 text-xs font-semibold text-white/85 mt-1 px-2">
              {Array.isArray(orderResult.orders) && orderResult.orders.length > 1
                ? orderResult.orders
                    .map((o: any) => `${o.meal_slot}: ${o.order_number}`)
                    .join(" • ")
                : `Order ${orderResult.order_number}`}
            </p>

            {/* White Curved Bottom Arc */}
            <svg
              className="absolute bottom-0 inset-x-0 w-full h-10 text-white"
              viewBox="0 0 400 40"
              preserveAspectRatio="none"
            >
              <path d="M0,0 Q200,45 400,0 L400,40 L0,40 Z" fill="currentColor" />
            </svg>
          </div>

          {/* Probae Paper Bag + Popping Salad & Festive Ribbons */}
          <div className="relative -mt-20 flex flex-col items-center px-6">
            <div className="relative w-52 h-48 flex items-end justify-center">
              {/* Festive Curly Ribbons */}
              <motion.svg
                initial={{ opacity: 0, y: 16, scale: 0.8 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.15, duration: 0.45 }}
                viewBox="0 0 220 120"
                className="absolute -top-4 inset-x-0 w-full h-28 pointer-events-none z-0"
              >
                <path d="M35 85 C15 70, 22 48, 45 58 C62 65, 58 82, 42 75 C28 69, 44 45, 70 55" fill="none" stroke="#F47835" strokeWidth="5.5" strokeLinecap="round" />
                <path d="M90 75 C75 45, 105 32, 95 16 C88 5, 72 18, 86 30 C98 40, 112 22, 100 5" fill="none" stroke="#FAD038" strokeWidth="5.5" strokeLinecap="round" />
                <path d="M135 72 C145 45, 122 35, 134 20 C142 10, 158 22, 145 36 C135 47, 152 55, 165 34" fill="none" stroke="#6C0EAD" strokeWidth="5.5" strokeLinecap="round" />
                <path d="M172 82 C175 62, 195 58, 202 68 C208 77, 192 84, 188 72 C185 62, 200 50, 212 56" fill="none" stroke="#FAD038" strokeWidth="5" strokeLinecap="round" />
              </motion.svg>

              {/* Salad Ingredients Peeking Out */}
              <motion.div
                initial={{ y: 18, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.1, type: "spring", stiffness: 220, damping: 18 }}
                className="absolute bottom-20 w-36 h-24 z-10 flex items-end justify-center overflow-hidden"
              >
                <img
                  src="/images/salad-bowl-transparent.png"
                  alt="Fresh Probae Bowl"
                  className="w-36 h-36 object-contain translate-y-6 drop-shadow-sm"
                />
              </motion.div>

              {/* Kraft Paper Bag */}
              <motion.div
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="relative z-20 w-44 h-28 rounded-b-xl rounded-t-sm bg-gradient-to-b from-[#D2A16E] to-[#B98552] shadow-[0_10px_24px_rgba(0,0,0,0.16)] flex flex-col items-center justify-between pt-2 pb-3 px-3 border-t-2 border-[#E2B98B]"
              >
                {/* Bag Handle */}
                <div className="w-12 h-5 border-b-[3px] border-x-[2px] border-[#9A683B] rounded-b-full opacity-75" />
                {/* Probae Mark on Bag */}
                <div className="w-full flex justify-end pr-1">
                  <span className="text-white/95 font-black italic text-xs tracking-tight">
                    probae
                  </span>
                </div>
              </motion.div>
            </div>
          </div>

          {/* Delivery Details & Redirect CTA */}
          <div className="px-7 pt-5 pb-7 text-left">
            <p className="text-xs font-extrabold text-neutral-900">Arriving Soon to</p>
            <p className="text-sm font-black text-[#6C0EAD] mt-0.5">
              {confirmedAddress.label},
            </p>
            <p className="text-xs font-medium text-neutral-500 leading-relaxed mt-0.5 line-clamp-2">
              {confirmedAddress.text}
            </p>

            {/* Orange Redirecting CTA */}
            <div className="mt-5 w-full rounded-2xl bg-[#F47835] p-1.5 pl-4 flex items-center justify-between gap-2 shadow-lg shadow-orange-500/20">
              <div className="text-white leading-tight">
                <p className="text-[11px] font-semibold text-white/90">Redirecting to</p>
                <p className="text-xs font-extrabold">in {redirectSeconds} secs</p>
              </div>
              <Link
                href="/app/orders"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/25 hover:bg-white/35 text-white text-xs font-extrabold transition shrink-0"
              >
                <FileText className="w-4 h-4" />
                <span>Orders Page</span>
              </Link>
            </div>
          </div>
        </motion.div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-[28px] p-10 shadow-lg border border-gray-100 text-center max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#6C0EAD] flex items-center justify-center mx-auto mb-4">
            <ShoppingBag className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-black text-gray-900 mb-1">Your cart is empty</h2>
          <p className="text-xs text-gray-500 mb-5">
            Explore our fresh bowls and drop your favorites into the bag.
          </p>
          <Link
            href="/app/menu"
            className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#6C0EAD] text-white text-xs font-extrabold shadow-md"
          >
            Browse Menu
          </Link>
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {step === "cart" ? (
            /* ── STEP 1: CART VIEW (Matches Ref Left Screen) ──────────────── */
            <motion.div
              key="cart-step"
              initial={{ opacity: 0, x: -16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -16 }}
              transition={{ duration: 0.22 }}
              className="max-w-2xl mx-auto pt-10 sm:pt-12"
            >
              {/* Top Header Row */}
              <div className="flex items-center justify-between mb-4">
                <Link
                  href="/app/menu"
                  className="w-9 h-9 rounded-full border-2 border-[#F47835] text-[#F47835] bg-white flex items-center justify-center shadow-xs hover:scale-105 transition"
                  aria-label="Back to menu"
                >
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <h2 className="text-xl font-black text-neutral-900">Cart</h2>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("warning");
                    setConfirmTarget({ type: "clear" });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F47835] hover:bg-[#e06524] text-white text-[11px] font-bold shadow-xs cursor-pointer transition"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear Cart</span>
                </button>
              </div>

              {/* White Cart Container */}
              <div className="bg-white rounded-[28px] border border-gray-200/80 shadow-[0_8px_28px_rgba(0,0,0,0.05)] p-3.5 sm:p-5 min-h-[190px] sm:min-h-[280px] flex flex-col justify-between">
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {items.map((item) => (
                      <SwipeableCartItem
                        key={item.bowl_ulid}
                        item={item}
                        onUpdateQty={updateQty}
                        onRequestRemove={(targetItem) =>
                          setConfirmTarget({ type: "item", item: targetItem })
                        }
                      />
                    ))}
                  </AnimatePresence>
                </div>
                <p className="text-[10px] text-center text-neutral-400 italic pt-4">
                  Swipe left on any item to remove
                </p>
              </div>

              {/* Macro Summary Bar */}
              <div className="mt-5 flex items-center justify-between gap-3 sm:gap-5 px-1">
                <div className="bg-[#41A64E] text-white rounded-2xl px-4 py-3 text-center shrink-0 shadow-sm min-w-[96px]">
                  <p className="text-lg font-black leading-none">{cartMacros.calories}</p>
                  <p className="text-[10px] font-semibold opacity-95 mt-1">
                    / {targetKcal} kcal
                  </p>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:gap-4 flex-1 text-center">
                  {[
                    { l: "Protein", v: cartMacros.protein, t: `${targetProtein}g` },
                    { l: "Carb", v: cartMacros.carbs, t: `${targetCarbs}g` },
                    { l: "Fiber", v: cartMacros.fiber, t: `${targetFiber}g` },
                    { l: "Fat", v: cartMacros.fat, t: `${targetFat}g` },
                  ].map((m) => (
                    <div key={m.l}>
                      <p className="text-base sm:text-lg font-black text-[#41A64E] leading-tight">
                        {m.v}
                      </p>
                      <p className="text-[9px] text-neutral-400">/{m.t}</p>
                      <p className="text-[10px] font-bold text-neutral-700 mt-0.5">{m.l}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Single Meal Slot Warning & Validation */}
              {hasMultipleMealSlots && (
                <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-xs space-y-2">
                  <div className="flex items-start gap-2 text-amber-900">
                    <AlertTriangle className="w-4 h-4 text-[#F47835] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold">
                        Multiple meal slots in cart ({distinctMealSlots.join(", ")})
                      </p>
                      <p className="text-[11px] text-amber-800 mt-0.5 leading-relaxed">
                        Only <strong>one meal slot</strong> is allowed per order (you can add any number of bowls within the same meal slot). Keep one slot to checkout:
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pl-6">
                    {distinctMealSlots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => handleKeepOnlySlot(slot)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-[11px] font-extrabold text-amber-900 cursor-pointer transition"
                      >
                        Keep only {slot}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Proceed to Checkout CTA */}
              <button
                type="button"
                disabled={hasMultipleMealSlots}
                onClick={() => {
                  if (hasMultipleMealSlots) return;
                  triggerHaptic("impact");
                  setStep("checkout");
                }}
                className="w-full mt-5 py-4 rounded-2xl bg-[#6C0EAD] hover:bg-[#5B0B94] disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg cursor-pointer active:scale-[0.99] transition"
              >
                {hasMultipleMealSlots
                  ? "Select One Meal Slot to Proceed"
                  : "Proceed to Checkout"}
              </button>
            </motion.div>
          ) : (
            /* ── STEP 2: CHECKOUT VIEW (Matches Ref Middle/Right Screens) ──── */
            <motion.div
              key="checkout-step"
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 16 }}
              transition={{ duration: 0.22 }}
              className="max-w-3xl mx-auto space-y-5 pt-10 sm:pt-12"
            >
              {/* Back to Cart Bar */}
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setStep("cart")}
                  className="inline-flex items-center gap-2 cursor-pointer group"
                >
                  <span className="w-8 h-8 rounded-full border-2 border-[#F47835] text-[#F47835] bg-white flex items-center justify-center group-hover:scale-105 transition">
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-[#F47835] text-white text-xs font-bold">
                    Back to Cart
                  </span>
                </button>
              </div>

              <h2 className="text-2xl font-black text-neutral-900">Checkout</h2>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Left Column: Order Summary + Contact + Shipping */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Order Summary */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-extrabold text-neutral-900">Order Summary</h3>
                      <button
                        type="button"
                        onClick={() => setStep("cart")}
                        className="text-xs font-bold text-[#F47835] hover:underline cursor-pointer"
                      >
                        Edit Order
                      </button>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2.5">
                      <div className="grid grid-cols-12 text-[10px] font-bold text-neutral-400 uppercase pb-1 border-b border-gray-100">
                        <span className="col-span-7">Items</span>
                        <span className="col-span-2 text-center">Qty</span>
                        <span className="col-span-3 text-right">Price</span>
                      </div>
                      {items.map((item) => (
                        <div
                          key={item.bowl_ulid}
                          className="grid grid-cols-12 items-center text-xs py-1"
                        >
                          <div className="col-span-7 pr-2">
                            <span
                              style={{ color: getSlotColor(item.meal_slot) }}
                              className="block text-[10px] font-extrabold"
                            >
                              {item.meal_slot || "Lunch"}
                            </span>
                            <span className="font-bold text-neutral-900 truncate block">
                              {item.name}
                            </span>
                          </div>
                          <span className="col-span-2 text-center font-bold text-neutral-600">
                            x{item.quantity}
                          </span>
                          <span className="col-span-3 text-right font-black text-neutral-900">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Contact Information */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-extrabold text-neutral-900">Contact Information</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                        <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                          Email address
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="youremail@example.com"
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent"
                        />
                      </div>
                      <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                        <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                          Pre-order Delivery Date (Tomorrow+)
                        </label>
                        <input
                          type="date"
                          value={targetDate}
                          min={tomorrowStr}
                          onChange={(e) => setTargetDate(e.target.value)}
                          className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent"
                        />
                      </div>
                    </div>

                    {/* Order Window Status Banner */}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 text-xs font-bold flex items-center justify-between gap-2 border ${
                        orderWindowStatus.isOpen
                          ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                          : "bg-red-50 border-red-200 text-red-700"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        <span>{orderWindowStatus.label}</span>
                      </span>
                      <span className="text-[10px] font-black uppercase tracking-wider">
                        {orderWindowStatus.isOpen ? "Open" : "Closed"}
                      </span>
                    </div>
                  </div>

                  {/* Shipping Address & Saved Locations */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-neutral-900">Shipping Address</h3>
                      <button
                        type="button"
                        onClick={() => {
                          if (!navigator.geolocation) {
                            setErrorMsg("Geolocation is not supported in this browser.");
                            return;
                          }
                          setLocatingGps(true);
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setPinnedCoords({
                                lat: Number(pos.coords.latitude.toFixed(6)),
                                lng: Number(pos.coords.longitude.toFixed(6)),
                              });
                              setLocatingGps(false);
                              triggerHaptic("success");
                            },
                            () => {
                              setLocatingGps(false);
                              setErrorMsg("Could not read your GPS location. Location pinning is optional.");
                            },
                            { enableHighAccuracy: true, timeout: 8000 }
                          );
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6C0EAD] hover:underline cursor-pointer"
                      >
                        <LocateFixed className="w-3.5 h-3.5" />
                        <span>{locatingGps ? "Locating..." : pinnedCoords ? "Update Pin" : "Pin Location (Optional)"}</span>
                      </button>
                    </div>

                    {/* Saved Locations Grouped by Type */}
                    {savedLocations.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-neutral-500">
                            Saved Addresses ({savedLocations.length}/10)
                          </span>
                          <button
                            type="button"
                            disabled={savedLocations.length >= 10}
                            onClick={() => setAddressModalOpen(true)}
                            className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#6C0EAD] hover:underline cursor-pointer disabled:text-neutral-400 disabled:no-underline disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3 h-3" />
                            <span>{savedLocations.length >= 10 ? "Max 10 Reached" : "Add New Address"}</span>
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {savedLocations.map((loc) => {
                            const isSel = selectedLocationId === loc.id;
                            return (
                              <div
                                key={loc.id}
                                onClick={() => {
                                  setSelectedLocationId(loc.id);
                                  setAddressLine(loc.address_line || loc.full_address || "");
                                  setCity(loc.city || "");
                                  setZone(loc.zone || "");
                                  setPincode(loc.pincode || "");
                                  if (loc.label === "Home" || loc.label === "Office" || loc.label === "Others") {
                                    setAddressLabel(loc.label);
                                  }
                                  if (loc.latitude != null && loc.longitude != null) {
                                    setPinnedCoords({ lat: Number(loc.latitude), lng: Number(loc.longitude) });
                                  } else {
                                    setPinnedCoords(null);
                                  }
                                }}
                                className={`rounded-2xl p-2.5 border text-left cursor-pointer transition flex items-start justify-between gap-2 ${
                                  isSel
                                    ? "bg-purple-50/80 border-[#6C0EAD] ring-1 ring-[#6C0EAD]/25"
                                    : "bg-white border-gray-200 hover:border-purple-300"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                        isSel
                                          ? "bg-[#6C0EAD] text-white"
                                          : "bg-purple-50 text-[#6C0EAD]"
                                      }`}
                                    >
                                      {loc.label}
                                    </span>
                                    {loc.latitude != null && loc.longitude != null && (
                                      <span className="text-[9px] font-bold text-[#41A64E]">
                                        • GPS Pinned
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] font-semibold text-neutral-700 mt-1 line-clamp-1">
                                    {loc.full_address || loc.address_line}
                                  </p>
                                </div>
                                {loc.id !== "default" && token && (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${loc.label}`}
                                    onClick={async (e) => {
                                      e.stopPropagation();
                                      try {
                                        const res = await customerEndpoints.deleteCustomerLocation(loc.id, token);
                                        setSavedLocations(res?.locations || []);
                                        if (isSel) setSelectedLocationId(null);
                                      } catch {}
                                    }}
                                    className="p-1 rounded-full hover:bg-gray-100 text-neutral-400 hover:text-red-500 cursor-pointer shrink-0"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {savedLocations.length === 0 && (
                      <button
                        type="button"
                        onClick={() => setAddressModalOpen(true)}
                        className="w-full py-2 rounded-xl border border-dashed border-purple-300 text-[11px] font-extrabold text-[#6C0EAD] bg-purple-50/40 hover:bg-purple-50 cursor-pointer"
                      >
                        + Add &amp; Save New Address (with Optional GPS)
                      </button>
                    )}

                    {/* Optional Pinned Coordinates Pill */}
                    {pinnedCoords && (
                      <div className="flex items-center justify-between gap-2 bg-purple-50/70 border border-purple-100 rounded-xl px-3 py-1.5 text-[11px] font-semibold text-[#6C0EAD]">
                        <span>
                          Location pinned ({pinnedCoords.lat.toFixed(4)}, {pinnedCoords.lng.toFixed(4)})
                          {distanceKm !== null ? ` • ${distanceKm.toFixed(1)} km from kitchen` : ""}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPinnedCoords(null)}
                          className="text-[10px] font-extrabold text-neutral-500 hover:text-red-600 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full bg-white rounded-2xl border border-gray-200 px-3.5 py-3 text-xs font-semibold text-neutral-900 focus:outline-none focus:border-[#6C0EAD]"
                    />
                    <div className="bg-white rounded-2xl border border-gray-200 px-3.5 py-2.5">
                      <label className="block text-[10px] font-bold text-neutral-400 mb-0.5">
                        <MapPin className="w-3 h-3 inline mr-1" />
                        Address Line
                      </label>
                      <textarea
                        rows={2}
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        placeholder="House number and full address"
                        className="w-full text-xs font-semibold text-neutral-900 focus:outline-none bg-transparent resize-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                      <input
                        type="text"
                        value={zone}
                        onChange={(e) => setZone(e.target.value)}
                        placeholder="Zone"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                      <input
                        type="text"
                        value={pincode}
                        onChange={(e) => setPincode(e.target.value)}
                        placeholder="Pincode"
                        className="bg-white rounded-xl border border-gray-200 px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                      />
                    </div>

                    {/* Default Checkbox + Home / Office / Others Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-neutral-600 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={setDefaultAddress}
                          onChange={(e) => setSetDefaultAddress(e.target.checked)}
                          className="accent-[#41A64E] w-4 h-4 rounded"
                        />
                        <span>Set this as the default address</span>
                      </label>

                      <div className="flex items-center gap-1.5">
                        {[
                          { id: "Home", Icon: Home },
                          { id: "Office", Icon: Building2 },
                          { id: "Others", Icon: MapPin },
                        ].map(({ id, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setAddressLabel(id as any)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                              addressLabel === id
                                ? "bg-[#6C0EAD] text-white"
                                : "bg-purple-50 text-[#6C0EAD]"
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{id}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Column: Payment Method + Promo + Totals + Slide to Pay */}
                <div className="lg:col-span-5 space-y-4">
                  {/* Payment Method 4-card row */}
                  <div>
                    <h3 className="text-sm font-extrabold text-neutral-900 mb-2">Payment Method</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: "UPI", label: "UPI", Icon: Smartphone },
                        { id: "CARD", label: "Credit / Debit Cards", Icon: CreditCard },
                        { id: "NETBANKING", label: "Mobile Banking", Icon: Landmark },
                        { id: "COD", label: "Cash-on Delivery", Icon: Truck },
                      ].map(({ id, label, Icon }) => {
                        const selected = paymentChoice === id;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              triggerHaptic("selection");
                              setPaymentChoice(id as any);
                            }}
                            className={`relative min-w-0 rounded-2xl border p-2.5 flex flex-col items-start justify-between min-h-[96px] text-left transition cursor-pointer ${
                              selected
                                ? "border-[#41A64E] bg-emerald-50/40 shadow-sm"
                                : "border-gray-300/80 bg-white hover:border-gray-400"
                            }`}
                          >
                            <span className="w-full text-[10px] font-extrabold text-neutral-800 leading-tight break-words">
                              {label}
                            </span>
                            <div className="w-full flex items-center justify-center my-1">
                              <Icon className="w-5 h-5 text-[#6C0EAD]" />
                            </div>
                            <span
                              className={`w-4 h-4 rounded-sm flex items-center justify-center border ${
                                selected
                                  ? "bg-[#41A64E] border-[#41A64E] text-white"
                                  : "border-gray-400 bg-white"
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Promo Code */}
                  <div className="space-y-2">
                    <div className="bg-white rounded-2xl border border-gray-200 p-1.5 pl-3.5 flex items-center gap-2">
                      <span className="text-[11px] font-bold text-neutral-500 shrink-0">
                        Promo Code:
                      </span>
                      <input
                        type="text"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                        placeholder="Enter coupon code"
                        className="flex-1 min-w-0 text-xs font-semibold text-neutral-900 uppercase focus:outline-none bg-transparent"
                      />
                      {appliedPromo ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedPromo(null);
                            setPromoInput("");
                          }}
                          className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer transition shrink-0"
                        >
                          Remove
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={validatingPromo}
                          onClick={() => handleApplyPromo()}
                          className="px-4 py-2 rounded-xl bg-[#41A64E] hover:bg-[#389443] text-white text-xs font-bold cursor-pointer transition shrink-0 disabled:opacity-60"
                        >
                          {validatingPromo ? "..." : "Apply"}
                        </button>
                      )}
                    </div>

                    {availableCoupons.length > 0 && !appliedPromo && (
                      <div className="flex flex-wrap items-center gap-1.5 px-1">
                        <span className="text-[10px] font-bold text-neutral-400">Available:</span>
                        {availableCoupons.map((c) => (
                          <button
                            key={c.ulid}
                            type="button"
                            onClick={() => handleApplyPromo(c.code)}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[10px] font-extrabold text-[#F47835] cursor-pointer transition"
                          >
                            {c.code} ({c.discount_type === "PERCENT" ? `${c.discount_value}%` : `₹${c.discount_value}`} OFF)
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Totals Breakdown */}
                  <div className="px-1 space-y-1.5 text-xs">
                    <div className="flex justify-between text-neutral-600">
                      <span>Price</span>
                      <span className="font-semibold">₹{totalAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-600">
                      <span>Delivery Charge</span>
                      <span className="font-semibold">₹{deliveryCharge}</span>
                    </div>
                    {appliedPromo && (
                      <div className="flex justify-between text-[#F47835] font-bold">
                        <span>
                          Promo Code <span className="font-extrabold">({appliedPromo.code})</span>
                        </span>
                        <span>
                          - ₹{promoDiscount.toFixed(2)} ({appliedPromo.label})
                        </span>
                      </div>
                    )}
                    <div className="pt-2 flex justify-between items-baseline">
                      <span className="text-sm font-black text-neutral-900">Grand Total</span>
                      <div className="flex items-baseline gap-2">
                        {appliedPromo && (
                          <span className="text-xs text-neutral-400 line-through">
                            ₹{(totalAmount + deliveryCharge).toFixed(2)}
                          </span>
                        )}
                        <span className="text-base font-black text-neutral-900">
                          ₹{grandTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {hasMultipleMealSlots && (
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs space-y-2">
                      <div className="flex items-start gap-2 text-amber-900">
                        <AlertTriangle className="w-4 h-4 text-[#F47835] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold">
                            Multiple meal slots detected ({distinctMealSlots.join(", ")})
                          </p>
                          <p className="text-[11px] text-amber-800 mt-0.5">
                            One order can only include bowls from a single meal slot. Keep one slot to place your order:
                          </p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 pl-6">
                        {distinctMealSlots.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => handleKeepOnlySlot(slot)}
                            className="px-2.5 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-300 text-[10px] font-extrabold text-amber-900 cursor-pointer transition"
                          >
                            Keep only {slot}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {!orderWindowStatus.isOpen && (
                    <p className="text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                      {orderWindowStatus.message}
                    </p>
                  )}

                  {errorMsg && (
                    <p className="text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3 py-2">
                      {errorMsg}
                    </p>
                  )}

                  {/* Interactive Slide to Pay CTA */}
                  <div
                    ref={sliderTrackRef}
                    className={`relative w-full h-14 rounded-2xl p-1.5 flex items-center overflow-hidden shadow-lg select-none ${
                      orderWindowStatus.isOpen && !hasMultipleMealSlots
                        ? "bg-[#6C0EAD]"
                        : "bg-gray-300"
                    }`}
                  >
                    {/* Dynamic Slide Fill */}
                    {orderWindowStatus.isOpen && !hasMultipleMealSlots && (
                      <motion.div
                        style={{ width: slideFillWidth }}
                        className="absolute left-0 inset-y-0 bg-[#41A64E] rounded-2xl pointer-events-none"
                      />
                    )}

                    <motion.div
                      style={{ x: slideX }}
                      drag={
                        !isSubmitting && orderWindowStatus.isOpen && !hasMultipleMealSlots
                          ? "x"
                          : false
                      }
                      dragConstraints={{ left: 0, right: maxSlideX }}
                      dragElastic={0.02}
                      dragMomentum={false}
                      onDragEnd={() => {
                        const canPay =
                          !isSubmitting && orderWindowStatus.isOpen && !hasMultipleMealSlots;
                        if (canPay && slideX.get() >= maxSlideX * 0.65) {
                          animate(slideX, maxSlideX, {
                            type: "spring",
                            stiffness: 380,
                            damping: 30,
                          });
                          handleConfirmOrder();
                        } else {
                          animate(slideX, 0, {
                            type: "spring",
                            stiffness: 350,
                            damping: 28,
                          });
                        }
                      }}
                      className={`relative z-10 w-11 h-11 rounded-xl bg-white flex items-center justify-center shadow-md shrink-0 ${
                        orderWindowStatus.isOpen && !hasMultipleMealSlots
                          ? "text-[#6C0EAD] cursor-grab active:cursor-grabbing"
                          : "text-gray-400 cursor-not-allowed"
                      }`}
                    >
                      {isSubmitting ? (
                        <BowlLoader className="w-5 h-5 text-[#6C0EAD]" />
                      ) : (
                        <ChevronsRight className="w-5 h-5" />
                      )}
                    </motion.div>

                    <motion.button
                      type="button"
                      style={{ opacity: slideTextOpacity }}
                      onClick={() => {
                        if (isSubmitting || !orderWindowStatus.isOpen || hasMultipleMealSlots) return;
                        animate(slideX, maxSlideX, {
                          duration: 0.25,
                          ease: "easeOut",
                        });
                        handleConfirmOrder();
                      }}
                      disabled={
                        isSubmitting || !orderWindowStatus.isOpen || hasMultipleMealSlots
                      }
                      className="relative z-10 flex-1 text-center text-white font-extrabold text-sm tracking-tight cursor-pointer pr-4 disabled:cursor-not-allowed"
                    >
                      {hasMultipleMealSlots
                        ? "Keep One Meal Slot to Pay"
                        : !orderWindowStatus.isOpen
                        ? "Order Window Closed"
                        : isSubmitting
                        ? "Confirming Order..."
                        : `Slide to Pay  |  ₹${grandTotal.toFixed(2)}`}
                    </motion.button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Remove / Clear Confirmation Modal */}
      <AnimatePresence>
        {confirmTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setConfirmTarget(null)}
            className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xs sm:max-w-sm bg-white rounded-3xl p-6 shadow-2xl text-center"
            >
              <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#F47835] flex items-center justify-center mx-auto mb-3">
                <Trash2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-neutral-900">
                {confirmTarget.type === "clear" ? "Clear your cart?" : "Remove from cart?"}
              </h3>
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                {confirmTarget.type === "clear"
                  ? "Are you sure you want to remove all bowls from your cart?"
                  : `Are you sure you want to remove "${confirmTarget.item.name}" from your cart?`}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmTarget(null)}
                  className="py-2.5 rounded-xl border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-neutral-700 cursor-pointer transition"
                >
                  Keep It
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("impact");
                    if (confirmTarget.type === "clear") {
                      clear();
                    } else {
                      updateQty(confirmTarget.item.bowl_ulid, 0);
                    }
                    setConfirmTarget(null);
                  }}
                  className="py-2.5 rounded-xl bg-[#F47835] hover:bg-[#e06524] text-white text-xs font-extrabold shadow-sm cursor-pointer transition"
                >
                  Yes, Remove
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Awaiting Payment Approval Loader Overlay */}
      <AnimatePresence>
        {paymentStage !== "idle" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-[#6C0EAD]/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 14 }}
              transition={{ duration: 0.22 }}
              className="w-full max-w-xs sm:max-w-sm bg-white rounded-[32px] p-7 shadow-2xl text-center border border-purple-100"
            >
              <div className="relative w-20 h-20 mx-auto mb-5 flex items-center justify-center">
                <motion.span
                  animate={{ scale: [1, 1.25, 1], opacity: [0.35, 0.1, 0.35] }}
                  transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
                  className="absolute inset-0 rounded-full bg-[#6C0EAD]"
                />
                <div className="relative w-16 h-16 rounded-full bg-purple-50 border-2 border-[#6C0EAD]/20 flex items-center justify-center">
                  <BowlLoader className="w-8 h-8 text-[#6C0EAD]" />
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#41A64E] text-[11px] font-extrabold mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Secure Checkout</span>
              </span>

              <h3 className="text-lg font-black text-neutral-900">
                {paymentStage === "awaiting"
                  ? "Awaiting Payment Approval"
                  : "Confirming Your Order"}
              </h3>
              <p className="text-xs text-neutral-500 mt-1.5 leading-relaxed">
                {paymentStage === "awaiting"
                  ? `Verifying ₹${grandTotal.toFixed(2)} via ${paymentChoice === "NETBANKING" ? "Netbanking" : paymentChoice}. Please do not close this window...`
                  : "Sending your fresh bowls to the kitchen..."}
              </p>

              {/* Progress Bar */}
              <div className="mt-5 w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: "15%" }}
                  animate={{ width: paymentStage === "awaiting" ? "65%" : "95%" }}
                  transition={{ duration: 0.9, ease: "easeOut" }}
                  className="h-full bg-gradient-to-r from-[#6C0EAD] via-[#F47835] to-[#41A64E] rounded-full"
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-[10px] font-bold text-neutral-400">
                <span className="text-[#6C0EAD]">Initiated</span>
                <span className={paymentStage === "confirming" ? "text-[#41A64E]" : "text-[#F47835]"}>
                  Approval
                </span>
                <span className={paymentStage === "confirming" ? "text-[#41A64E]" : ""}>
                  Placed
                </span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AddressBookModal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        token={token}
        onSaved={(saved, all) => {
          setSavedLocations(all);
          setSelectedLocationId(saved.id);
          setAddressLine(saved.address_line || saved.full_address || "");
          setCity(saved.city || "");
          setZone(saved.zone || "");
          setPincode(saved.pincode || "");
          if (saved.label === "Home" || saved.label === "Office" || saved.label === "Others") {
            setAddressLabel(saved.label);
          }
          if (saved.latitude != null && saved.longitude != null) {
            setPinnedCoords({ lat: Number(saved.latitude), lng: Number(saved.longitude) });
          } else {
            setPinnedCoords(null);
          }
        }}
      />
    </CustomerAppShell>
  );
}
