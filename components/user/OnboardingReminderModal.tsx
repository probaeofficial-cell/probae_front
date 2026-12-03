"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, X } from "lucide-react";
import { useCustomerSession } from "@/lib/useCustomerSession";

export default function OnboardingReminderModal() {
  const { isLoggedIn, isLoading, onboardingCompleted, profile } = useCustomerSession();
  const [dismissedForView, setDismissedForView] = useState(false);

  if (isLoading || !isLoggedIn || onboardingCompleted || dismissedForView) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="bg-white rounded-3xl w-full max-w-md p-6 sm:p-8 shadow-2xl border border-purple-100 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={() => setDismissedForView(true)}
          aria-label="Remind me later"
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-[#6C0EAD]/10 text-[#6C0EAD] flex items-center justify-center mb-4">
          <Sparkles className="w-6 h-6 text-[#F97316]" />
        </div>

        <h2 className="text-xl font-black text-gray-900 mb-2">
          Complete Your Nutrition Profile{profile?.name ? `, ${profile.name.split(" ")[0]}` : ""}!
        </h2>
        <p className="text-sm text-gray-600 leading-relaxed mb-6">
          You haven’t finished your 2-minute onboarding yet. Complete it now so Probae can calibrate every bowl to your exact calorie and macro targets.
        </p>

        <div className="flex flex-col gap-2.5">
          <Link
            href="/profile-setup"
            className="w-full py-3.5 px-5 rounded-2xl bg-[#6C0EAD] hover:bg-[#5a0b92] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition"
          >
            <span>Complete Onboarding Now</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setDismissedForView(true)}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition cursor-pointer"
          >
            Later (Browse Menu First)
          </button>
        </div>
      </div>
    </div>
  );
}
