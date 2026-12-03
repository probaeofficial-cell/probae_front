"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import {
  OnboardingHeader,
  OnboardingFooter,
  TumblerPicker,
  HeightRuler,
  WeightScale,
  MealSlider,
  CalorieSplitBar,
  MEAL_FREQUENCY_OPTIONS,
} from "@/components/onboarding";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { customerEndpoints } from "@/lib/customerApiService";
import { getEnquiryForPatch } from "@/lib/patchHelper";
import { getDeviceFingerprint } from "@/lib/fingerprint";
import { triggerHaptic } from "@/lib/haptics";

function calculateMifflinPreview(data: {
  sex: string;
  age: number;
  heightCm: number;
  weightKg: number;
  activityLevel: string;
  goal: string;
}) {
  const sexL = data.sex.toLowerCase();
  const offset = sexL === "male" ? 5 : sexL === "female" ? -161 : -78;
  const bmr = 10 * data.weightKg + 6.25 * data.heightCm - 5 * data.age + offset;

  const al = data.activityLevel.toLowerCase();
  let mult = 1.2;
  if (al.includes("lightly")) mult = 1.375;
  else if (al.includes("moderately") || al === "active") mult = 1.55;
  else if (al.includes("very")) mult = 1.725;
  else if (al.includes("extremely")) mult = 1.9;

  const tdeeRaw = Math.round(bmr * mult);
  const g = data.goal.toLowerCase();
  let adjustment = 0;
  if (g.includes("loss")) adjustment = -500;
  else if (g.includes("gain")) adjustment = 300;

  let total = tdeeRaw + adjustment;
  if (sexL === "male" && total < 1500) total = 1500;
  if (sexL !== "male" && total < 1200) total = 1200;
  total = Math.round(total);

  const pFactor = al.includes("very") || al.includes("extremely") ? 2.0 : al.includes("moderately") ? 1.5 : 1.2;
  const protein = Math.round(data.weightKg * pFactor);
  const fat = Math.round((total * 0.25) / 9);
  const carbs = Math.max(0, Math.round((total - protein * 4 - fat * 9) / 4));

  return { total, tdeeRaw, adjustment, protein, carbs, fat };
}

function defaultSplitForSlots(slots: string[]): Record<string, number> {
  if (slots.length === 2) return { lunch: 55, dinner: 45 };
  if (slots.length === 3) return { breakfast: 25, lunch: 45, dinner: 30 };
  if (slots.length === 4) return { breakfast: 25, lunch: 40, snack: 10, dinner: 25 };
  if (slots.length === 5) {
    return { breakfast: 20, morning_snack: 10, lunch: 35, snack: 10, dinner: 25 };
  }
  const even = Math.floor(100 / slots.length);
  const out: Record<string, number> = {};
  slots.forEach((s, idx) => {
    out[s] = idx === 0 ? 100 - even * (slots.length - 1) : even;
  });
  return out;
}

function ProfileSetupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromPlan = searchParams.get("from") === "plan";

  // Screen 0..11 (0 = Unlock Hook, 1..10 = Steps 01..10, 11 = Complete)
  const [screen, setScreen] = useState(0);
  const [name, setName] = useState("");
  const [sex, setSex] = useState("male");
  const [age, setAge] = useState(25);
  const [heightCm, setHeightCm] = useState(170);
  const [weightKg, setWeightKg] = useState(75);
  const [activityLevel, setActivityLevel] = useState("Moderately Active");
  const [goal, setGoal] = useState("Fat Loss");
  const [mealFrequency, setMealFrequency] = useState(3);
  const [mealSlots, setMealSlots] = useState<string[]>(["breakfast", "lunch", "dinner"]);
  const [calorieSplit, setCalorieSplit] = useState<Record<string, number>>({
    breakfast: 25,
    lunch: 45,
    dinner: 30,
  });
  const [probaeTarget, setProbaeTarget] = useState<number | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [isPatched, setIsPatched] = useState(false);
  const draftHydratedRef = useRef(false);

  const DRAFT_KEY = "probae_profile_setup_draft_v1";

  // Hydrate from localStorage draft first, then auto-patch from enquiry/profile
  useEffect(() => {
    let restoredFromDraft = false;
    try {
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      if (rawDraft) {
        const d = JSON.parse(rawDraft);
        const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
        if (d && (!d.updatedAt || Date.now() - d.updatedAt < maxAgeMs)) {
          if (typeof d.screen === "number" && d.screen >= 0 && d.screen <= 10) {
            setScreen(d.screen);
          }
          if (typeof d.name === "string") setName(d.name);
          if (typeof d.sex === "string") setSex(d.sex);
          if (typeof d.age === "number") setAge(Math.max(14, Math.min(99, d.age)));
          if (typeof d.heightCm === "number") setHeightCm(Math.max(120, Math.min(220, d.heightCm)));
          if (typeof d.weightKg === "number") setWeightKg(Math.max(35, Math.min(180, d.weightKg)));
          if (typeof d.activityLevel === "string") setActivityLevel(d.activityLevel);
          if (typeof d.goal === "string") setGoal(d.goal);
          if (typeof d.probaeTarget === "number" && d.probaeTarget >= 300) {
            setProbaeTarget(d.probaeTarget);
          }
          if (Array.isArray(d.mealSlots)) {
            const validSlots = d.mealSlots.filter((s: string) =>
              ["breakfast", "lunch", "dinner"].includes(s)
            );
            if (validSlots.length >= 1 && validSlots.length <= 3) {
              setMealSlots(validSlots);
              setMealFrequency(validSlots.length);
              if (d.calorieSplit && typeof d.calorieSplit === "object") {
                setCalorieSplit(d.calorieSplit);
              } else {
                setCalorieSplit(defaultSplitForSlots(validSlots));
              }
            }
          }
          restoredFromDraft = true;
        }
      }
    } catch {
      // Ignore corrupt draft
    }

    const patch = getEnquiryForPatch();
    if (patch && !restoredFromDraft) {
      if (patch.name) setName(patch.name);
      const md = patch.meta_data || {};
      if (md.sex) setSex(String(md.sex).toLowerCase());
      if (md.age) setAge(Math.max(14, Math.min(99, Number(md.age) || 25)));
      if (md.height) setHeightCm(Math.max(120, Math.min(220, Number(md.height) || 170)));
      if (md.weight) setWeightKg(Math.max(35, Math.min(180, Number(md.weight) || 75)));
      if (md.activityLevel) setActivityLevel(String(md.activityLevel));
      if (md.goal) setGoal(String(md.goal));
      if (Array.isArray(md.mealSlots) && md.mealSlots.length >= 2) {
        const mapped: string[] = md.mealSlots.map((s: string) => {
          const low = s.toLowerCase();
          if (low.includes("b-fast") || low.includes("breakfast")) return "breakfast";
          if (low.includes("lunch")) return "lunch";
          if (low.includes("dinner")) return "dinner";
          return "snack";
        });
        const unique = Array.from(new Set<string>(mapped));
        if (unique.length >= 2 && unique.length <= 5) {
          setMealSlots(unique);
          setMealFrequency(unique.length);
          setCalorieSplit(defaultSplitForSlots(unique));
        }
      }
      setIsPatched(true);
    }

    const token = typeof window !== "undefined" ? localStorage.getItem("customer_token") : null;
    if (token) {
      customerEndpoints
        .getCustomerOnboardingProfile(token)
        .then((res: any) => {
          const p = res?.profile;
          if (!p) return;
          if (p.name && !p.name.startsWith("Customer ")) setName((prev) => prev || p.name);
          if (p.sex) setSex(String(p.sex).toLowerCase());
          if (p.age) setAge(Number(p.age));
          if (p.height) setHeightCm(Number(p.height));
          if (p.weight) setWeightKg(Number(p.weight));
          if (p.activity_level) setActivityLevel((prev) => prev || p.activity_level);
          if (p.goal) setGoal((prev) => prev || p.goal);
        })
        .catch(() => {});
    }

    draftHydratedRef.current = true;
  }, []);

  // Persist incomplete onboarding progress to localStorage so reloads on mobile/desktop resume cleanly
  useEffect(() => {
    if (!draftHydratedRef.current || screen >= 11) return;
    try {
      localStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          screen,
          name,
          sex,
          age,
          heightCm,
          weightKg,
          activityLevel,
          goal,
          mealFrequency,
          mealSlots,
          calorieSplit,
          probaeTarget,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    screen,
    name,
    sex,
    age,
    heightCm,
    weightKg,
    activityLevel,
    goal,
    mealFrequency,
    mealSlots,
    calorieSplit,
    probaeTarget,
  ]);

  const preview = useMemo(
    () =>
      calculateMifflinPreview({
        sex,
        age,
        heightCm,
        weightKg,
        activityLevel,
        goal,
      }),
    [sex, age, heightCm, weightKg, activityLevel, goal]
  );

  const effectiveProbaeTarget = probaeTarget ?? preview.total;

  const handleFinish = async () => {
    setIsSaving(true);
    setSaveError("");
    triggerHaptic("impact");

    const payload = {
      name: name.trim() || "Probae Member",
      sex,
      age,
      height: heightCm,
      weight: weightKg,
      activity_level: activityLevel,
      goal,
      meal_frequency: mealFrequency,
      meal_slots: mealSlots,
      calorie_split: calorieSplit,
      probae_target: effectiveProbaeTarget,
      fingerprint: getDeviceFingerprint() || undefined,
    };

    try {
      const token = localStorage.getItem("customer_token");
      if (token) {
        await customerEndpoints.saveCustomerOnboardingProfile(payload, token);
      } else {
        await customerEndpoints.saveGuestOnboardingProfile(payload);
      }
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
      window.dispatchEvent(new CustomEvent("customer-auth-changed"));
      triggerHaptic("success");
      setScreen(11);
    } catch (err: any) {
      triggerHaptic("error");
      setSaveError(err?.message || "Could not save your profile. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  // Wrapper card styling: edge-to-edge on mobile, dual-pane full showcase card on laptop/desktop
  const bgTheme =
    screen === 0 || screen === 4 || screen === 5
      ? "bg-[#6C0EAD] text-white"
      : screen === 2
      ? "bg-[#FAF6EB] text-neutral-900"
      : screen === 8
      ? "bg-[#EAF7EE] text-neutral-900"
      : "bg-white text-neutral-900";

  const stepProgressPct = screen === 0 ? 0 : screen >= 11 ? 100 : Math.round((screen / 10) * 100);

  return (
    <div className="min-h-screen w-full bg-[#F8F9FA] lg:bg-gradient-to-br lg:from-[#F8F9FB] lg:via-[#F1F3F7] lg:to-[#E9EDF4] flex items-center justify-center p-0 lg:p-8 xl:p-12 font-sans">
      <div className="w-full lg:max-w-5xl xl:max-w-6xl min-h-screen lg:min-h-[700px] lg:max-h-[840px] bg-white lg:rounded-[36px] shadow-none lg:shadow-[0_25px_70px_rgba(0,0,0,0.1),0_10px_25px_rgba(0,0,0,0.04)] flex flex-col lg:flex-row overflow-hidden relative border-0 lg:border border-neutral-200/90">
        {/* ================= DESKTOP LEFT BRAND & PROGRESS PANEL ================= */}
        <div className="hidden lg:flex lg:w-[40%] xl:w-[38%] bg-[#6C0EAD] text-white flex-col justify-between p-10 xl:p-12 relative overflow-hidden shrink-0 rounded-r-[40px]">
          <div className="relative z-20">
            <img
              src="/images/logos/probae-logo-white.svg"
              alt="Probae"
              className="h-8 w-auto object-contain mb-8"
            />
            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-[#FFD700] bg-white/10 px-3 py-1 rounded-full mb-4">
              {screen === 0
                ? "Nutrition Calibration"
                : screen >= 11
                ? "Profile Complete"
                : `Step ${String(screen).padStart(2, "0")} of 10`}
            </span>
            <h2 className="text-3xl xl:text-4xl font-black leading-tight mb-3">
              Built around <br /> your biology.
            </h2>
            <p className="text-white/80 text-sm leading-relaxed max-w-xs mb-6">
              We calibrate every meal to your Mifflin-St Jeor metabolic target and macro split.
            </p>

            {/* Progress Bar */}
            <div className="w-full max-w-xs mb-6">
              <div className="flex justify-between text-[11px] font-bold text-white/75 mb-1.5">
                <span>Profile Progress</span>
                <span>{stepProgressPct}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full bg-[#41A64E] rounded-full transition-all duration-300"
                  style={{ width: `${stepProgressPct}%` }}
                />
              </div>
            </div>

            {/* Live Biometric Summary Pills */}
            <div className="grid grid-cols-2 gap-2 max-w-xs text-xs">
              <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/15">
                <span className="text-[10px] text-white/65 block">Height / Weight</span>
                <span className="font-bold">
                  {heightCm} cm • {weightKg} kg
                </span>
              </div>
              <div className="bg-white/10 rounded-xl px-3 py-2 border border-white/15">
                <span className="text-[10px] text-white/65 block">Est. Daily Goal</span>
                <span className="font-bold text-[#FFD700]">{preview.total} kcal</span>
              </div>
            </div>
          </div>

          <div className="absolute right-[-10px] bottom-[-10px] w-48 h-48 pointer-events-none select-none z-10">
            <img
              src="/images/client-salad-bowl-hd.webp"
              alt="Probae Fresh Bowl"
              className="w-full h-full object-contain object-bottom-right"
            />
          </div>
        </div>

        {/* ================= RIGHT / MOBILE FULL CANVAS ================= */}
        <div
          className={`flex-1 min-h-screen lg:min-h-full flex flex-col justify-between overflow-y-auto relative transition-colors duration-300 ${bgTheme}`}
        >
        {/* ================= SCREEN 0: UNLOCK HOOK ================= */}
        {screen === 0 && (
          <div className="flex-1 flex flex-col justify-between">
            <div className="p-6 pt-6 flex-1 flex flex-col items-center justify-center text-center relative overflow-hidden">
              {/* Top Back Button */}
              <div className="w-full flex items-center justify-between relative z-20 mb-4">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic("selection");
                    router.push("/app");
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              </div>

              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                <div className="w-72 h-72 rounded-full border border-white/40" />
                <div className="absolute w-52 h-52 rounded-full border border-white/40" />
              </div>
              <h1 className="text-4xl font-black leading-tight text-[#FFD700] relative z-10">
                Unlock <br />
                <span className="text-white">your</span>{" "}
                <span className="inline-block bg-[#F97316] text-white text-xl px-3 py-1 rounded-lg -rotate-2">
                  Recovery.
                </span>
              </h1>
              <div className="mt-8 w-28 h-36 rounded-t-full bg-[#FFD700] flex items-center justify-center shadow-xl relative z-10">
                <div className="w-10 h-10 rounded-full bg-[#6C0EAD]/20" />
              </div>
            </div>

            <div className="bg-white text-neutral-900 rounded-t-[36px] px-7 pt-8 pb-8 shadow-2xl">
              {isPatched && (
                <div className="mb-4 px-3 py-2 rounded-xl bg-orange-50 border border-orange-200 text-xs font-bold text-orange-800">
                  We pre-filled your details from your plan experience — review or edit below!
                </div>
              )}
              <h2 className="text-2xl font-black text-neutral-900 leading-tight mb-2">
                Let’s build <br /> your nutrition profile
              </h2>
              <p className="text-xs font-semibold text-[#E6683B] mb-6">
                Takes 2 minutes. Changes how you eat forever.
              </p>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("impact");
                  setScreen(1);
                }}
                className="w-full py-4 rounded-2xl bg-[#F97316] hover:bg-[#ea640c] text-white font-black text-base shadow-lg transition active:scale-95 cursor-pointer"
              >
                Let’s Gooooooo!!
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("selection");
                  router.push("/app");
                }}
                className="w-full py-3 mt-2.5 rounded-2xl text-sm font-bold text-neutral-500 hover:text-neutral-800 hover:bg-neutral-100 transition cursor-pointer"
              >
                Do it later
              </button>
            </div>
          </div>
        )}

        {/* ================= SCREEN 1: NAME ================= */}
        {screen === 1 && (
          <>
            <OnboardingHeader
              title="Name"
              stepNumber={1}
              onBack={() => setScreen(0)}
              variant="light"
            />
            <div className="flex-1 flex flex-col items-center justify-center px-7 text-center">
              <h2 className="text-2xl font-black text-[#6C0EAD] mb-6">
                What should <br /> we call you?
              </h2>
              <input
                type="text"
                autoFocus
                placeholder="Your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full max-w-[280px] text-center py-3.5 px-5 rounded-2xl bg-[#F3EEFA] text-[#6C0EAD] font-bold text-lg outline-none focus:ring-2 focus:ring-[#6C0EAD]"
              />
              <div className="mt-5 w-11 h-11 rounded-full border border-purple-200 flex items-center justify-center text-xl shadow-xs">
                👋
              </div>
            </div>
            <OnboardingFooter
              onBack={() => setScreen(0)}
              onContinue={() => setScreen(2)}
              continueDisabled={!name.trim()}
            />
          </>
        )}

        {/* ================= SCREEN 2: GENDER ================= */}
        {screen === 2 && (
          <>
            <OnboardingHeader
              title="Gender"
              stepNumber={2}
              onBack={() => setScreen(1)}
              variant="cream"
            />
            <div className="flex-1 flex flex-col justify-center px-7">
              <h2 className="text-2xl font-black text-[#6C0EAD] text-center mb-6">
                How do you <br /> Identify?
              </h2>
              <div className="space-y-3">
                {[
                  { id: "male", label: "Male", emoji: "👦" },
                  { id: "female", label: "Female", emoji: "👧" },
                  { id: "other", label: "Other", emoji: "🧑" },
                  { id: "unspecified", label: "Prefer not to say", emoji: "🥷" },
                ].map((opt) => {
                  const active = sex === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        setSex(opt.id);
                      }}
                      className={`w-full flex items-center justify-between px-5 py-3.5 rounded-2xl border transition cursor-pointer ${
                        active
                          ? "bg-[#E6683B] border-[#E6683B] text-white shadow-md"
                          : "bg-white border-orange-200 text-[#E6683B] hover:bg-orange-50"
                      }`}
                    >
                      <span className="font-bold text-sm">{opt.label}</span>
                      <span className="text-xl">{opt.emoji}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <OnboardingFooter onBack={() => setScreen(1)} onContinue={() => setScreen(3)} />
          </>
        )}

        {/* ================= SCREEN 3: AGE ================= */}
        {screen === 3 && (
          <>
            <OnboardingHeader
              title="Age"
              stepNumber={3}
              onBack={() => setScreen(2)}
              variant="light"
            />
            <div className="flex-1 flex flex-col items-center justify-center px-6">
              <h2 className="text-2xl font-black text-[#6C0EAD] mb-2">How old are you?</h2>
              <TumblerPicker value={age} onChange={setAge} />
              <p className="text-[11px] text-neutral-500 text-center max-w-[230px] mt-2">
                Your age helps us calculate your exact resting metabolic rate.
              </p>
            </div>
            <OnboardingFooter onBack={() => setScreen(2)} onContinue={() => setScreen(4)} />
          </>
        )}

        {/* ================= SCREEN 4: HEIGHT ================= */}
        {screen === 4 && (
          <>
            <OnboardingHeader
              title="Height"
              stepNumber={4}
              onBack={() => setScreen(3)}
              variant="purple"
            />
            <div className="flex-1 flex flex-col items-center justify-center px-6">
              <h2 className="text-2xl font-black text-white mb-4">How tall are you?</h2>
              <HeightRuler valueCm={heightCm} onChange={setHeightCm} />
            </div>
            <OnboardingFooter
              onBack={() => setScreen(3)}
              onContinue={() => setScreen(5)}
              variant="purple"
            />
          </>
        )}

        {/* ================= SCREEN 5: WEIGHT ================= */}
        {screen === 5 && (
          <>
            <OnboardingHeader
              title="Weight"
              stepNumber={5}
              onBack={() => setScreen(4)}
              variant="purple"
            />
            <div className="flex-1 flex flex-col items-center justify-center px-6">
              <h2 className="text-2xl font-black text-white text-center mb-4">
                What’s your <br /> current weight?
              </h2>
              <WeightScale valueKg={weightKg} onChange={setWeightKg} />
            </div>
            <OnboardingFooter
              onBack={() => setScreen(4)}
              onContinue={() => setScreen(6)}
              variant="purple"
            />
          </>
        )}

        {/* ================= SCREEN 6: ACTIVITY LEVEL ================= */}
        {screen === 6 && (
          <>
            <OnboardingHeader
              title="Activity Level"
              stepNumber={6}
              onBack={() => setScreen(5)}
              variant="light"
            />
            <div className="flex-1 flex flex-col justify-center px-6">
              <h2 className="text-xl font-black text-[#6C0EAD] text-center mb-4">
                How active are you <br /> on a typical week?
              </h2>
              <div className="space-y-2.5">
                {[
                  { id: "Sedentary", desc: "Desk job, little to no exercise", emoji: "💻" },
                  { id: "Lightly Active", desc: "Light movement 1–3 days/week", emoji: "🚶" },
                  { id: "Moderately Active", desc: "Moderate exercise 3–5 days/week", emoji: "🏃" },
                  { id: "Very Active", desc: "Intense training 6–7 days/week", emoji: "🤸" },
                  { id: "Extremely Active", desc: "Physical job or twice-daily training", emoji: "🏋️" },
                ].map((opt) => {
                  const active = activityLevel.toLowerCase() === opt.id.toLowerCase();
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("selection");
                        setActivityLevel(opt.id);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-[#6C0EAD] border-[#6C0EAD] text-white shadow-md"
                          : "bg-white border-purple-200 text-[#6C0EAD] hover:bg-purple-50"
                      }`}
                    >
                      <div>
                        <p className="font-extrabold text-sm">{opt.id}</p>
                        <p className={`text-[11px] ${active ? "text-white/80" : "text-orange-500"}`}>
                          {opt.desc}
                        </p>
                      </div>
                      <span className="text-xl">{opt.emoji}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <OnboardingFooter onBack={() => setScreen(5)} onContinue={() => setScreen(7)} />
          </>
        )}

        {/* ================= SCREEN 7: GOAL SELECTION ================= */}
        {screen === 7 && (
          <>
            <OnboardingHeader
              title="Goal Selection"
              stepNumber={7}
              onBack={() => setScreen(6)}
              variant="light"
            />
            <div className="flex-1 flex flex-col justify-center px-6">
              <h2 className="text-xl font-black text-[#6C0EAD] text-center mb-4">
                What’s your main <br /> goal right now?
              </h2>
              <div className="space-y-3 mb-5">
                {[
                  { id: "Fat Loss", desc: "Eat in a calorie deficit. Burn more.", emoji: "🔥" },
                  { id: "Maintenance", desc: "Eat at your TDEE. Stay balanced.", emoji: "⚖️" },
                  { id: "Muscle Gain", desc: "Eat in a calorie surplus. Build & grow.", emoji: "💪" },
                ].map((opt) => {
                  const active = goal.toLowerCase().includes(opt.id.toLowerCase().split(" ")[0]);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic("impact");
                        setGoal(opt.id);
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3.5 rounded-2xl border text-left transition cursor-pointer ${
                        active
                          ? "bg-[#581C87] border-[#581C87] text-white shadow-md"
                          : "bg-white border-purple-200 text-[#6C0EAD] hover:bg-purple-50"
                      }`}
                    >
                      <div>
                        <p className="font-extrabold text-sm">{opt.id}</p>
                        <p className={`text-[11px] ${active ? "text-white/80" : "text-orange-500"}`}>
                          {opt.desc}
                        </p>
                      </div>
                      <span className="text-xl">{opt.emoji}</span>
                    </button>
                  );
                })}
              </div>

              {/* Live TDEE Preview Banner */}
              <div className="rounded-2xl bg-[#41A64E] text-white p-4 flex items-center justify-between shadow-md">
                <div>
                  <p className="text-[11px] font-bold opacity-90">Your Goals</p>
                  <p className="text-lg font-black tabular-nums">~{preview.total.toLocaleString()} kcal/day</p>
                </div>
                <div className="bg-white text-[#41A64E] rounded-xl px-3 py-1.5 text-center">
                  <p className="text-sm font-black leading-none">
                    {preview.adjustment > 0 ? `+${preview.adjustment}` : preview.adjustment}
                  </p>
                  <p className="text-[9px] font-bold uppercase mt-0.5">from TDEE</p>
                </div>
              </div>
            </div>
            <OnboardingFooter
              onBack={() => setScreen(6)}
              onContinue={() => setScreen(8)}
              variant="dark-back"
            />
          </>
        )}

        {/* ================= SCREEN 8: CALORIE REVEAL & PROBAE TARGET ================= */}
        {screen === 8 && (
          <>
            <OnboardingHeader
              title="Daily Target"
              stepNumber={8}
              onBack={() => setScreen(7)}
              variant="light"
            />
            <div className="flex-1 flex flex-col justify-center px-5 sm:px-6 space-y-4">
              {/* Total Daily Calorie Goal Card */}
              <div className="rounded-3xl bg-gradient-to-br from-[#41A64E] to-[#1E873B] text-white p-5 text-center shadow-lg">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold mb-2">
                  <span>🎉</span>
                  <span>Your Daily Calorie Goal</span>
                </div>
                <p className="text-3xl sm:text-4xl font-black tabular-nums">
                  {preview.total.toLocaleString()} kcal
                </p>
                <div className="mt-2.5 flex items-center justify-center gap-3 text-[11px] font-bold text-white/90">
                  <span>Protein: {preview.protein}g</span>
                  <span>•</span>
                  <span>Carbs: {preview.carbs}g</span>
                  <span>•</span>
                  <span>Fat: {preview.fat}g</span>
                </div>
              </div>

              {/* Probae Preferred Calorie Target Selector */}
              <div className="rounded-3xl bg-white p-5 shadow-md border border-emerald-100 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-black text-neutral-900">
                      How much from Probae?
                    </p>
                    <p className="text-[10.5px] text-neutral-500">
                      Select the daily calories you want to order from us
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-purple-50 text-[#6C0EAD] text-[10px] font-extrabold shrink-0">
                    {Math.round((effectiveProbaeTarget / Math.max(1, preview.total)) * 100)}% of goal
                  </span>
                </div>

                {/* Stepper + Big Readout */}
                <div className="flex items-center justify-between bg-[#F8F6FC] rounded-2xl px-4 py-3 border border-purple-100">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("digit");
                      setProbaeTarget(Math.max(400, effectiveProbaeTarget - 50));
                    }}
                    className="w-9 h-9 rounded-xl bg-white border border-purple-200 text-[#6C0EAD] font-black text-lg flex items-center justify-center shadow-2xs cursor-pointer active:scale-95 transition"
                    aria-label="Decrease Probae calories"
                  >
                    −
                  </button>
                  <div className="text-center">
                    <p className="text-2xl font-black text-[#6C0EAD] tabular-nums leading-none">
                      {effectiveProbaeTarget.toLocaleString()} kcal
                    </p>
                    <p className="text-[10px] font-bold text-neutral-400 mt-1">
                      Probae daily bowl target
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic("digit");
                      setProbaeTarget(
                        Math.min(Math.max(preview.total, 3500), effectiveProbaeTarget + 50)
                      );
                    }}
                    className="w-9 h-9 rounded-xl bg-white border border-purple-200 text-[#6C0EAD] font-black text-lg flex items-center justify-center shadow-2xs cursor-pointer active:scale-95 transition"
                    aria-label="Increase Probae calories"
                  >
                    +
                  </button>
                </div>

                {/* Range Slider */}
                <input
                  type="range"
                  min={400}
                  max={Math.max(preview.total, 2500)}
                  step={50}
                  value={Math.min(Math.max(preview.total, 2500), Math.max(400, effectiveProbaeTarget))}
                  onChange={(e) => {
                    triggerHaptic("digit");
                    setProbaeTarget(Number(e.target.value));
                  }}
                  className="w-full accent-[#6C0EAD] cursor-pointer"
                />

                {/* Quick Percentage Presets */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "50%", pct: 0.5 },
                    { label: "75%", pct: 0.75 },
                    { label: "100% Full", pct: 1 },
                  ].map((preset) => {
                    const presetKcal = Math.max(
                      400,
                      Math.round((preview.total * preset.pct) / 50) * 50
                    );
                    const isSelected = Math.abs(effectiveProbaeTarget - presetKcal) <= 25;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          triggerHaptic("selection");
                          setProbaeTarget(presetKcal);
                        }}
                        className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border transition cursor-pointer ${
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
              </div>
            </div>
            <OnboardingFooter
              onBack={() => setScreen(7)}
              onContinue={() => setScreen(9)}
              variant="dark-back"
            />
          </>
        )}

        {/* ================= SCREEN 9: MEAL FREQUENCY ================= */}
        {screen === 9 && (
          <>
            <OnboardingHeader
              title="Meal Frequency"
              stepNumber={9}
              onBack={() => setScreen(8)}
              variant="light"
            />
            <div className="flex-1 flex flex-col justify-center px-6">
              <h2 className="text-xl font-black text-[#6C0EAD] text-center mb-4">
                How many times <br /> do you eat per day?
              </h2>
              <MealSlider
                value={mealFrequency}
                selectedSlots={mealSlots}
                onChange={(count, slots) => {
                  setMealFrequency(count);
                  setMealSlots(slots);
                  setCalorieSplit(defaultSplitForSlots(slots));
                }}
              />
            </div>
            <OnboardingFooter
              onBack={() => setScreen(8)}
              onContinue={() => setScreen(10)}
              variant="dark-back"
            />
          </>
        )}

        {/* ================= SCREEN 10: CALORIE SPLIT ================= */}
        {screen === 10 && (
          <>
            <OnboardingHeader
              title="Calorie Split Customization"
              stepNumber={10}
              onBack={() => setScreen(9)}
              variant="light"
            />
            <div className="flex-1 flex flex-col justify-center px-6">
              <h2 className="text-xl font-black text-[#6C0EAD] text-center mb-5">
                How do you want to <br /> split your calories?
              </h2>
              <CalorieSplitBar
                slots={mealSlots}
                totalCalories={effectiveProbaeTarget}
                split={calorieSplit}
                onChange={setCalorieSplit}
              />
              <p className="text-[11px] text-neutral-500 text-center mt-4">
                We’ve suggested a smart default. Drag dividers to match how you eat.
              </p>
              {saveError && (
                <p className="text-xs font-bold text-red-600 text-center mt-3">{saveError}</p>
              )}
            </div>
            <OnboardingFooter
              onBack={() => setScreen(9)}
              onContinue={handleFinish}
              continueLabel="Finish"
              isLoading={isSaving}
              variant="dark-back"
            />
          </>
        )}

        {/* ================= SCREEN 11: COMPLETE ================= */}
        {screen === 11 && (
          <div className="flex-1 flex flex-col justify-between px-6 pb-8 bg-white text-center relative">
            {/* Top-left circular back button on white area */}
            <button
              type="button"
              onClick={() => setScreen(10)}
              aria-label="Go back"
              className="absolute top-[max(2.75rem,calc(env(safe-area-inset-top)+0.75rem))] sm:top-6 left-5 w-8 h-8 rounded-full border-2 border-neutral-800 text-neutral-800 bg-white flex items-center justify-center hover:bg-neutral-50 transition cursor-pointer z-20"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            {/* Centered Vertical Green Banner Card (flush to top) */}
            <div className="flex-1 flex flex-col items-center">
              <div
                style={{
                  background: "linear-gradient(180deg, #4AB857 0%, #379A43 100%)",
                }}
                className="w-full max-w-[270px] sm:max-w-[300px] rounded-b-[28px] pt-[max(3.5rem,calc(env(safe-area-inset-top)+1.5rem))] sm:pt-10 px-5 flex flex-col items-center justify-between shadow-xl overflow-hidden flex-1 max-h-[520px]"
              >
                <div className="flex flex-col items-center">
                  <h2 className="text-lg font-extrabold text-white leading-tight">
                    Onboarding
                    <br />
                    Complete
                  </h2>
                  {/* Double Yellow Wavy Underline */}
                  <svg
                    width="88"
                    height="14"
                    viewBox="0 0 88 14"
                    fill="none"
                    className="mt-2 mb-7"
                  >
                    <path
                      d="M2 4C8 1 13 1 19 4C25 7 30 7 36 4C42 1 47 1 53 4C59 7 64 7 70 4C76 1 81 1 86 4"
                      stroke="#FDE047"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M2 10C8 7 13 7 19 10C25 13 30 13 36 10C42 7 47 7 53 10C59 13 64 13 70 10C76 7 81 7 86 10"
                      stroke="#FDE047"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />
                  </svg>

                  {/* White Clap Badge */}
                  <div className="w-16 h-16 rounded-full bg-white text-3xl flex items-center justify-center mb-5 shadow-md ring-4 ring-white/25">
                    👏
                  </div>

                  <p className="text-base font-bold text-white/95">You’re all set,</p>
                  <h3 className="text-3xl font-black text-white mt-0.5 tracking-tight">
                    {name.trim() || "Friend"}
                  </h3>
                </div>

                {/* Transparent Salad Bowl Illustration flush at bottom of green banner */}
                <img
                  src="/images/salad-bowl-transparent.png"
                  alt="Fresh Probae Salad"
                  className="w-full max-w-[260px] max-h-44 object-contain object-bottom mt-4 -mb-2 drop-shadow-lg"
                />
              </div>
            </div>

            {/* Bottom Purple CTA on White Canvas */}
            <div className="pt-6 max-w-sm w-full mx-auto">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic("success");
                  router.push(fromPlan ? "/onboarding?verified=true" : "/app");
                }}
                className="w-full py-4 rounded-2xl bg-[#6C0EAD] hover:bg-[#580b92] text-white font-bold text-base shadow-lg transition cursor-pointer active:scale-[0.99]"
              >
                {fromPlan ? "Continue to My Plan" : "Start Exploring Bowls"}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}

export default function ProfileSetupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA]">
          <BowlLoader className="w-10 h-10 text-[#6C0EAD]" />
        </div>
      }
    >
      <ProfileSetupContent />
    </Suspense>
  );
}
