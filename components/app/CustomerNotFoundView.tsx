"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, Home, UtensilsCrossed, ShieldAlert, Sparkles } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export function CustomerNotFoundView() {
  const router = useRouter();

  const handleGoBack = () => {
    triggerHaptic("impact");
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/app");
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#FAF8FF] via-[#FFFDF8] to-[#F3E8FF] relative overflow-hidden flex items-center justify-center p-4 sm:p-6 font-sans">
      {/* Animated ambient background blobs */}
      <motion.div
        aria-hidden
        animate={{ scale: [1, 1.12, 1], rotate: [0, 8, 0], opacity: [0.35, 0.55, 0.35] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#6C0EAD]/15 blur-3xl"
      />
      <motion.div
        aria-hidden
        animate={{ scale: [1, 1.15, 1], rotate: [0, -8, 0], opacity: [0.3, 0.5, 0.3] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut", delay: 0.7 }}
        className="pointer-events-none absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-[#E6683B]/15 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 26, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 250, damping: 20 }}
        className="relative z-10 w-full max-w-md bg-white/95 backdrop-blur-md rounded-[34px] p-7 sm:p-9 shadow-[0_24px_70px_rgba(108,14,173,0.14)] border border-purple-100 text-center"
      >
        {/* Playful Animated 404 Character / Floating Bowl Stage */}
        <div className="relative mx-auto w-44 h-36 flex items-center justify-center mb-4">
          {/* Orbiting Floating Emojis */}
          <motion.span
            aria-hidden
            animate={{ y: [0, -10, 0], x: [0, -4, 0], rotate: [-10, 12, -10] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            className="absolute left-2 top-3 text-2xl select-none drop-shadow-sm"
          >
            🥗
          </motion.span>
          <motion.span
            aria-hidden
            animate={{ y: [0, 8, 0], x: [0, 5, 0], rotate: [10, -12, 10] }}
            transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut", delay: 0.35 }}
            className="absolute right-2 bottom-3 text-2xl select-none drop-shadow-sm"
          >
            🥑
          </motion.span>
          <motion.span
            aria-hidden
            animate={{ scale: [1, 1.25, 1], rotate: [0, 15, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
            className="absolute right-4 top-2 w-8 h-8 rounded-full bg-[#FFF3C9] border border-amber-200 flex items-center justify-center shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-[#E6683B]" />
          </motion.span>

          {/* Main Bouncing 404 Bowl Card */}
          <motion.div
            whileHover={{ rotate: [-2, 3, -2], scale: 1.05 }}
            animate={{ y: [0, -9, 0], rotate: [0, -2.5, 2.5, 0] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            className="w-28 h-28 rounded-[28px] bg-gradient-to-br from-[#6C0EAD] via-[#7E22CE] to-[#4B087B] text-white flex flex-col items-center justify-center shadow-xl shadow-purple-500/30 border-4 border-white"
          >
            <UtensilsCrossed className="w-8 h-8 mb-1 text-[#FFD700]" />
            <span className="text-2xl font-black tracking-widest leading-none">404</span>
          </motion.div>
        </div>

        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.12 }}
          className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-50 text-[#C2410C] border border-amber-200/80 text-[10px] font-black uppercase tracking-widest mb-3"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>404 • Off-Limits Kitchen</span>
        </motion.div>

        <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight leading-tight">
          Whoa! You&apos;re Not Supposed To Be Here
        </h1>
        <p className="text-xs sm:text-sm text-neutral-500 mt-2.5 leading-relaxed">
          Looks like you wandered behind the kitchen counter. This route isn&apos;t on our menu — better head back before the chef puts you on dish duty!
        </p>

        <div className="mt-7 flex flex-col sm:flex-row gap-2.5">
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={handleGoBack}
            className="flex-1 py-3.5 px-4 rounded-2xl bg-[#6C0EAD] hover:bg-[#580B8E] text-white text-xs sm:text-sm font-extrabold transition cursor-pointer inline-flex items-center justify-center gap-2 shadow-md shadow-purple-500/20"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Take Me Back</span>
          </motion.button>

          <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.96 }} className="flex-1">
            <Link
              href="/app"
              onClick={() => triggerHaptic("selection")}
              className="w-full py-3.5 px-4 rounded-2xl bg-[#41A64E]/15 hover:bg-[#41A64E]/25 text-[#2E7D32] border border-[#41A64E]/25 text-xs sm:text-sm font-extrabold transition inline-flex items-center justify-center gap-2"
            >
              <Home className="w-4 h-4" />
              <span>Menu Home</span>
            </Link>
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}
