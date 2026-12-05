"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Home,
  Search,
  Package,
  Calendar,
  FileText,
  User,
  LogOut,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Heart,
  LayoutDashboard,
} from "lucide-react";
import { useCustomerSession } from "@/lib/useCustomerSession";
import { useCart } from "@/lib/cartStore";
import { BowlLoader } from "@/components/admin/BowlLoader";

let cachedAvatarUrl: { ulid: string; url: string | null } | undefined = undefined;

interface CustomerAppShellProps {
  children: React.ReactNode;
  headerContent?: React.ReactNode;
  hideBottomNav?: boolean;
}

export function CustomerAppShell({
  children,
  headerContent,
  hideBottomNav = false,
}: CustomerAppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoggedIn, isLoading, profile, phone, onboardingCompleted, logout } =
    useCustomerSession();
  const { totalCount } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() =>
    cachedAvatarUrl && profile?.ulid && cachedAvatarUrl.ulid === profile.ulid
      ? cachedAvatarUrl.url
      : null
  );
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  useEffect(() => {
    const ulid = profile?.ulid;
    const syncAvatar = () => {
      if (!ulid) {
        setAvatarUrl(null);
        return;
      }
      try {
        const val = localStorage.getItem(`probae_profile_avatar_v1_${ulid}`);
        cachedAvatarUrl = { ulid, url: val };
        setAvatarUrl(val);
      } catch {
        cachedAvatarUrl = { ulid, url: null };
        setAvatarUrl(null);
      }
    };
    syncAvatar();
    window.addEventListener("probae-avatar-changed", syncAvatar);
    return () => window.removeEventListener("probae-avatar-changed", syncAvatar);
  }, [profile?.ulid]);

  useEffect(() => {
    if (!isLoading && !isLoggedIn) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || "/app")}`);
    }
  }, [isLoading, isLoggedIn, pathname, router]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  if (isLoading || !isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
        <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
      </div>
    );
  }

  const displayName = profile?.name || (phone ? `Member ${phone.slice(-4)}` : "Member");

  const navItems = [
    { label: "Home", href: "/app", Icon: Home, exact: true },
    { label: "Menu", href: "/app/menu", Icon: Search },
    { label: "Cart", href: "/app/cart", Icon: Package, badge: totalCount },
    { label: "Orders", href: "/app/orders", Icon: Calendar },
    { label: "Plans", href: "/app/plans", Icon: FileText },
  ];

  return (
    <div id="customer-app-root" className="min-h-screen bg-white flex flex-col font-sans">
      <div className="w-full min-h-screen bg-white flex flex-col relative overflow-x-clip">
        {/* Top Purple Header */}
        <div className="bg-[#6C0EAD] text-white px-5 sm:px-8 lg:px-12 pt-5 pb-14 lg:pb-16 rounded-b-[32px] relative">
          <div className="max-w-7xl mx-auto w-full">
          <div className="flex items-center justify-between mb-5 gap-4">
            <Link href="/app" className="inline-flex items-center shrink-0">
              <img
                src="/images/logos/probae-logo-white.svg"
                alt="Probae"
                className="h-7 lg:h-8 w-auto object-contain"
              />
            </Link>

            {/* Desktop Horizontal Nav Tabs */}
            <nav className="hidden lg:flex items-center gap-1.5 bg-white/10 px-2 py-1.5 rounded-2xl border border-white/15">
              {navItems.map(({ label, href, Icon, exact, badge }) => {
                const active = pendingHref
                  ? pendingHref === href
                  : exact
                  ? pathname === href
                  : pathname?.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setPendingHref(href)}
                    className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-200 ${
                      active ? "text-[#6C0EAD]" : "text-white/85 hover:text-white"
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="desktop-nav-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
                        className="absolute inset-0 bg-white rounded-xl shadow-sm"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10" />
                    <span className="relative z-10">{label}</span>
                    {badge !== undefined && badge > 0 && (
                      <span className="relative z-10 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F97316] text-white text-[10px] font-black flex items-center justify-center">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((p) => !p)}
                aria-label="User profile"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 border border-white/30 flex items-center justify-center relative cursor-pointer transition"
              >
                <span className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-4 h-4 text-white" />
                  )}
                </span>
                {!onboardingCompleted && (
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F97316] ring-2 ring-[#6C0EAD]" />
                )}
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-11 w-60 bg-white text-gray-900 rounded-2xl shadow-2xl border border-gray-100 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <p className="text-xs font-extrabold truncate">{displayName}</p>
                    <div className="mt-1">
                      {onboardingCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Profile Calibrated
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full">
                          <AlertCircle className="w-3 h-3" /> Onboarding Pending
                        </span>
                      )}
                    </div>
                  </div>
                  <Link
                    href="/app/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-gray-800 hover:bg-purple-50 hover:text-[#6C0EAD]"
                  >
                    <LayoutDashboard className="w-4 h-4 text-[#6C0EAD]" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    href="/app/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-gray-800 hover:bg-purple-50 hover:text-[#6C0EAD]"
                  >
                    <User className="w-4 h-4 text-[#6C0EAD]" />
                    <span>My Profile</span>
                  </Link>
                  <Link
                    href="/app/wishlist"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-gray-800 hover:bg-purple-50 hover:text-[#6C0EAD]"
                  >
                    <Heart className="w-4 h-4 text-[#F47835]" />
                    <span>My Wishlist</span>
                  </Link>
                  {!onboardingCompleted && (
                    <Link
                      href="/profile-setup"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#6C0EAD] hover:bg-purple-50"
                    >
                      <Sparkles className="w-4 h-4 text-[#F97316]" />
                      <span>Complete Onboarding</span>
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                      router.replace("/");
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-red-600 hover:bg-red-50 cursor-pointer border-t border-gray-100 mt-1"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {headerContent}
          </div>
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 w-full max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pb-32 lg:pb-10 -mt-8 relative z-10">{children}</div>

        {/* Bottom Floating App Dock (Mobile & Tablet) */}
        {!hideBottomNav && (
        <div className="fixed lg:hidden bottom-3 inset-x-0 z-40 px-4 flex justify-center pointer-events-none">
          <nav className="pointer-events-auto w-full max-w-[420px] bg-[#6C0EAD] p-2 rounded-3xl shadow-2xl">
            <div className="bg-white rounded-2xl px-2.5 py-2 flex items-center justify-between">
              {navItems.map(({ label, href, Icon, exact, badge }) => {
                const active = pendingHref
                  ? pendingHref === href
                  : exact
                  ? pathname === href
                  : pathname?.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setPendingHref(href)}
                    className={`relative flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl transition-colors duration-200 active:scale-95 ${
                      active
                        ? "text-white font-bold"
                        : "text-[#6C0EAD]/75 hover:text-[#6C0EAD]"
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="mobile-dock-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 34, mass: 0.8 }}
                        className="absolute inset-0 bg-[#6C0EAD] rounded-xl shadow-sm"
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0 relative z-10 transition-transform duration-200" />
                    <AnimatePresence initial={false} mode="popLayout">
                      {active && (
                        <motion.span
                          key="label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                          className="text-xs whitespace-nowrap overflow-hidden relative z-10"
                        >
                          {label}
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {badge !== undefined && badge > 0 && (
                      <span className="absolute -top-1 -right-0.5 z-20 min-w-[16px] h-4 px-1 rounded-full bg-[#F97316] text-white text-[10px] font-black flex items-center justify-center">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </nav>
        </div>
        )}
      </div>
    </div>
  );
}
