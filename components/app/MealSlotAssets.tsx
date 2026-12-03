"use client";

import React from "react";

export interface MealSlotConfig {
  id: string;
  label: string;
  time: string;
  color: string;
  headerText: string;
  border: string;
  unitLabel: string;
}

export const MEAL_SLOTS: MealSlotConfig[] = [
  {
    id: "B",
    label: "Breakfast",
    time: "08:00 - 10:00am",
    color: "#FAD038",
    headerText: "text-neutral-900",
    border: "ring-2 ring-[#FAD038]",
    unitLabel: "400 Kcal",
  },
  {
    id: "L",
    label: "Lunch",
    time: "12:00 - 2:00pm",
    color: "#F47835",
    headerText: "text-white",
    border: "ring-2 ring-[#F47835]",
    unitLabel: "400 Kcal",
  },
  {
    id: "S",
    label: "Snacks",
    time: "All Day - Any Time",
    color: "#55C443",
    headerText: "text-white",
    border: "ring-2 ring-[#55C443]",
    unitLabel: "400 Kcal",
  },
  {
    id: "D",
    label: "Dinner",
    time: "07:00 - 10:00pm",
    color: "#7E3AF2",
    headerText: "text-white",
    border: "ring-2 ring-[#7E3AF2]",
    unitLabel: "400 Kcal",
  },
  {
    id: "DR",
    label: "Drinks",
    time: "All day - Any Time",
    color: "#F6925C",
    headerText: "text-white",
    border: "ring-2 ring-[#F6925C]",
    unitLabel: "2000 ml",
  },
];

export function SlotWatermarkIcon({ id, color }: { id: string; color: string }) {
  if (id === "B") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className="w-14 h-14">
        <circle cx="38" cy="38" r="11" stroke={color} strokeWidth="5.5" />
        <path
          d="M38 14v7M38 55v7M14 38h7M55 38h7M21 21l5 5M50 50l5 5M55 21l-5 5M26 50l-5 5"
          stroke={color}
          strokeWidth="5.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === "L") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className="w-14 h-14">
        <path
          d="M36 12l5.5 10.5L53 20l-2.5 11.5L60 38l-9.5 6.5L53 56l-11.5-2.5L36 64l-5.5-10.5L19 56l2.5-11.5L12 38l9.5-6.5L19 20l11.5 2.5L36 12z"
          stroke={color}
          strokeWidth="5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === "S") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className="w-14 h-14">
        <path
          d="M37 22c-6 0-14 4-14 16 0 11 7 19 14 19 3 0 4.5-1 6-1s3 1 6 1c7 0 12-8 12-19 0-12-7-16-14-16-2.5 0-4 1-5 1s-2.5-1-5-1z"
          stroke={color}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        <path
          d="M42 22c0-5 3-9 7-11M41 18c-3-6-9-9-15-8 1 6 5 10 12 10"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === "D") {
    return (
      <svg viewBox="0 0 64 64" fill="none" className="w-14 h-14">
        <path
          d="M44 15c-11.5 0-21 9.5-21 21s9.5 21 21 21c4.8 0 9.2-1.6 12.7-4.3-2.5.8-5.1 1.3-7.9 1.3-11.5 0-20.8-9.3-20.8-20.8 0-8.6 5.2-16 12.7-19.2 1.1-.6 2.2-1 3.3-1z"
          stroke={color}
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none" className="w-14 h-14">
      <path
        d="M18 16h34l-5 42H23L18 16z"
        stroke={color}
        strokeWidth="5.5"
        strokeLinejoin="round"
      />
      <path
        d="M21 31c5-3 10-3 15 0s10 3 14 0"
        stroke={color}
        strokeWidth="5"
        strokeLinecap="round"
      />
    </svg>
  );
}
