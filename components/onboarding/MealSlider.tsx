"use client";

import React, { useRef, useState } from "react";
import { triggerHaptic } from "@/lib/haptics";

export interface MealCombo {
  slots: string[];
  badges: { letter: string; label: string; color: string }[];
}

export interface MealFrequencyOption {
  count: number;
  slots: string[];
  badges: { letter: string; label: string; color: string }[];
  combos: MealCombo[];
}

const BADGE_B = { letter: "B", label: "Breakfast", color: "bg-[#FACC15] text-neutral-900" };
const BADGE_L = { letter: "L", label: "Lunch", color: "bg-[#E6683B] text-white" };
const BADGE_D = { letter: "D", label: "Dinner", color: "bg-[#6C0EAD] text-white" };

export const MEAL_FREQUENCY_OPTIONS: MealFrequencyOption[] = [
  {
    count: 3,
    slots: ["breakfast", "lunch", "dinner"],
    badges: [BADGE_B, BADGE_L, BADGE_D],
    combos: [{ slots: ["breakfast", "lunch", "dinner"], badges: [BADGE_B, BADGE_L, BADGE_D] }],
  },
  {
    count: 2,
    slots: ["lunch", "dinner"],
    badges: [BADGE_L, BADGE_D],
    combos: [
      { slots: ["breakfast", "lunch"], badges: [BADGE_B, BADGE_L] },
      { slots: ["lunch", "dinner"], badges: [BADGE_L, BADGE_D] },
      { slots: ["breakfast", "dinner"], badges: [BADGE_B, BADGE_D] },
    ],
  },
  {
    count: 1,
    slots: ["lunch"],
    badges: [BADGE_L],
    combos: [
      { slots: ["breakfast"], badges: [BADGE_B] },
      { slots: ["lunch"], badges: [BADGE_L] },
      { slots: ["dinner"], badges: [BADGE_D] },
    ],
  },
];

function slotsMatch(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((s, idx) => s === b[idx]);
}

export interface MealSliderProps {
  value: number;
  selectedSlots?: string[];
  onChange: (count: number, slots: string[]) => void;
}

export function MealSlider({ value, selectedSlots, onChange }: MealSliderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const clampedValue = value >= 3 ? 3 : value <= 1 ? 1 : 2;
  const activeIndex = MEAL_FREQUENCY_OPTIONS.findIndex((o) => o.count === clampedValue);
  const safeIdx = activeIndex === -1 ? 0 : activeIndex;
  const maxIdx = MEAL_FREQUENCY_OPTIONS.length - 1;
  const fillPercent = ((maxIdx - safeIdx) / maxIdx) * 100;

  const pickFromClientY = (clientY: number) => {
    const track = trackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    const idx = Math.round(rel * maxIdx);
    const opt = MEAL_FREQUENCY_OPTIONS[idx];
    if (opt && opt.count !== clampedValue) {
      triggerHaptic("digit");
      onChange(opt.count, opt.slots);
    }
  };

  return (
    <div className="w-full max-w-[330px] mx-auto flex items-stretch gap-4 py-2 select-none">
      {/* Left Vertical Draggable Slider Track */}
      <div
        ref={trackRef}
        onPointerDown={(e) => {
          setIsDragging(true);
          e.currentTarget.setPointerCapture(e.pointerId);
          pickFromClientY(e.clientY);
        }}
        onPointerMove={(e) => {
          if (!isDragging) return;
          pickFromClientY(e.clientY);
        }}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        className="relative w-12 flex flex-col items-center justify-between py-4 shrink-0 touch-none cursor-grab active:cursor-grabbing"
      >
        <div className="pointer-events-none absolute top-6 bottom-6 w-2 rounded-full bg-[#C4B5FD]/60" />
        <div
          className="pointer-events-none absolute bottom-6 w-2 rounded-full bg-[#6C0EAD] transition-all duration-200"
          style={{ height: `calc((100% - 48px) * ${fillPercent / 100})` }}
        />

        {MEAL_FREQUENCY_OPTIONS.map((opt) => {
          const isSelected = opt.count === clampedValue;
          return (
            <button
              key={opt.count}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                onChange(opt.count, opt.slots);
              }}
              aria-label={`${opt.count} meal${opt.count > 1 ? "s" : ""} per day`}
              className="relative z-10 w-10 h-10 flex items-center justify-center cursor-pointer focus:outline-none"
            >
              {isSelected ? (
                <div className="w-9 h-9 rounded-full bg-[#6C0EAD] text-white font-black text-base flex items-center justify-center shadow-lg ring-4 ring-[#6C0EAD]/20 transition-transform scale-110">
                  {opt.count}
                </div>
              ) : (
                <div className="w-3 h-3 rounded-full bg-white border-2 border-[#A78BFA] hover:scale-125 transition-transform" />
              )}
            </button>
          );
        })}
      </div>

      {/* Right Meal Slot Combos */}
      <div className="flex-1 flex flex-col justify-between gap-3 py-1">
        {MEAL_FREQUENCY_OPTIONS.map((opt) => {
          const isSelected = opt.count === clampedValue;
          const activeComboSlots =
            isSelected && selectedSlots && selectedSlots.length === opt.count
              ? selectedSlots
              : opt.slots;

          return (
            <div
              key={opt.count}
              onClick={() => {
                if (!isSelected) {
                  triggerHaptic("selection");
                  onChange(opt.count, opt.slots);
                }
              }}
              className={`p-2.5 rounded-2xl transition-all border ${
                isSelected
                  ? "bg-purple-50/90 border-[#6C0EAD]/30 shadow-sm"
                  : "bg-transparent border-transparent opacity-65 hover:opacity-100 cursor-pointer"
              }`}
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {opt.combos.map((combo, cIdx) => {
                  const isComboActive = isSelected && slotsMatch(activeComboSlots, combo.slots);
                  return (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic("selection");
                        onChange(opt.count, combo.slots);
                      }}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl border transition cursor-pointer ${
                        isComboActive
                          ? "bg-white border-[#6C0EAD] shadow-xs scale-[1.03]"
                          : "bg-white/60 border-gray-200/80 hover:bg-white"
                      }`}
                    >
                      {combo.badges.map((b, bIdx) => (
                        <span
                          key={bIdx}
                          title={b.label}
                          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center font-extrabold text-[11px] shadow-2xs ${b.color}`}
                        >
                          {b.letter}
                        </span>
                      ))}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
