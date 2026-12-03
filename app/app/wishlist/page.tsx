"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Heart, Plus } from "lucide-react";
import { CustomerAppShell } from "@/components/app/CustomerAppShell";
import { DEFAULT_BOWL_IMAGE } from "@/components/app/RevolverBowlCarousel";
import { customerEndpoints } from "@/lib/customerApiService";
import { useWishlist } from "@/lib/wishlistStore";
import { roundTo9, useCart } from "@/lib/cartStore";
import { triggerHaptic } from "@/lib/haptics";

const CARD_ACCENTS = [
  { border: "#F47835", pill: "#F47835", tint: "#FFF1E8" },
  { border: "#6C0EAD", pill: "#6C0EAD", tint: "#F4EAFF" },
  { border: "#41A64E", pill: "#41A64E", tint: "#E9F8EB" },
];

export default function AppWishlistPage() {
  const router = useRouter();
  const { items: wishlistItems, toggle: toggleWishlist } = useWishlist();
  const { addBowl } = useCart();
  const [menuBowls, setMenuBowls] = useState<any[]>([]);

  useEffect(() => {
    const cached = customerEndpoints.getCachedMenu(1, 200);
    if (Array.isArray(cached?.bowls)) {
      setMenuBowls(cached.bowls);
    }
    customerEndpoints
      .getMenu(1, 200)
      .then((res: any) => {
        if (Array.isArray(res?.bowls)) {
          setMenuBowls(res.bowls);
        }
      })
      .catch(() => {});
  }, []);

  const enrichedItems = useMemo(() => {
    const byUlid = new Map(menuBowls.map((b) => [b.ulid, b]));
    return wishlistItems.map((w) => {
      const live = byUlid.get(w.ulid);
      const price = roundTo9(Number(live?.price ?? live?.total_cost ?? w.price ?? 199));
      return {
        ...w,
        name: live?.name || w.name,
        image_url: live?.image_url || w.image_url || DEFAULT_BOWL_IMAGE,
        price,
        calories: Math.round(Number(live?.calories ?? live?.total_calories ?? w.calories ?? 320)),
        protein: Math.round(Number(live?.protein ?? live?.total_protein ?? 0)),
        carbs: Math.round(Number(live?.carbs ?? live?.total_carbs ?? 0)),
        fiber: Math.round(Number(live?.fiber ?? live?.total_fiber ?? 0)),
        fat: Math.round(Number(live?.fat ?? live?.total_fat ?? 0)),
        meal_slot: live?.meal_category_name || live?.mealTypes?.[0] || "Lunch",
        rawBowl: live,
      };
    });
  }, [wishlistItems, menuBowls]);

  const isEmpty = enrichedItems.length === 0;

  return (
    <CustomerAppShell
      headerContent={
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">Wishlist</h1>
            <p className="text-white/80 text-xs sm:text-sm">
              Your saved favourite bowls in one place
            </p>
          </div>
          <Link
            href="/app/menu"
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition"
          >
            Browse Menu
          </Link>
        </div>
      }
    >
      <div
        className={`relative rounded-[32px] overflow-hidden shadow-xl border border-gray-100 min-h-[520px] flex flex-col justify-between transition-colors ${
          isEmpty ? "bg-white" : "bg-[#FFFBE8]"
        }`}
      >
        <div className="p-5 sm:p-8 relative z-10">
          {/* Top Bar: Back Button + Centered Wishlist Title with Double Orange Wavy Underline */}
          <div className="relative flex items-center justify-center mb-7">
            <button
              type="button"
              onClick={() => router.back()}
              aria-label="Go back"
              className="absolute left-0 w-9 h-9 rounded-full border-2 border-[#6C0EAD] text-[#6C0EAD] flex items-center justify-center hover:bg-purple-50 cursor-pointer transition"
            >
              <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="text-center">
              <h2 className="text-xl sm:text-2xl font-black text-[#6C0EAD] tracking-tight">
                Wishlist
              </h2>
              <svg
                viewBox="0 0 120 14"
                className="w-24 h-3 mx-auto mt-0.5 text-[#F47835]"
                fill="none"
              >
                <path
                  d="M2 4 Q 12 0, 22 4 T 42 4 T 62 4 T 82 4 T 102 4 T 118 4"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <path
                  d="M2 10 Q 12 6, 22 10 T 42 10 T 62 10 T 82 10 T 102 10 T 118 10"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>

          {/* Empty State vs Populated Cards */}
          {isEmpty ? (
            <div className="py-16 sm:py-20 text-center max-w-xs mx-auto">
              <p
                className="text-5xl font-black italic text-[#F47835] mb-3 tracking-tight"
                style={{ fontFamily: "Georgia, serif" }}
              >
                Oops
              </p>
              <p className="text-base font-extrabold text-neutral-900 mb-4">
                there&apos;s nothing over here!
              </p>
              <p className="text-xs font-bold text-neutral-700 inline-flex items-center justify-center gap-1.5 flex-wrap leading-relaxed">
                <span>Tap the</span>
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-[#F47835] text-white">
                  <Heart className="w-3.5 h-3.5 fill-white" />
                </span>
                <span>on any bowl to save it here.</span>
              </p>
              <div className="mt-7">
                <Link
                  href="/app/menu"
                  className="inline-flex items-center justify-center px-6 py-3 rounded-2xl bg-[#6C0EAD] hover:bg-[#580B8E] text-white text-xs font-extrabold shadow-md transition"
                >
                  Explore Bowls
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <AnimatePresence>
                {enrichedItems.map((item, idx) => {
                  const accent = CARD_ACCENTS[idx % CARD_ACCENTS.length];
                  return (
                    <motion.div
                      key={item.ulid}
                      layout
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.92 }}
                      style={{ borderColor: accent.border }}
                      className="relative bg-white rounded-[26px] border-2 p-4 sm:p-5 shadow-sm overflow-hidden flex flex-col justify-between min-h-[175px]"
                    >
                      {/* Top Row: Title + Heart + Price Pill */}
                      <div className="flex items-start justify-between gap-2 relative z-10">
                        <div className="min-w-0 pr-2">
                          <h3 className="text-base sm:text-lg font-black text-neutral-900 leading-snug line-clamp-2">
                            {item.name}
                          </h3>
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span className="w-3 h-3 rounded-full bg-[#F47835]" />
                            <span className="w-3 h-3 rounded-full bg-[#41A64E]" />
                            <span className="w-3 h-3 rounded-full bg-[#FAD038]" />
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("impact");
                              toggleWishlist(item);
                            }}
                            aria-label="Remove from wishlist"
                            style={{ backgroundColor: accent.pill }}
                            className="w-8 h-8 rounded-full text-white flex items-center justify-center shadow-sm hover:opacity-90 cursor-pointer transition"
                          >
                            <Heart className="w-4 h-4 fill-white" />
                          </button>
                          <span
                            style={{ backgroundColor: accent.pill }}
                            className="px-3 py-1 rounded-full text-white text-xs font-extrabold shadow-sm"
                          >
                            From ₹{item.price}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Row: Macros + Bowl Image */}
                      <div className="flex items-end justify-between mt-4 relative z-10">
                        <div>
                          <p className="text-xs font-extrabold text-neutral-700 mb-1.5">
                            {item.calories} kcal
                          </p>
                          <div className="flex items-center gap-3 text-center">
                            <div>
                              <p className="text-sm font-black text-neutral-900 leading-none">
                                {item.protein}
                              </p>
                              <p className="text-[10px] italic text-neutral-500 mt-0.5">Protein</p>
                            </div>
                            <div>
                              <p className="text-sm font-black text-neutral-900 leading-none">
                                {item.carbs}
                              </p>
                              <p className="text-[10px] italic text-neutral-500 mt-0.5">Carb</p>
                            </div>
                            <div>
                              <p className="text-sm font-black text-neutral-900 leading-none">
                                {item.fiber}
                              </p>
                              <p className="text-[10px] italic text-neutral-500 mt-0.5">Fiber</p>
                            </div>
                            <div>
                              <p className="text-sm font-black text-neutral-900 leading-none">
                                {item.fat}
                              </p>
                              <p className="text-[10px] italic text-neutral-500 mt-0.5">Fat</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic("success");
                              addBowl(
                                {
                                  bowl_ulid: item.ulid,
                                  name: item.name,
                                  price: item.price,
                                  calories: item.calories,
                                  protein: item.protein,
                                  carbs: item.carbs,
                                  fat: item.fat,
                                  image_url: item.image_url,
                                  meal_slot: item.meal_slot,
                                },
                                1
                              );
                            }}
                            className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold cursor-pointer transition"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add to Cart</span>
                          </button>
                        </div>

                        <div
                          style={{ backgroundColor: accent.tint }}
                          className="w-28 h-28 rounded-full flex items-center justify-center shrink-0 -mr-5 -mb-5 p-1.5"
                        >
                          <img
                            src={item.image_url || DEFAULT_BOWL_IMAGE}
                            alt={item.name}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).src = DEFAULT_BOWL_IMAGE;
                            }}
                            className="w-full h-full rounded-full object-cover shadow-md"
                          />
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Soft Cream Bottom Waves on Empty State */}
        {isEmpty && (
          <svg
            viewBox="0 0 400 120"
            preserveAspectRatio="none"
            className="w-full h-28 text-[#FFF5CC] pointer-events-none"
          >
            <path
              d="M0 20 Q 40 0, 80 20 T 160 20 T 240 20 T 320 20 T 400 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
            />
            <path
              d="M0 55 Q 40 35, 80 55 T 160 55 T 240 55 T 320 55 T 400 55"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
            />
            <path
              d="M0 90 Q 40 70, 80 90 T 160 90 T 240 90 T 320 90 T 400 90"
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
            />
          </svg>
        )}
      </div>
    </CustomerAppShell>
  );
}
