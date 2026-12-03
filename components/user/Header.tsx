"use client";

import React, { useState, useRef, useEffect } from "react";
import { User, LogOut, Sparkles, Utensils, CheckCircle2, AlertCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import FadeInUp from "@/components/animations/FadeInUp";
import { useCustomerSession } from "@/lib/useCustomerSession";

export default function Header() {
  const pathname = usePathname();
  const { isLoggedIn, isLoading, profile, phone, onboardingCompleted, logout } = useCustomerSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const navLinks = [
    { name: "Home", href: "/" },
    { name: "Menu", href: "/menu" },
    { name: "Plans", href: "/plans" },
  ];

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const displayName = profile?.name || (phone ? `+91 ${phone.slice(-4)}` : "Account");

  return (
    <FadeInUp
      yOffset={-40}
      duration={1}
      trigger="mount"
      className="fixed top-4 md:top-8 left-4 right-4 md:left-1/2 md:-translate-x-1/2 md:w-auto md:right-auto z-40 flex justify-center"
    >
      <header className="flex justify-between items-center px-4 md:px-6 py-3 md:py-3.5 w-full md:min-w-[800px] bg-white/95 backdrop-blur-xl border border-white/50 rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-all">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-1.5 md:gap-2 cursor-pointer shrink-0">
          <Image src="/images/PB_Probae - LogoMark.png" alt="Probae Logo" width={24} height={24} className="object-contain w-5 h-5 md:w-7 md:h-7" />
          <Image src="/images/PB_Probae - Wordmark.png" alt="Probae" width={70} height={20} className="object-contain w-14 h-4 md:w-20 md:h-6 hidden sm:block" />
        </Link>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-4 sm:gap-6 md:gap-10">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (pathname.startsWith(link.href) && link.href !== "/");
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`text-sm md:text-base font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? "text-primary border-b-2 border-primary pb-0.5"
                    : "text-gray-500 hover:text-gray-900 pb-0.5"
                }`}
              >
                {link.name}
              </Link>
            );
          })}
        </nav>

        {/* Right Auth / User Profile Controls */}
        <div className="relative flex items-center gap-2 shrink-0" ref={dropdownRef}>
          {isLoading ? (
            <div className="w-24 h-9 rounded-full bg-gray-100 animate-pulse" />
          ) : isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-[#6C0EAD]/10 hover:bg-[#6C0EAD]/15 border border-[#6C0EAD]/20 transition cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-[#6C0EAD] text-white flex items-center justify-center relative">
                  <User className="w-4 h-4" />
                  {!onboardingCompleted && (
                    <span
                      title="Complete onboarding"
                      className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F97316] ring-2 ring-white"
                    />
                  )}
                </div>
                <span className="text-xs sm:text-sm font-bold text-[#6C0EAD] max-w-[110px] truncate">
                  {displayName}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 top-12 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <p className="text-xs font-extrabold text-gray-900 truncate">{displayName}</p>
                    <div className="flex items-center gap-1.5 mt-1">
                      {onboardingCompleted ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Profile Calibrated
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 bg-orange-50 px-2 py-0.5 rounded-full">
                          <AlertCircle className="w-3 h-3" /> Onboarding Incomplete
                        </span>
                      )}
                    </div>
                  </div>

                  {!onboardingCompleted && (
                    <Link
                      href="/profile-setup"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-bold text-[#6C0EAD] hover:bg-purple-50 transition"
                    >
                      <Sparkles className="w-4 h-4 text-[#F97316]" />
                      <span>Complete Onboarding</span>
                    </Link>
                  )}

                  <Link
                    href="/menu"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition"
                  >
                    <Utensils className="w-4 h-4 text-gray-400" />
                    <span>Direct Order Menu</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition cursor-pointer border-t border-gray-100 mt-1"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#6C0EAD] hover:bg-[#5a0b92] text-white text-xs sm:text-sm font-bold shadow-sm transition active:scale-95"
            >
              <User className="w-3.5 h-3.5" />
              <span>Login / Register</span>
            </Link>
          )}
        </div>
      </header>
    </FadeInUp>
  );
}
