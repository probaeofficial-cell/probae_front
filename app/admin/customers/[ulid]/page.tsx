"use client";
import { CustomScheduleBuilder } from "@/components/admin/CustomScheduleBuilder";

import { BowlLoader } from "@/components/admin/BowlLoader";

import React, { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { LocationPicker } from "@/components/admin/LocationPicker";
import { Header } from "@/components/admin/Header";
import { Breadcrumbs } from "@/components/admin/Breadcrumbs";
import { ProbaeButton } from "@/components/admin/ProbaeButton";
import { endpoints, api } from "@/lib/apiService";
import { getMediaUrl } from "@/lib/utils";
import { Edit2, Check, ArrowLeft, Trash2, Camera, Upload, Lock, Unlock, Hourglass, ChevronDown, Plus, SlidersHorizontal, Sparkles } from "lucide-react";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { CustomerLedger } from "../components/CustomerLedger";
import { CustomerCalories } from "@/components/admin/CustomerCalories";
import { CustomerHistory } from "@/components/admin/CustomerHistory";
import { CustomerOrderReport } from "@/components/admin/CustomerOrderReport";
import { BowlCustomizerModal, CustomIngredient, parseBowlIngredient } from "@/components/admin/BowlCustomizerModal";
import { useAuth } from "@/lib/AuthContext";
import { PERMISSIONS } from "@/lib/permissions";




export default function CustomerDetailPage() {
  const { hasPermission, isAdmin } = useAuth();
  const canUpdateCustomer = hasPermission(PERMISSIONS.customers.update);
  const canCreateOrders = hasPermission(PERMISSIONS.orders.create);
  const params = useParams();
  const router = useRouter();
  useEffect(() => {
    async function fetchSystemSettings() {
      try {
        const data = await endpoints.settings.getSystemSettings();
        if (data && data.R2_BASE_URL !== undefined) {
          setSystemSettings({ R2_BASE_URL: data.R2_BASE_URL });
        }
        if (canUpdateCustomer) {
          const catData = await endpoints.public.getMealCategories() as any;
          if (catData) {
            if (catData.items) setMealCategories(catData.items);
            else if (catData.categories) setMealCategories(catData.categories);
            else if (Array.isArray(catData)) setMealCategories(catData);
          }
        }
      } catch (err) {
        console.error("Failed to fetch settings", err);
      }
    }
    fetchSystemSettings();
  }, [canUpdateCustomer]);
  const ulid = params.ulid as string;
  
  const [customer, setCustomer] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditMode, setIsEditMode] = useState(false);
  const [togglingUserStatus, setTogglingUserStatus] = useState(false);
  const [showToggleUserModal, setShowToggleUserModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [plans, setPlans] = useState<any[]>([]);
  const [hasSearchedPlans, setHasSearchedPlans] = useState(false);
  const [mealCategories, setMealCategories] = useState<any[]>([]);
  const [allPlans, setAllPlans] = useState<any[]>([]);
  const [customSchedule, setCustomSchedule] = useState<any[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(false);
  const [activeTab, setActiveTab] = useState<"PROFILE" | "LEDGER" | "CALORIES" | "HISTORY" | "BADGES">("PROFILE");
  const [customerBadges, setCustomerBadges] = useState<any[]>([]);
  const [badgesLoading, setBadgesLoading] = useState(false);
  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [showCancelPlanModal, setShowCancelPlanModal] = useState(false);
  const [isCancellingPlan, setIsCancellingPlan] = useState(false);
  const [cancelPlanConfig, setCancelPlanConfig] = useState({
    removeTransaction: true,
    removeRemainingBowls: true,
    deleteFutureOrders: true,
    reason: ""
  });
  const [showMenuRotation, setShowMenuRotation] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [systemSettings, setSystemSettings] = useState({ R2_BASE_URL: "" });
  const [zones, setZones] = useState<any[]>([]);

  const [customizerModal, setCustomizerModal] = useState<{
    isOpen: boolean;
    bowlUlid: string;
    bowlName: string;
    dayIndex: number;
    mealSlot: string;
    scheduleUlid: string;
    initialIngredients: CustomIngredient[];
    packagingCost: number;
    fixedCost: number;
  }>({
    isOpen: false,
    bowlUlid: "",
    bowlName: "",
    dayIndex: 1,
    mealSlot: "",
    scheduleUlid: "",
    initialIngredients: [],
    packagingCost: 0,
    fixedCost: 0,
  });

  // Preview matrix customizer modal state
  const [previewCustomizer, setPreviewCustomizer] = useState<{
    isOpen: boolean;
    bowlUlid: string;
    bowlName: string;
    dayIndex: number;
    mealSlot: string;
    initialIngredients: any[];
    packagingCost: number;
    fixedCost: number;
  }>({
    isOpen: false,
    bowlUlid: "",
    bowlName: "",
    dayIndex: 1,
    mealSlot: "",
    initialIngredients: [],
    packagingCost: 0,
    fixedCost: 0,
  });

  const handleOpenPreviewCustomizer = (item: any) => {
    setPreviewCustomizer({
      isOpen: true,
      bowlUlid: item.bowl_ulid || "",
      bowlName: item.bowl_name || "Custom Bowl",
      dayIndex: item.day_index + 1,
      mealSlot: item.meal_type || "",
      initialIngredients: item.custom_ingredients || [],
      packagingCost: item.packaging_cost || 0,
      fixedCost: item.fixed_cost || 0,
    });
  };

  const handleSavePreviewCustomization = (customData: any) => {
    let updatedSchedule = [...customSchedule];
    if (customData.applyToAllDays && previewData?.scaled_matrix) {
      previewData.scaled_matrix.forEach((row: any) => {
        if (row.bowl_ulid === customData.bowlUlid || row.meal_type.toLowerCase() === customData.mealSlot?.toLowerCase()) {
          const existingIdx = updatedSchedule.findIndex(
            (s) => s.day_index === row.day_index + 1 && s.meal_slot.toLowerCase() === row.meal_type.toLowerCase()
          );
          const schedItem = {
            day_index: row.day_index + 1,
            meal_slot: row.meal_type.toLowerCase(),
            bowl_ulid: row.bowl_ulid || customData.bowlUlid,
            bowl_name: row.bowl_name,
            is_customized: true,
            custom_ingredients: customData.customIngredients,
            custom_calories: customData.customCalories,
            custom_macros: customData.customMacros,
            custom_price: customData.customPrice,
          };
          if (existingIdx >= 0) {
            updatedSchedule[existingIdx] = schedItem;
          } else {
            updatedSchedule.push(schedItem);
          }
        }
      });
    } else {
      const existingIdx = updatedSchedule.findIndex(
        (s) => s.day_index === previewCustomizer.dayIndex && s.meal_slot.toLowerCase() === previewCustomizer.mealSlot.toLowerCase()
      );
      const schedItem = {
        day_index: previewCustomizer.dayIndex,
        meal_slot: previewCustomizer.mealSlot.toLowerCase(),
        bowl_ulid: customData.bowlUlid,
        bowl_name: previewCustomizer.bowlName,
        is_customized: true,
        custom_ingredients: customData.customIngredients,
        custom_calories: customData.customCalories,
        custom_macros: customData.customMacros,
        custom_price: customData.customPrice,
      };
      if (existingIdx >= 0) {
        updatedSchedule[existingIdx] = schedItem;
      } else {
        updatedSchedule.push(schedItem);
      }
    }

    setCustomSchedule(updatedSchedule);
    setPreviewCustomizer(prev => ({ ...prev, isOpen: false }));
    fetchPreview(formData.selectedPlanId || "", formData.goal, customer?.calorie_profile?.mealCalories || {}, formData.include_delivery, undefined, updatedSchedule);
  };

  const handleOpenMealCustomizer = async (meal: any) => {
    if (meal.is_customized && meal.custom_ingredients && meal.custom_ingredients.length > 0) {
      setCustomizerModal({
        isOpen: true,
        bowlUlid: meal.bowl_ulid,
        bowlName: meal.bowl_name || "Unknown Bowl",
        dayIndex: meal.day_index,
        mealSlot: meal.meal_slot,
        scheduleUlid: meal.ulid,
        initialIngredients: meal.custom_ingredients,
        packagingCost: 0,
        fixedCost: 0,
      });
      return;
    }

    try {
      const bowlData: any = await endpoints.bowls.getBowl(meal.bowl_ulid);
      const ingredientsList: CustomIngredient[] = (bowlData.ingredients || []).map((bi: any) => parseBowlIngredient(bi));


      setCustomizerModal({
        isOpen: true,
        bowlUlid: meal.bowl_ulid,
        bowlName: meal.bowl_name || "Unknown Bowl",
        dayIndex: meal.day_index,
        mealSlot: meal.meal_slot,
        scheduleUlid: meal.ulid,
        initialIngredients: ingredientsList,
        packagingCost: Number(bowlData.packaging?.total_cost || bowlData.packaging_cost || 0),
        fixedCost: Number(bowlData.fixed_cost || 0),
      });
    } catch (err) {
      console.error("Failed to load bowl ingredients", err);
      alert("Failed to load bowl ingredients for customization.");
    }
  };


  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    latitude: "",
    longitude: "",
    locationDescription: "",
    address: "",
    zone_id: "",
    sex: "Male",
    age: "25",
    height: "180",
    weight: "75",
    activityLevel: "Lightly Active",
    goal: "Weight Loss",
    isOverrideEnabled: false,
    overrideTotalPrice: "",
    dietaryPreferences: [] as string[],
    allergies: [] as string[],
    comments: "",
    status: "ACTIVE",
    selectedPlanId: null as string | null,
    planDuration: "WEEKLY",
    planFrequency: "5 DAYS",
    mealSlots: [] as string[],
    probaeTarget: 0,
    mealCalories: {} as Record<string, number>,
    lockedMeals: {} as Record<string, boolean>,
    image_filename: null as string | null,
    include_delivery: true,
    plan_start_date: "",
    customDiscountPct: "0"
  });

    const fetchPreview = async (planUlid: string, goal: string, mealCalories: any, overrideIncludeDelivery?: boolean, initialPricePaid?: number, customSched?: any[]) => {
    setIsPreviewLoading(true);
    try {
      const isDeliveryIncluded = overrideIncludeDelivery !== undefined ? overrideIncludeDelivery : formData.include_delivery;
      let resData: any = null;
      if (planUlid === "CUSTOM_BUILDER") {
        if (customSched && customSched.length > 0) {
          resData = await endpoints.customers.previewCustomPlanPrice({
            plan_duration_days: parseInt(formData.planFrequency.split(" ")[0]) || 5,
            custom_schedule: customSched,
            goal: goal,
            calorie_profile: { mealCalories: mealCalories || {} },
            include_delivery: isDeliveryIncluded,
            latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
            longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
            discount_percentage: parseFloat(formData.customDiscountPct) || 0
          });
        }
      } else {
        const scheduleToPass = customSched !== undefined ? customSched : (customSchedule.length > 0 ? customSchedule : undefined);
        resData = await endpoints.customers.previewPlanPrice({
          plan_tier_ulid: planUlid,
          goal: goal,
          calorie_profile: { mealCalories: mealCalories || {} },
          include_delivery: isDeliveryIncluded,
          latitude: formData.latitude ? parseFloat(formData.latitude) : undefined,
          longitude: formData.longitude ? parseFloat(formData.longitude) : undefined,
          custom_schedule: scheduleToPass
        });
      }
      if (resData && resData.success) {
        setPreviewData(resData);
        if (initialPricePaid !== undefined && initialPricePaid !== null) {
          if (Math.abs(initialPricePaid - resData.final_discounted_price) > 0.01) {
            setFormData(prev => ({
              ...prev,
              isOverrideEnabled: true,
              overrideTotalPrice: initialPricePaid.toString()
            }));
          }
        }
      }
    } catch (e) {
      console.error("Preview fetch error:", e);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const fetchCustomer = async () => {
    setIsLoading(true);
    try {
            const [custData, planData] = await Promise.all([
        endpoints.customers.get(ulid),
        endpoints.planTiers.list({ limit: 200 })
      ]);
      const data: any = custData;
      if (planData && (planData as any).success) {
        setAllPlans(((planData as any).tiers || []).filter((p: any) => p.name !== "Bespoke Custom Plan"));
      }
      if (data) {
        setCustomer(data);
        
        let initialPlanId = data.selected_plan_id;
        const allPlansFiltered = ((planData as any).tiers || []).filter((p: any) => p.name !== "Bespoke Custom Plan");
        const isBespokeSystemPlan = data.selected_plan_id && !allPlansFiltered.find((p: any) => p._id === data.selected_plan_id);
        
        if (isBespokeSystemPlan && data.custom_schedule && data.custom_schedule.length > 0) {
          initialPlanId = "CUSTOM_BUILDER";
          setCustomSchedule(data.custom_schedule);
        }
        
        if (initialPlanId && canUpdateCustomer) {
          const activeSub = data.subscriptions?.find((s: any) => s.status === "ACTIVE");
          fetchPreview(initialPlanId, data.goal || "MAINTENANCE", data.calorie_profile?.mealCalories || {}, undefined, activeSub ? activeSub.total_price_paid : undefined, data.custom_schedule);
        }
        const profile = data.calorie_profile || {};
        setFormData({
          name: data.name || "",
          phone: data.phone || "",
          email: data.email || "",
          latitude: data.latitude !== null && data.latitude !== undefined ? data.latitude.toString() : "",
          longitude: data.longitude !== null && data.longitude !== undefined ? data.longitude.toString() : "",
          locationDescription: data.location_description || "",
      zone_id: data.zone_id ? String(data.zone_id) : "",
          address: data.address || "",
          sex: data.sex || "",
          age: data.age?.toString() || "",
          height: data.height?.toString() || "",
          weight: data.weight?.toString() || "",
          activityLevel: data.activity_level || "",
          goal: data.goal || "Weight Loss",
          dietaryPreferences: data.dietary_preferences || [],
          allergies: data.allergies || [],
          comments: data.chef_instructions || "",
          status: data.status || "ACTIVE",
          selectedPlanId: (isBespokeSystemPlan && data.custom_schedule && data.custom_schedule.length > 0) ? "CUSTOM_BUILDER" : (data.selected_plan_id || null),
          planDuration: "WEEKLY",
          planFrequency: "5 DAYS",
          mealSlots: profile.mealSlots || [],
          probaeTarget: profile.probaeTarget || profile.total || 0,
          mealCalories: profile.mealCalories || {},
          lockedMeals: profile.lockedMeals || {},
          image_filename: data.image_filename || null,
          include_delivery: data.include_delivery ?? true,
          isOverrideEnabled: false,
          overrideTotalPrice: "",
          customDiscountPct: "0",
          plan_start_date: ""
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (ulid) fetchCustomer();
  }, [ulid]);

  useEffect(() => {
    if (!ulid) return;
    setBadgesLoading(true);
    endpoints.badges.customerBadges(ulid)
      .then((items: any) => setCustomerBadges(Array.isArray(items) ? items : []))
      .catch((err) => console.error("Failed to load customer badges", err))
      .finally(() => setBadgesLoading(false));
  }, [ulid]);

  useEffect(() => {
    if (canUpdateCustomer && formData.selectedPlanId && formData.mealCalories && Object.keys(formData.mealCalories).length > 0) {
      const timer = setTimeout(() => {
        fetchPreview(formData.selectedPlanId as string, formData.goal, formData.mealCalories, undefined, undefined, customSchedule);
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [canUpdateCustomer, formData.selectedPlanId, formData.goal, formData.mealCalories, customSchedule]);


  
  const handleToggleDeliveryStatus = async () => {
    try {
      const newStatus = customer.delivery_status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
      await endpoints.customers.updateDeliveryStatus(ulid, { status: newStatus });
      fetchCustomer(); // re-fetch to get updated state
    } catch (err: any) {
      alert("Failed to update delivery status: " + (err?.detail || err?.message || "Unknown error"));
    }
  };

  const handleCancelPlan = async () => {
    setIsCancellingPlan(true);
    try {
      const res: any = await endpoints.customers.cancelPlan(ulid, {
        remove_transaction: cancelPlanConfig.removeTransaction,
        remove_remaining_bowls: cancelPlanConfig.removeRemainingBowls,
        delete_future_orders: cancelPlanConfig.deleteFutureOrders,
        reason: cancelPlanConfig.reason || undefined
      });
      setShowCancelPlanModal(false);
      await fetchCustomer();
      alert(res?.message || "Plan successfully removed.");
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.detail || err?.message || "Failed to cancel plan");
    } finally {
      setIsCancellingPlan(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setIsUploadingImage(true);
    try {
      const res = await endpoints.documents.upload(e.target.files[0]);
      updateField("image_filename", res.filename);
      // Immediately update backend if not in edit mode?
      // Better to just let it save on "Save Changes"
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleProbaeTargetChange = (val: number) => {
    const target = val || 0;
    setFormData((prev) => {
      const slots = prev.mealSlots;
      const newCalories = { ...prev.mealCalories };
      if (slots.length > 0) {
        const perSlot = Math.round(target / slots.length);
        slots.forEach((s, i) => {
          if (i === slots.length - 1) {
            newCalories[s] = target - (perSlot * (slots.length - 1));
          } else {
            newCalories[s] = perSlot;
          }
        });
      }
      return { ...prev, probaeTarget: target, mealCalories: newCalories, lockedMeals: {} };
    });
  };

  const handleMealCalorieChange = (changedSlot: string, val: number) => {
    const rawVal = val || 0;
    setFormData((prev) => {
      const slots = prev.mealSlots;
      const target = prev.probaeTarget;
      const newCals = { ...prev.mealCalories };
      
      let lockedSum = 0;
      const unlockedSlots: string[] = [];
      
      slots.forEach(s => {
        if (s !== changedSlot) {
          if (prev.lockedMeals[s]) {
            lockedSum += newCals[s] || 0;
          } else {
            unlockedSlots.push(s);
          }
        }
      });
      
      let finalVal = rawVal;
      if (finalVal + lockedSum > target) {
        finalVal = target - lockedSum;
        if (finalVal < 0) finalVal = 0;
      }
      
      newCals[changedSlot] = finalVal;
      
      let remaining = target - lockedSum - finalVal;
      
      if (unlockedSlots.length > 0) {
        const currentUnlockedSum = unlockedSlots.reduce((sum, s) => sum + (newCals[s] || 0), 0);
        let distributed = 0;
        unlockedSlots.forEach((s, idx) => {
          if (idx === unlockedSlots.length - 1) {
            newCals[s] = remaining - distributed;
          } else {
            let portion = 0;
            if (currentUnlockedSum > 0) {
              portion = Math.round(((newCals[s] || 0) / currentUnlockedSum) * remaining);
            } else {
              portion = Math.round(remaining / unlockedSlots.length);
            }
            newCals[s] = portion;
            distributed += portion;
          }
        });
      }
      
      return { ...prev, mealCalories: newCals };
    });
  };

  const toggleLock = (slot: string) => {
    setFormData(prev => ({
      ...prev,
      lockedMeals: { ...prev.lockedMeals, [slot]: !prev.lockedMeals[slot] }
    }));
  };

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };
  
  const toggleArrayField = (field: "dietaryPreferences" | "allergies" | "mealSlots", value: string) => {
    if (field === "mealSlots" && formData.selectedPlanId) {
      alert("Meal slots changed. The current plan has been cleared. Please select another plan.");
      setPreviewData(null);
    }
    setFormData((prev) => {
      const current = prev[field] as string[];
      if (current.includes(value)) {
        const newArray = current.filter(item => item !== value);
        if (field === "mealSlots") {
          const newCalories = { ...prev.mealCalories };
          delete newCalories[value];
          if (newArray.length > 0) {
            const perSlot = Math.round(prev.probaeTarget / newArray.length);
            newArray.forEach((s, i) => {
              if (i === newArray.length - 1) {
                newCalories[s] = prev.probaeTarget - (perSlot * (newArray.length - 1));
              } else {
                newCalories[s] = perSlot;
              }
            });
          }
          return { ...prev, [field]: newArray, mealCalories: newCalories, lockedMeals: {}, selectedPlanId: null };
        }
        return { ...prev, [field]: newArray };
      }
      if (field === "dietaryPreferences" && value === "No Restrictions") {
        return { ...prev, [field]: ["No Restrictions"] };
      }
      const filtered = current.filter(item => item !== "No Restrictions");
      const newArray = [...filtered, value];
      
      if (field === "mealSlots") {
        const newCalories = { ...prev.mealCalories };
        const perSlot = Math.round(prev.probaeTarget / newArray.length);
        newArray.forEach((s, i) => {
          if (i === newArray.length - 1) {
            newCalories[s] = prev.probaeTarget - (perSlot * (newArray.length - 1));
          } else {
            newCalories[s] = perSlot;
          }
        });
        return { ...prev, [field]: newArray, mealCalories: newCalories, lockedMeals: {}, selectedPlanId: null };
      }
      return { ...prev, [field]: newArray };
    });
  };

  
  const getExpectedMealType = (slots: string[]) => {
    return slots.map(s => {
      const found = mealCategories.find(c => (c.slug === s || c.name === s));
      return found ? found.name : s;
    }).join(" + ");
  };

  const loadPlans = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setIsLoadingPlans(true);
    setHasSearchedPlans(true);
    setTimeout(() => {
      const days = parseInt(formData.planFrequency.split(" ")[0]);
      const matched = allPlans.filter(t => {
        const durationMatch = t.duration.toUpperCase() === formData.planDuration && t.days === days;
        if (!durationMatch) return false;
        
        const planSlots = t.included_meal_slots || [];
        const formSlots = formData.mealSlots || [];
        if (planSlots.length !== formSlots.length) return false;
        
        const normalizeSlot = (s: string) => (s || "").toLowerCase();
        const sortedPlan = [...planSlots].map(normalizeSlot).sort();
        const sortedForm = [...formSlots].map(normalizeSlot).sort();
        return sortedPlan.every((val, index) => val === sortedForm[index]);
      });
      setPlans(matched);
      setIsLoadingPlans(false);
    }, 400);
  };

  const handleSave = async () => {
    const sum = Object.values(formData.mealCalories).reduce((a,b)=>a+b, 0);
    if (formData.mealSlots.length > 0 && formData.probaeTarget > 0 && sum !== formData.probaeTarget) {
      setErrorMsg(`Meal allocation (${sum} kcal) must exactly match the target (${formData.probaeTarget} kcal).`);
      return;
    }
    setIsSubmitting(true);
    setErrorMsg("");
    try {
      let finalStatus = formData.status;
      if (formData.selectedPlanId && finalStatus === "PENDING_PLAN") {
        finalStatus = "ACTIVE";
      }

      const payload = {
        name: formData.name,
        phone: formData.phone,
        email: formData.email || null,
        latitude: formData.latitude ? parseFloat(formData.latitude) : null,
        longitude: formData.longitude ? parseFloat(formData.longitude) : null,
        location_description: formData.locationDescription || null,
        zone_id: formData.zone_id ? parseInt(formData.zone_id) : null,
        address: formData.address,
        sex: formData.sex || null,
        age: formData.age ? parseInt(formData.age) : null,
        height: formData.height ? parseFloat(formData.height) : null,
        weight: formData.weight ? parseFloat(formData.weight) : null,
        activity_level: formData.activityLevel || null,
        goal: formData.goal || null,
        dietary_preferences: formData.dietaryPreferences,
        allergies: formData.allergies,
        chef_instructions: formData.comments,
        selected_plan_id: formData.selectedPlanId,
        plan_start_date: !formData.plan_start_date ? null : new Date(formData.plan_start_date).toISOString(),
        status: finalStatus,
        image_filename: formData.image_filename,
        override_total_price: formData.isOverrideEnabled && formData.overrideTotalPrice ? parseFloat(formData.overrideTotalPrice) : null,
        custom_schedule: (customSchedule && customSchedule.length > 0) ? customSchedule : null,
        custom_discount_percentage: formData.selectedPlanId === "CUSTOM_BUILDER" ? (parseFloat(formData.customDiscountPct) || 0) : undefined,
        calorie_profile: customer.calorie_profile ? {
          ...customer.calorie_profile,
          probaeTarget: formData.probaeTarget,
          mealCalories: formData.mealCalories,
          mealSlots: formData.mealSlots,
          lockedMeals: formData.lockedMeals
        } : null
      };
      
      await endpoints.customers.update(ulid, payload);
      await fetchCustomer();
      setIsEditMode(false);
    } catch (err: any) {
      const errorDetail = err?.detail;
      const formattedError = Array.isArray(errorDetail) ? errorDetail.map((e: any) => `${e.loc?.join('.')} ${e.msg}`).join(', ') : (errorDetail || err?.message || "Failed to update customer");
      setErrorMsg(formattedError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await endpoints.customers.del(ulid);
      router.push("/admin/customers");
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
        <div className="p-4 sm:p-8 h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.05)] flex flex-col bg-white overflow-hidden items-center justify-center">
          <BowlLoader className="w-8 h-8 text-[#6A0FAD]" />
        </div>
      </div>
    );
  }

  if (!customer) return null;

  return (
    <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
      <div className="p-4 sm:p-8 h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.05)] flex flex-col bg-white overflow-hidden">
        <Header />
        <Breadcrumbs segments={["Admin", "Customers", customer.name]} />
        
        <div className="mt-4 flex-1 overflow-y-auto custom-scrollbar">
          <div className="max-w-5xl w-full mx-auto pb-12">

            {/* Tabs */}
            <div className="flex border-b border-neutral-200 mb-8 overflow-x-auto custom-scrollbar mt-2">
              <button 
                onClick={() => setActiveTab("PROFILE")}
                className={`px-6 py-3 font-bold text-sm whitespace-nowrap transition-colors border-b-2 ${activeTab === "PROFILE" ? "border-[#6A0FAD] text-[#6A0FAD]" : "border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300"}`}
              >
                Profile & Plans
              </button>
              <button 
                onClick={() => setActiveTab("LEDGER")}
                className={`px-6 py-3 font-bold text-sm whitespace-nowrap transition-colors border-b-2 flex items-center gap-2 ${activeTab === "LEDGER" ? "border-[#6A0FAD] text-[#6A0FAD]" : "border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300"}`}
              >
                Wallet & Ledger
                {customer.wallet_balance < 0 && <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>}
              </button>
              <button 
                onClick={() => setActiveTab("CALORIES")}
                className={`px-6 py-3 font-bold text-sm whitespace-nowrap transition-colors border-b-2 flex items-center gap-2 ${activeTab === "CALORIES" ? "border-[#6A0FAD] text-[#6A0FAD]" : "border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300"}`}
              >
                Calorie Intake
              </button>
              <button 
                onClick={() => setActiveTab("HISTORY")}
                className={`px-6 py-3 font-bold text-sm whitespace-nowrap transition-colors border-b-2 flex items-center gap-2 ${activeTab === "HISTORY" ? "border-[#6A0FAD] text-[#6A0FAD]" : "border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300"}`}
              >
                Subscription History
              </button>
              <button
                onClick={() => setActiveTab("BADGES")}
                className={`px-6 py-3 font-bold text-sm whitespace-nowrap transition-colors border-b-2 ${activeTab === "BADGES" ? "border-[#6A0FAD] text-[#6A0FAD]" : "border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300"}`}
              >
                Badges <span className="ml-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs text-violet-700">{customerBadges.length}</span>
              </button>
            </div>

            {activeTab === "LEDGER" ? (
              <CustomerLedger
                customerUlid={customer.ulid}
                initialBalance={customer.wallet_balance || 0}
                onBalanceChange={(newBal) => setCustomer((prev: any) => ({ ...prev, wallet_balance: newBal }))}
              />
            ) : activeTab === "CALORIES" ? (
              <CustomerCalories customerUlid={customer.ulid} onRefresh={fetchCustomer} />
            ) : activeTab === "HISTORY" ? (
              <CustomerHistory 
                customerUlid={customer.ulid} 
                subscriptions={customer.subscriptions || []} 
                cancellationLogs={customer.cancellation_logs || []} 
                onRefresh={fetchCustomer} 
              />
            ) : activeTab === "BADGES" ? (
              <section className="rounded-3xl border border-neutral-200 bg-white p-5 sm:p-7">
                <h2 className="text-xl font-black text-neutral-900">{customer.name}&apos;s badges</h2>
                <p className="mt-1 text-sm text-neutral-500">Badges assigned manually by admins and earned through activity.</p>
                <div className="mt-4 inline-flex rounded-xl bg-violet-50 px-4 py-2 text-sm font-bold text-violet-800">Available reward points: {customer.reward_points ?? 0}</div>
                {badgesLoading ? <p className="py-8 text-center text-sm text-neutral-500">Loading badges…</p> : customerBadges.length === 0 ? <p className="mt-5 rounded-2xl bg-neutral-50 p-8 text-center text-sm text-neutral-500">No badges assigned yet.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2">{customerBadges.map((badge: any) => <div key={badge.ulid} className="flex items-center gap-4 rounded-2xl border border-neutral-100 bg-neutral-50 p-4"><img src={getMediaUrl(systemSettings.R2_BASE_URL, badge.image_filename) || ""} alt={badge.name} className="h-16 w-16 rounded-xl border border-neutral-200 object-cover"/><div className="min-w-0"><h3 className="font-bold text-neutral-900">{badge.name}</h3><p className="mt-1 text-xs text-neutral-500">{badge.description || ""}</p><span className="mt-2 inline-block rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-neutral-600">{badge.assignment_source === "AUTO" ? "AUTO EARNED" : "ADMIN ASSIGNED"}</span><span className="mt-2 ml-2 inline-block rounded-full bg-violet-100 px-2.5 py-1 text-[10px] font-bold text-violet-800">+{badge.points_awarded} points</span></div></div>)}</div>}
              </section>
            ) : (
            <div className="animate-in fade-in zoom-in duration-300">
            
            {/* Action Bar */}
            <div className="mb-8 flex flex-col items-stretch gap-5">
              <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
                <button onClick={() => router.push("/admin/customers")} className="mt-1 shrink-0 rounded-full p-2 transition-colors hover:bg-neutral-100 sm:mt-0">
                  <ArrowLeft className="w-5 h-5 text-neutral-600" />
                </button>
                <div className="min-w-0">
                  <h1 className="break-words text-2xl font-bold text-neutral-900 sm:text-3xl">{customer.name}</h1>
                  <p className="mt-1 break-all text-xs text-neutral-500 sm:break-normal sm:text-sm">{customer.ulid}</p>
                </div>
              </div>
              <div className="flex w-full flex-wrap items-center justify-start gap-2 sm:gap-3">
                {!isEditMode ? (
                  <>
                    <CustomerOrderReport customer={customer} />
                    {canCreateOrders && <Link
                      href={`/admin/orders/new?customer_ulid=${customer.ulid}&order_type=PLAN`}
                      className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#16A34A] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#15803d] max-sm:flex-1 sm:px-4 sm:text-sm"
                    >
                      <Plus className="w-4 h-4" /> Create Plan Order
                    </Link>}
                    {isAdmin && <button onClick={() => setShowDeleteModal(true)} className="flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-transparent px-3 py-2.5 text-xs font-bold text-red-600 transition-colors hover:border-red-200 hover:bg-red-50 max-sm:flex-1 sm:px-4 sm:text-sm">
                      <Trash2 className="w-4 h-4" /> Delete
                    </button>}
                    {canUpdateCustomer && <ProbaeButton onClick={() => setIsEditMode(true)} className="!w-auto whitespace-nowrap !border-transparent !bg-[#f8f5fb] !px-3 !py-2.5 !text-xs !text-[#6A0FAD] hover:!bg-[#6A0FAD] hover:!text-white max-sm:flex-1 max-sm:justify-center sm:!px-4 sm:!text-sm">
                      <Edit2 className="w-4 h-4 mr-2" /> Edit Customer
                    </ProbaeButton>}
                  </>
                ) : (
                  <>
                    <button onClick={() => {setIsEditMode(false); fetchCustomer();}} className="px-4 py-2 text-sm font-bold text-neutral-600 hover:bg-neutral-100 rounded-xl transition-colors">
                      Cancel
                    </button>
                    <ProbaeButton 
                      onClick={() => {
                        if (formData.selectedPlanId && formData.selectedPlanId !== customer.selected_plan_id) {
                          setShowConfirmModal(true);
                        } else {
                          handleSave();
                        }
                      }} 
                      disabled={isSubmitting} 
                      className="!w-auto"
                    >
                      {isSubmitting ? <BowlLoader className="w-4 h-4" /> : <Check className="w-4 h-4 mr-2" />}
                      Save Changes
                    </ProbaeButton>
                  </>
                )}
              </div>
            </div>


            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Left Column (Forms) */}
              <div className="lg:col-span-2 space-y-6">
                

                {customer.subscription_status === 'EXPIRED' && (
                  <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-red-700">Plan Expired - Renewal Needed</h3>
                      <p className="text-sm text-red-600 mt-1">The customer has 0 bowls remaining in their quota.</p>
                    </div>
                    <button onClick={() => setShowRenewalModal(true)} className="px-4 py-2 bg-red-600 text-white font-bold rounded-xl text-sm hover:bg-red-700 transition-colors">Renew Plan</button>
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  <div className="bg-white p-6 rounded-3xl shadow-[0_0_15px_rgba(0,0,0,0.03)] border border-neutral-100 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1">Consumption Quota</div>
                      <div className="text-3xl font-black text-[#6A0FAD]">{customer.remaining_bowl_count || 0}</div>
                      <div className="text-xs font-bold text-neutral-400 mt-1">Remaining Bowls</div>
                    </div>
                    <div className="w-12 h-12 rounded-2xl bg-[#6A0FAD]/10 flex items-center justify-center text-[#6A0FAD]">
                      <Hourglass className="w-6 h-6" />
                    </div>
                  </div>
                  
                  <div className="bg-white p-6 rounded-3xl shadow-[0_0_15px_rgba(0,0,0,0.03)] border border-neutral-100 flex flex-col justify-center">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-1">Delivery Status</div>
                        <div className={`text-lg font-black ${customer.delivery_status === 'ACTIVE' ? 'text-green-600' : 'text-orange-500'}`}>{customer.delivery_status || 'ACTIVE'}</div>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" className="sr-only peer" checked={customer.delivery_status === 'ACTIVE'} onChange={handleToggleDeliveryStatus} disabled={customer.subscription_status === 'EXPIRED'} />
                        <div className="w-11 h-6 bg-neutral-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-500"></div>
                      </label>
                    </div>
                    {isEditMode && <div className="text-[10px] text-neutral-400 mt-2">Toggle to pause/resume daily automated deliveries.</div>}
                  </div>
                </div>

                {/* Profile Card */}

                <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8">
                  <h2 className="text-xl font-bold text-neutral-900 mb-6">Profile Information</h2>
                  <div className="flex justify-center mb-8">
                    <div className="relative">
                      <div className="w-24 h-24 rounded-full bg-neutral-100 border-2 border-dashed border-neutral-300 flex items-center justify-center overflow-hidden">
                        {isUploadingImage ? (
                          <BowlLoader className="w-6 h-6 text-neutral-400" />
                        ) : formData.image_filename ? (
                          <img src={getMediaUrl(systemSettings.R2_BASE_URL, formData.image_filename) as string} alt="Customer" className="w-full h-full object-cover" />
                        ) : (
                          <Upload className="w-6 h-6 text-neutral-400" />
                        )}
                      </div>
                      {isEditMode && (
                        <label className="absolute bottom-0 right-0 w-8 h-8 bg-white border border-neutral-200 rounded-full flex items-center justify-center shadow-sm cursor-pointer hover:bg-neutral-50 transition-colors">
                          <Camera className="w-4 h-4 text-neutral-600" />
                          <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Full Name</label>
                      {isEditMode ? (
                        <input type="text" value={formData.name} onChange={e => updateField("name", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.name}</div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Phone Number</label>
                      {isEditMode ? (
                        <input type="tel" value={formData.phone} onChange={e => updateField("phone", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.phone}</div>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Email</label>
                      {isEditMode ? (
                        <input type="email" value={formData.email} onChange={e => updateField("email", e.target.value)} placeholder="Optional" className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.email || "N/A"}</div>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">
                        Login Account (User Details)
                      </label>
                      {customer.user_account ? (
                        <div className="p-4 bg-[#FAF8FF] rounded-2xl border border-purple-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                          <div className="space-y-1 text-xs">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-neutral-900 text-sm">
                                @{customer.user_account.username}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                  customer.user_account.is_active
                                    ? "bg-emerald-100 text-emerald-800"
                                    : "bg-red-100 text-red-700"
                                }`}
                              >
                                {customer.user_account.is_active ? "Active" : "Inactive"}
                              </span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-purple-100 text-[#6A0FAD]">
                                {customer.user_account.role}
                              </span>
                            </div>
                            <p className="text-neutral-600">
                              Login Email:{" "}
                              <span className="font-semibold text-neutral-800">
                                {customer.user_account.email || "—"}
                              </span>
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={togglingUserStatus}
                            onClick={() => setShowToggleUserModal(true)}
                            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer disabled:opacity-50 shrink-0 ${
                              customer.user_account.is_active
                                ? "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100"
                                : "bg-emerald-600 text-white hover:bg-emerald-700"
                            }`}
                          >
                            {togglingUserStatus
                              ? "Updating..."
                              : customer.user_account.is_active
                              ? "Deactivate Account"
                              : "Activate Account"}
                          </button>
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-500 text-xs font-medium border border-dashed border-neutral-200">
                          No linked login user account yet.
                        </div>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Address</label>
                      {isEditMode ? (
                        <textarea value={formData.address} onChange={e => updateField("address", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] h-24 resize-none" />
                      ) : Array.isArray(customer.saved_locations) && customer.saved_locations.length > 0 ? (
                        <div className="space-y-2">
                          {customer.saved_locations.map((loc: any, idx: number) => (
                            <div
                              key={loc.id || idx}
                              className="px-4 py-3 bg-neutral-50 rounded-xl border border-neutral-100 flex flex-col gap-1"
                            >
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6A0FAD] text-[10px] font-black uppercase tracking-wider">
                                  {loc.label || "Home"}
                                </span>
                                {loc.is_default && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                    Default
                                  </span>
                                )}
                                {loc.latitude != null && loc.longitude != null && (
                                  <span className="text-[10px] font-semibold text-neutral-500">
                                    GPS: {Number(loc.latitude).toFixed(4)}, {Number(loc.longitude).toFixed(4)}
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-neutral-900 font-medium">
                                {loc.full_address || loc.address_line || "N/A"}
                              </p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent min-h-[60px]">{customer.address || "N/A"}</div>
                      )}
                    </div>
                    {isEditMode ? (
                      <div className="sm:col-span-2">
                        <LocationPicker 
                          latitude={formData.latitude ? parseFloat(formData.latitude) : null}
                          longitude={formData.longitude ? parseFloat(formData.longitude) : null}
                          onChange={(lat, lng) => {
                            updateField("latitude", lat ? lat.toString() : "");
                            updateField("longitude", lng ? lng.toString() : "");
                          }}
                        />
                                                <div className="mt-4">
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Location Description</label>
                          <textarea 
                            value={formData.locationDescription} 
                            onChange={e => updateField("locationDescription", e.target.value)} 
                            className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] h-20 resize-none" 
                            placeholder="e.g. Leave at the front desk, second building on the left..."
                          />
                        </div>


                        <div className="mt-4">
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Delivery Zone</label>
                          <select 
                            value={formData.zone_id || ""}
                            onChange={(e) => updateField("zone_id", e.target.value)}
                            className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]"
                          >
                            <option value="">Select a Zone (or None)</option>
                            {zones.map(z => <option key={z.id} value={z.id}>{z.name}</option>)}
                          </select>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Latitude</label>
                          <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.latitude || "N/A"}</div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Longitude</label>
                          <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.longitude || "N/A"}</div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* Biological Card */}
                <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8">
                  <h2 className="text-xl font-bold text-neutral-900 mb-6">Biological Profile</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                    <div className="col-span-2">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Sex</label>
                      {isEditMode ? (
                        <div className="flex gap-2">
                          {["Male", "Female"].map(s => (
                            <button type="button" key={s} onClick={() => updateField("sex", s)} className={`flex-1 py-3 rounded-xl border text-sm font-bold transition-colors ${formData.sex === s ? "bg-[#6A0FAD] text-white border-[#6A0FAD]" : "bg-white text-neutral-600 border-neutral-300"}`}>{s}</button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.sex || "N/A"}</div>
                      )}
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Age</label>
                      {isEditMode ? (
                        <input type="number" value={formData.age} onChange={e => updateField("age", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.age ? `${customer.age} years` : "N/A"}</div>
                      )}
                    </div>
                    <div className="col-span-1">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Height (cm)</label>
                      {isEditMode ? (
                        <input type="number" value={formData.height} onChange={e => updateField("height", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.height ? `${customer.height} cm` : "N/A"}</div>
                      )}
                    </div>
                    <div className="col-span-1">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Weight (kg)</label>
                      {isEditMode ? (
                        <input type="number" value={formData.weight} onChange={e => updateField("weight", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]" />
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.weight ? `${customer.weight} kg` : "N/A"}</div>
                      )}
                    </div>
                    <div className="col-span-2 sm:col-span-4">
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Activity Level</label>
                      {isEditMode ? (
                        <div className="flex flex-wrap gap-2">
                          {["Sedentary", "Lightly Active", "Active", "Very Active"].map(l => (
                            <button type="button" key={l} onClick={() => updateField("activityLevel", l)} className={`flex-1 min-w-[120px] py-3 rounded-xl border text-xs font-bold transition-colors ${formData.activityLevel === l ? "bg-[#6A0FAD] text-white border-[#6A0FAD]" : "bg-white text-neutral-600 border-neutral-300"}`}>{l}</button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.activity_level || "N/A"}</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Dietary Profile */}
                <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8">
                  <h2 className="text-xl font-bold text-neutral-900 mb-6">Dietary Profile</h2>
                  <div className="space-y-6">
                    <div>
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Primary Goal</label>
                      {isEditMode ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {["Weight Loss", "Muscle Gain", "Maintenance"].map(g => (
                            <button type="button" key={g} onClick={() => updateField("goal", g)} className={`py-4 rounded-xl border text-sm font-bold flex items-center justify-center gap-2 ${formData.goal === g ? "bg-[#6A0FAD] text-white border-[#6A0FAD]" : "bg-white text-neutral-600 border-neutral-300"}`}>
                              {formData.goal === g && <Check className="w-4 h-4" />} {g}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="px-4 py-3 bg-neutral-50 rounded-xl text-neutral-900 font-medium border border-transparent">{customer.goal}</div>
                      )}
                    </div>
                    
                    <div>
                      <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Dietary Preferences</label>
                      {isEditMode ? (
                        <div className="flex flex-wrap gap-2">
                          {["No Restrictions", "Vegan", "Keto", "Gluten-Free", "Paleo", "Low Carb"].map(d => (
                            <button type="button" key={d} onClick={() => toggleArrayField("dietaryPreferences", d)} className={`px-4 py-2 rounded-full border text-xs font-bold ${formData.dietaryPreferences.includes(d) ? "bg-[#ff751f] text-white border-[#ff751f]" : "bg-white text-neutral-600 border-neutral-300"}`}>{d}</button>
                          ))}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {(customer.dietary_preferences || []).map((p: string) => (
                            <span key={p} className="px-3 py-1.5 bg-[#ff751f]/10 text-[#ff751f] rounded-full text-xs font-bold">{p}</span>
                          ))}
                          {(!customer.dietary_preferences || customer.dietary_preferences.length === 0) && <span className="text-neutral-500 text-sm">None</span>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>


                {/* Assigned Plan */}
                <div className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8">
                  <h2 className="text-xl font-bold text-neutral-900 mb-6">Assigned Plan</h2>
                  {isEditMode ? (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Plan Duration</label>
                          <div className="flex gap-2">
                            {["WEEKLY", "MONTHLY"].map(d => (
                              <button type="button" key={d} onClick={() => {
                                updateField("planDuration", d);
                                if (d === "MONTHLY" && !["22 DAYS", "26 DAYS", "30 DAYS"].includes(formData.planFrequency)) {
                                  updateField("planFrequency", "22 DAYS");
                                } else if (d === "WEEKLY" && !["5 DAYS", "6 DAYS", "7 DAYS"].includes(formData.planFrequency)) {
                                  updateField("planFrequency", "5 DAYS");
                                }
                              }} className={`flex-1 py-3 rounded-xl border text-sm font-bold ${formData.planDuration === d ? "bg-[#6A0FAD] text-white border-[#6A0FAD]" : "bg-white text-neutral-600 border-neutral-300"}`}>{d}</button>
                            ))}
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Frequency</label>
                          <div className="flex gap-2">
                            {(formData.planDuration === "MONTHLY" ? ["22 DAYS", "26 DAYS", "30 DAYS"] : ["5 DAYS", "6 DAYS", "7 DAYS"]).map(f => (
                              <button type="button" key={f} onClick={() => updateField("planFrequency", f)} className={`flex-1 py-3 rounded-xl border text-sm font-bold ${formData.planFrequency === f ? "bg-[#6A0FAD] text-white border-[#6A0FAD]" : "bg-white text-neutral-600 border-neutral-300"}`}>{f}</button>
                            ))}
                          </div>
                        </div>
                        <div className="col-span-1 md:col-span-2">
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Meal Slots</label>
                          <div className="flex gap-4 flex-wrap">
                            {mealCategories.map(cat => {
                              const m = cat.slug || cat.name;
                              return (
                                <button type="button" key={m} onClick={() => toggleArrayField("mealSlots", m)} className={`flex-1 min-w-[120px] py-4 rounded-xl border text-sm font-bold ${formData.mealSlots.includes(m) ? "bg-[#ff751f] text-white border-[#ff751f]" : "bg-white text-neutral-600 border-neutral-300"}`}>{cat.name}</button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                      
                      
                      {formData.selectedPlanId === "CUSTOM_BUILDER" ? (
                        <div className="mt-4 p-4 rounded-2xl border border-orange-500/30 bg-orange-500/5">
                          <div className="flex justify-between items-center mb-2">
                            <div className="text-xs font-bold text-orange-600 uppercase tracking-wider">Currently Assigned Plan</div>
                            <button
                              type="button"
                              onClick={() => setShowCancelPlanModal(true)}
                              className="px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100/80 rounded-lg transition-colors flex items-center gap-1 border border-red-200 bg-white"
                            >
                              <Trash2 className="w-3 h-3" /> Cancel / Remove Plan
                            </button>
                          </div>
                          <div className="flex justify-between items-center">
                            <div>
                              <h4 className="font-bold text-neutral-900">Bespoke Custom Plan</h4>
                              <div className="text-xs text-neutral-500 font-bold uppercase mt-1">{formData.planDuration} • {formData.planFrequency}</div>
                            </div>
                            <div className="text-right">
                              <div className="text-xs font-bold text-neutral-500 uppercase">Meals</div>
                              <div className="text-sm font-black text-orange-600">{formData.mealSlots?.join(', ')}</div>
                            </div>
                          </div>
                        </div>
                      ) : formData.selectedPlanId && allPlans.find(p => p._id === formData.selectedPlanId) && (
                        <div className="mt-4 p-4 rounded-2xl border border-[#6A0FAD]/30 bg-[#6A0FAD]/5">
                          <div className="flex justify-between items-center mb-2">
                            <div className="text-xs font-bold text-[#6A0FAD] uppercase tracking-wider">Currently Assigned Plan</div>
                            <button
                              type="button"
                              onClick={() => setShowCancelPlanModal(true)}
                              className="px-2.5 py-1 text-xs font-bold text-red-600 hover:bg-red-100/80 rounded-lg transition-colors flex items-center gap-1 border border-red-200 bg-white"
                            >
                              <Trash2 className="w-3 h-3" /> Cancel / Remove Plan
                            </button>
                          </div>
                          {(() => {
                            const p = allPlans.find(p => p._id === formData.selectedPlanId);
                            const isStandard = p?.plan_type !== 'CUSTOM';
                            return (
                              <div className="flex justify-between items-center">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="font-bold text-neutral-900">{p.name}</h4>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                      isStandard ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-[#6A0FAD]"
                                    }`}>
                                      {isStandard ? "Standard • Fixed Recipe" : "Custom • Scaled"}
                                    </span>
                                  </div>
                                  <div className="text-xs text-neutral-500 font-bold uppercase mt-1">{p.duration} • {p.days} Days</div>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs font-bold text-neutral-500 uppercase">Meals</div>
                                  <div className="text-sm font-black text-[#6A0FAD]">{p.included_meal_slots?.join(', ')}</div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      )}

                      <div className="flex justify-end pt-4">
                        <ProbaeButton onClick={loadPlans} type="button" disabled={isLoadingPlans} className="!w-auto flex items-center gap-2">
                          {isLoadingPlans ? <BowlLoader className="w-4 h-4" /> : "Find Plans"}
                        </ProbaeButton>
                      </div>

                      {hasSearchedPlans && (
                        <div className="mt-6 pt-6 border-t border-neutral-100">
                          <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4">Available Plans</h3>
                          
                          <div className="flex items-center justify-between bg-white border border-neutral-200 rounded-xl px-4 py-3 cursor-pointer mb-4" onClick={() => {
                            const newStatus = !formData.include_delivery;
                            updateField("include_delivery", newStatus);
                            if (formData.selectedPlanId) {
                              fetchPreview(formData.selectedPlanId, formData.goal, customer?.calorie_profile?.mealCalories || {}, newStatus);
                            }
                          }}>
                            <div>
                              <h4 className="text-sm font-bold text-neutral-900">Include Delivery Cost</h4>
                              <p className="text-xs text-neutral-500 font-medium">Automatically add delivery charges based on coordinates</p>
                            </div>
                            <div className={`w-12 h-6 rounded-full flex items-center p-1 transition-colors ${formData.include_delivery ? 'bg-[#6A0FAD]' : 'bg-neutral-300'}`}>
                              <div className={`w-4 h-4 bg-white rounded-full transition-transform ${formData.include_delivery ? 'translate-x-6' : 'translate-x-0'}`} />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            {plans.length === 0 ? (
                              <div className="col-span-1 md:col-span-2 p-6 bg-neutral-50 rounded-2xl text-center border border-neutral-200">
                                <p className="text-sm font-bold text-neutral-800 mb-1">No pre-configured plans found for this configuration.</p>
                                <p className="text-xs text-neutral-500 max-w-md mx-auto">
                                  Matching <strong>{formData.planDuration}</strong> ({formData.planFrequency}) with meal slots: <strong>{formData.mealSlots.join(', ') || 'None selected'}</strong>.
                                </p>
                                <p className="text-xs text-[#6A0FAD] font-bold mt-2">
                                  You can configure standard plans in Admin &gt; Plans, or use &quot;Create Custom Plan&quot; below.
                                </p>
                              </div>
                            ) : (
                              plans.map(p => {
                                const isStandard = p.plan_type !== 'CUSTOM';
                                const isSelected = formData.selectedPlanId === p._id;
                                return (
                                  <div 
                                    key={p._id} 
                                    onClick={() => { updateField("selectedPlanId", p._id); fetchPreview(p._id, formData.goal, customer?.calorie_profile?.mealCalories || {}, undefined, undefined, customSchedule); }}
                                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all ${
                                      isSelected 
                                        ? isStandard 
                                          ? "border-blue-600 bg-blue-50/20 shadow-sm" 
                                          : "border-[#6A0FAD] bg-[#6A0FAD]/5 shadow-sm" 
                                        : "border-neutral-200 hover:border-neutral-300"
                                    }`}
                                  >
                                    <div className="flex justify-between items-start mb-2">
                                      <div>
                                        <h4 className="font-bold text-neutral-900">{p.name}</h4>
                                        <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                          isStandard ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-[#6A0FAD]"
                                        }`}>
                                          {isStandard ? "Standard • Fixed Recipe (As-Is)" : "Custom • Dynamic Scaled"}
                                        </span>
                                      </div>
                                      {isSelected && <Check className={`w-5 h-5 ${isStandard ? "text-blue-600" : "text-[#6A0FAD]"}`} />}
                                    </div>
                                    <div className="text-xs text-neutral-500 font-bold uppercase mb-1">
                                      {p.duration} • {p.days} Days
                                    </div>
                                    <div className="text-xs text-neutral-500 mb-2">
                                      {isStandard 
                                        ? "Bowls served as crafted by chef without calorie scaling." 
                                        : "Bowls scaled to customer calorie target."}
                                    </div>
                                    <div className="flex justify-between items-center pt-2 border-t border-neutral-100">
                                      <span className="text-xs text-[#6A0FAD] font-bold">Meals: {p.included_meal_slots?.join(', ')}</span>
                                      <span className="text-[10px] font-black text-neutral-700 uppercase">{isStandard ? "As-Is Portion" : "Custom Scaled"}</span>
                                    </div>
                                  </div>
                                );
                              })
                            )}

                            {/* Custom Builder Card */}
                            <div 
                              onClick={() => { updateField("selectedPlanId", "CUSTOM_BUILDER"); fetchPreview("CUSTOM_BUILDER", formData.goal, customer?.calorie_profile?.mealCalories || {}, undefined, undefined, customSchedule); }}
                              className={`p-4 rounded-2xl border-2 border-dashed cursor-pointer transition-all ${formData.selectedPlanId === "CUSTOM_BUILDER" ? "border-orange-500 bg-orange-50 shadow-sm" : "border-neutral-300 bg-neutral-50 hover:border-orange-500 hover:bg-orange-50/50"}`}
                            >
                              <div className="flex justify-between items-start mb-2">
                                <div>
                                  <h4 className="font-bold text-orange-600">{customSchedule.length > 0 ? "✨ Your Custom Plan" : "✨ Create Custom Plan"}</h4>
                                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-orange-100 text-orange-700">
                                    Bespoke • Slot-by-Slot
                                  </span>
                                </div>
                                {formData.selectedPlanId === "CUSTOM_BUILDER" && <Check className="w-5 h-5 text-orange-500" />}
                              </div>
                              <div className="text-xs text-neutral-500 font-bold uppercase mb-1">
                                {formData.planDuration} • {formData.planFrequency}
                              </div>
                              <div className="text-xs text-neutral-500 mb-2">
                                Build your exact daily bowl rotation manually with custom scaling.
                              </div>
                              <div className="flex justify-between items-center pt-2 border-t border-orange-100">
                                <span className="text-xs text-orange-600 font-bold">{customSchedule.length > 0 ? `${customSchedule.length} bowls mapped` : "Build rotation"}</span>
                                <span className="text-[10px] font-black text-orange-700 uppercase">Custom Rotation</span>
                              </div>
                            </div>
                          </div>

                          {formData.selectedPlanId === "CUSTOM_BUILDER" && formData.mealSlots.length > 0 && (
                            <div className="mt-6">
                              <CustomScheduleBuilder
                                days={parseInt(formData.planFrequency.split(" ")[0]) || 5}
                                mealSlots={formData.mealSlots}
                                initialSchedule={customSchedule}
                                onChange={(sched) => {
                                  setCustomSchedule(sched);
                                }}
                              />
                            </div>
                          )}

                          <div className="mb-6 mt-6">
                            <label className="block text-sm font-bold text-neutral-900 mb-2">Plan Start Date</label>
                            <input
                              type="date"
                              value={formData.plan_start_date || ""}
                              onChange={(e) => updateField("plan_start_date", e.target.value)}
                              className="w-full bg-white border border-neutral-300 rounded-xl px-4 py-3 text-sm text-neutral-900 focus:outline-none focus:border-[#6A0FAD]"
                            />
                            <p className="text-xs text-neutral-500 font-medium mt-1">Leave empty to start immediately.</p>
                          </div>

                        </div>
                      )}
                    </div>
                  ) : (
                    <div>
                      {(() => {
                        const currentPlan = allPlans.find(p => p._id === customer.selected_plan_id);
                        const isBespokeSystemPlan = !currentPlan && customer?.custom_schedule && customer.custom_schedule.length > 0;
                        
                        if (!currentPlan && !isBespokeSystemPlan) return <div className="text-sm text-neutral-500 italic">No plan assigned</div>;

                        return (
                          <div className="flex flex-col gap-4">
                            {isBespokeSystemPlan ? (
                              <div className="p-4 rounded-2xl border border-orange-500/20 bg-orange-500/5 flex justify-between items-center">
                                <div>
                                  <h4 className="font-bold text-lg text-orange-600 mb-1">Bespoke Custom Plan</h4>
                                  <div className="text-xs text-neutral-600 font-bold uppercase">
                                    {customer.calorie_profile?.mealSlots?.length || 3} Meals • Bespoke Matrix
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs font-bold text-neutral-500 uppercase mb-1">Custom Schedule</div>
                                  <div className="text-sm font-black text-neutral-900">{customer.custom_schedule.length} Bowls Mapped</div>
                                </div>
                              </div>
                            ) : (
                              <div className="p-4 rounded-2xl border border-[#6A0FAD]/20 bg-[#6A0FAD]/5 flex justify-between items-center">
                                <div>
                                  <h4 className="font-bold text-lg text-[#6A0FAD] mb-1">{currentPlan?.name}</h4>
                                  <div className="text-xs text-neutral-600 font-bold uppercase">
                                    {currentPlan?.duration} • {currentPlan?.days} Days
                                  </div>
                                </div>
                                <div className="text-right">
                                  <div className="text-xs font-bold text-neutral-500 uppercase mb-1">Included Meals</div>
                                  <div className="text-sm font-black text-neutral-900">{currentPlan?.included_meal_slots?.join(', ')}</div>
                                </div>
                              </div>
                            )}

                            {customer?.custom_schedule && customer.custom_schedule.length > 0 && (
                              <div className="mt-2">
                                <div 
                                  className="flex items-center justify-between mb-3 cursor-pointer group p-2 -mx-2 rounded-lg hover:bg-neutral-50 transition-colors"
                                  onClick={() => setShowMenuRotation(!showMenuRotation)}
                                >
                                  <h5 className="text-xs font-bold text-neutral-500 uppercase tracking-wider group-hover:text-[#6A0FAD] transition-colors">Menu Rotation</h5>
                                  <ChevronDown className={`w-4 h-4 text-neutral-400 transition-transform duration-200 ${showMenuRotation ? "rotate-180" : ""}`} />
                                </div>
                                {showMenuRotation && (
                                <div className="space-y-3">
                                  {Array.from(new Set(customer.custom_schedule.map((s: any) => s.day_index))).sort((a: any, b: any) => a - b).map((day: any) => {
                                    const dayMeals = customer.custom_schedule.filter((s: any) => s.day_index === day);
                                    if (dayMeals.length === 0) return null;
                                    
                                    // sort meals by slot roughly
                                    const slotOrder = ['breakfast', 'lunch', 'dinner', 'snack'];
                                    dayMeals.sort((a: any, b: any) => slotOrder.indexOf(a.meal_slot) - slotOrder.indexOf(b.meal_slot));
                                    
                                    return (
                                      <div key={day} className="flex flex-col sm:flex-row gap-3 sm:items-center p-3 rounded-xl border border-neutral-100 bg-neutral-50">
                                        <div className="w-16 shrink-0 flex flex-col items-center justify-center bg-white rounded-lg p-2 border border-neutral-100">
                                          <span className="text-[10px] font-bold text-neutral-500 uppercase">Day</span>
                                          <span className="text-sm font-black text-neutral-900">{day}</span>
                                        </div>
                                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                                          {dayMeals.map((meal: any, idx: number) => (
                                            <div key={idx} className="bg-white p-2.5 rounded-lg border border-neutral-100 flex flex-col justify-between group hover:border-[#6A0FAD]/40 transition-colors">
                                              <div>
                                                <div className="flex items-center justify-between">
                                                  <div className="text-[10px] font-bold text-orange-500 uppercase mb-0.5">{meal.meal_slot}</div>
                                                  {meal.is_customized && (
                                                    <span className="text-[9px] font-black bg-purple-100 text-[#6A0FAD] px-1 py-0.2 rounded flex items-center gap-0.5">
                                                      <Sparkles className="w-2.5 h-2.5" /> CUSTOM
                                                    </span>
                                                  )}
                                                </div>
                                                <div className="text-xs font-bold text-neutral-900 line-clamp-2 leading-tight">{meal.bowl_name || "Unknown Bowl"}</div>
                                                {meal.custom_price && (
                                                  <div className="text-[10px] text-neutral-500 font-semibold mt-0.5">₹{meal.custom_price} • {meal.custom_calories} kcal</div>
                                                )}
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleOpenMealCustomizer(meal)}
                                                className="mt-2 text-[10px] font-bold text-[#6A0FAD] bg-[#6A0FAD]/10 hover:bg-[#6A0FAD]/20 py-1 px-2 rounded-md flex items-center justify-center gap-1 transition-colors"
                                              >
                                                <SlidersHorizontal className="w-3 h-3" /> Customize
                                              </button>
                                            </div>
                                          ))}

                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Plan Customization Preview */}
                {isPreviewLoading && (
                  <div className="flex items-center justify-center p-8 bg-white rounded-2xl border border-neutral-200">
                    <BowlLoader className="w-8 h-8 text-[#6A0FAD]" />
                    <span className="ml-3 text-neutral-600 font-bold">Calculating personalized macros & pricing...</span>
                  </div>
                )}



                {!isPreviewLoading && previewData && (
                  <div className="space-y-6">
                                                            {/* Financial Summary */}
                    {(() => {
                      const totalBowls = previewData.scaled_matrix?.length || 1;
                      const grossPrice = previewData.gross_price || 0;
                      const isCustomBuilder = formData.selectedPlanId === "CUSTOM_BUILDER";
                      const activeDiscountPct = isCustomBuilder
                        ? (parseFloat(formData.customDiscountPct) || 0)
                        : (previewData.discount_percentage || 0);

                      const roundTo9 = (val: number) => Math.floor(val / 10) * 10 + 9;
                      const computedDiscountAmount = isCustomBuilder
                        ? Math.round(grossPrice * (activeDiscountPct / 100))
                        : (previewData.discount_amount || 0);
                      const defaultFinal = isCustomBuilder
                        ? (activeDiscountPct > 0 ? roundTo9(grossPrice - computedDiscountAmount) : grossPrice)
                        : (previewData.final_discounted_price || 0);

                      const isOverride = formData.isOverrideEnabled;
                      const overrideVal = parseFloat(formData.overrideTotalPrice) || 0;
                      
                      const actualFinal = (isOverride && formData.overrideTotalPrice !== "") ? overrideVal : defaultFinal;
                      const totalDiscount = grossPrice - actualFinal;
                      const discountPct = grossPrice > 0 ? ((totalDiscount / grossPrice) * 100).toFixed(1) : "0";
                      
                      const overrideDiff = defaultFinal - actualFinal;

                      return (
                        <div className="bg-white rounded-3xl border border-neutral-200 shadow-sm overflow-hidden mb-6">
                          <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-neutral-200">
                            
                            {/* LEFT COLUMN: Cost Breakdown */}
                            <div className="p-6 md:p-8 flex-1 flex flex-col gap-4">
                              <div className="text-xs font-black text-neutral-400 uppercase tracking-widest mb-1">Total Cost Breakdown</div>
                              
                              <div className="flex flex-col gap-3">
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-neutral-500 font-medium">Raw Materials</span> 
                                  <span className="font-bold text-neutral-900">₹{previewData.total_raw_cost ?? 0}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-neutral-500 font-medium">Packaging</span> 
                                  <span className="font-bold text-neutral-900">₹{previewData.total_packaging_cost ?? 0}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-neutral-500 font-medium flex items-center gap-2">
                                    Delivery
                                    {previewData.delivery_distance_km > 0 && (
                                      <span className="text-[10px] bg-neutral-100 px-1.5 py-0.5 rounded-md text-neutral-500 font-bold leading-none">{previewData.delivery_distance_km} km</span>
                                    )}
                                  </span> 
                                  <span className="font-bold text-neutral-900">₹{previewData.total_delivery_cost ?? 0}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-neutral-500 font-medium">Fixed Cost (Margin)</span> 
                                  <span className="font-bold text-neutral-900">₹{previewData.total_fixed_cost ?? 0}</span>
                                </div>
                              </div>
                              
                              <div className="flex justify-between items-center text-sm mt-2 pt-4 border-t border-dashed border-neutral-200">
                                <span className="font-bold text-neutral-900">Calculated Gross</span> 
                                <span className="font-black text-lg text-neutral-900">₹{grossPrice}</span>
                              </div>
                            </div>

                            {/* RIGHT COLUMN: Final Billing */}
                            <div className="p-6 md:p-8 flex-1 flex flex-col gap-4 bg-neutral-50/50">
                              <div className="text-xs font-black text-[#6A0FAD] uppercase tracking-widest mb-1">Final Billed Amount</div>
                              
                              <div className="flex flex-col gap-3">
                                <div className="flex justify-between items-center text-sm">
                                  <span className="text-neutral-500 font-medium">Base Discount ({activeDiscountPct}%)</span> 
                                  <span className="font-bold text-red-500">- ₹{computedDiscountAmount}</span>
                                </div>
                                
                                {(isOverride && formData.overrideTotalPrice !== "") && (
                                  <div className="flex justify-between items-center text-sm">
                                    <span className="text-neutral-500 font-medium">Override Adj</span> 
                                    <span className={`font-bold ${overrideDiff > 0 ? "text-red-500" : "text-amber-500"}`}>
                                      {overrideDiff > 0 ? `- ₹${overrideDiff.toFixed(2)}` : `+ ₹${Math.abs(overrideDiff).toFixed(2)}`}
                                    </span>
                                  </div>
                                )}
                                
                                <div className="flex justify-between items-center text-sm mt-1">
                                  <span className="font-bold text-red-600">Total Discount</span> 
                                  <span className="font-black text-red-600">- ₹{totalDiscount.toFixed(2)} ({discountPct}%)</span>
                                </div>
                              </div>

                              <div className="text-5xl font-black text-[#6A0FAD] tracking-tight mt-2 mb-2">₹{actualFinal}</div>
                              
                              {isEditMode && (
                                <div className="mt-auto w-full flex flex-col gap-3">
                                  {formData.selectedPlanId === "CUSTOM_BUILDER" && (
                                    <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
                                      <label className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2 block">Custom Plan Discount (%)</label>
                                      <input 
                                        type="number"
                                        placeholder="e.g. 10"
                                        value={formData.customDiscountPct}
                                        onChange={(e) => updateField("customDiscountPct", e.target.value)}
                                        onBlur={() => fetchPreview(formData.selectedPlanId || "", formData.goal, customer?.calorie_profile?.mealCalories || {}, undefined, undefined, customSchedule)}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 text-sm text-neutral-900 font-bold focus:outline-none focus:border-[#6A0FAD]"
                                      />
                                    </div>
                                  )}
                                  <div className="bg-white p-4 rounded-2xl border border-neutral-200 shadow-sm">
                                    <label className="flex items-center gap-3 cursor-pointer mb-2">
                                    <div className="relative flex items-center justify-center">
                                      <input 
                                        type="checkbox" 
                                        checked={formData.isOverrideEnabled} 
                                        onChange={(e) => updateField("isOverrideEnabled", e.target.checked)} 
                                        className="w-5 h-5 text-[#6A0FAD] bg-gray-50 border-gray-300 rounded cursor-pointer focus:ring-[#6A0FAD] focus:ring-offset-0"
                                      />
                                    </div>
                                    <span className="text-xs font-black text-neutral-700 uppercase tracking-widest mt-0.5">Override Price</span>
                                  </label>
                                  {formData.isOverrideEnabled && (
                                    <div className="mt-3 relative">
                                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                        <span className="text-neutral-500 font-bold">₹</span>
                                      </div>
                                      <input 
                                        type="number" 
                                        placeholder="Custom total..."
                                        value={formData.overrideTotalPrice} 
                                        onChange={(e) => updateField("overrideTotalPrice", e.target.value)}
                                        className="w-full bg-neutral-50 border border-neutral-200 rounded-xl pl-8 pr-4 py-3 text-neutral-900 font-black focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] transition-all"
                                      />
                                    </div>
                                  )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {(() => {
                      const selectedPlanObj = allPlans.find(p => p._id === formData.selectedPlanId);
                      const isStandardPlan = selectedPlanObj?.plan_type !== 'CUSTOM' && formData.selectedPlanId !== "CUSTOM_BUILDER";
                      return (
                        <div className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
                          <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 flex justify-between items-center">
                            <div>
                              <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider">
                                {isStandardPlan ? "Standard Meal Schedule (Fixed Recipe / As-Is)" : "Customized Meal Schedule"}
                              </h3>
                              <p className="text-xs text-neutral-500 font-medium mt-0.5">
                                {isStandardPlan ? "Standard chef-crafted portions without macro alterations." : "Dynamically scaled to customer's target calories."}
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              {isStandardPlan && (
                                <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">
                                  Fixed Recipe Portion
                                </span>
                              )}
                              {isEditMode && (
                                <button type="button" onClick={() => fetchPreview(formData.selectedPlanId || "", formData.goal, customer?.calorie_profile?.mealCalories || {})} className="text-xs font-bold text-[#6A0FAD] hover:underline">
                                  Refresh Preview
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="divide-y divide-neutral-100 max-h-96 overflow-y-auto">
                            {previewData.scaled_matrix.map((item: any, idx: number) => (
                              <div key={idx} className="p-4 hover:bg-neutral-50 transition-colors flex items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                  <div className="w-12 h-12 bg-neutral-100 rounded-xl flex flex-col items-center justify-center shrink-0">
                                    <span className="text-[10px] font-bold text-neutral-500 uppercase">Day</span>
                                    <span className="text-sm font-black text-neutral-900">{item.day_index + 1}</span>
                                  </div>
                                  <div>
                                    <div className="text-xs font-bold text-[#6A0FAD] uppercase tracking-wider mb-1 flex items-center gap-2">
                                      <span>{item.meal_type}</span>
                                      {item.is_customized && (
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-700">
                                          <Sparkles className="w-2.5 h-2.5" /> Customized
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-sm font-bold text-neutral-900 flex items-center gap-2">
                                      {item.bowl_name}
                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] font-bold text-neutral-400 line-through">
                                          ₹{item.scaled_price?.toFixed(2)}
                                        </span>
                                        {(() => {
                                          const defaultFinal = previewData.final_discounted_price || 0;
                                          const isOverride = formData.isOverrideEnabled;
                                          const overrideVal = parseFloat(formData.overrideTotalPrice) || 0;
                                          const actualFinal = (isOverride && formData.overrideTotalPrice !== "") ? overrideVal : defaultFinal;
                                          const finalAvg = actualFinal / (previewData.scaled_matrix.length || 1);
                                          const diff = (item.scaled_price || 0) - finalAvg;
                                          return (
                                            <>
                                              <span className="text-[9px] font-bold text-red-500">
                                                -{diff > 0 ? '₹' + diff.toFixed(2) : '+₹' + Math.abs(diff).toFixed(2)}
                                              </span>
                                              <span className="text-[10px] font-bold text-[#16A34A] bg-[#16A34A]/10 px-2 py-0.5 rounded-full">
                                                ₹{finalAvg.toFixed(2)}
                                              </span>
                                            </>
                                          )
                                        })()}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="flex items-center gap-4">
                                  <div className="hidden sm:flex items-center gap-3">
                                    <div className="text-center"><div className="text-xs font-black text-neutral-900">{Math.round(item.scaled_protein)}g</div><div className="text-[9px] font-bold text-neutral-500 uppercase">Pro</div></div>
                                    <div className="text-center"><div className="text-xs font-black text-neutral-900">{Math.round(item.scaled_carbs)}g</div><div className="text-[9px] font-bold text-neutral-500 uppercase">Carb</div></div>
                                    <div className="text-center"><div className="text-xs font-black text-neutral-900">{Math.round(item.scaled_fats)}g</div><div className="text-[9px] font-bold text-neutral-500 uppercase">Fat</div></div>
                                  </div>
                                  <div className="text-right">
                                    <div className="text-sm font-black text-neutral-900">{Math.round(item.scaled_calories)} <span className="text-xs text-neutral-500 font-medium">kcal</span></div>
                                    {item.target_calories && item.target_calories > 0 ? (
                                      <div className="text-[10px] font-bold text-green-600 uppercase">Target: {item.target_calories}</div>
                                    ) : (
                                      <div className="text-[10px] font-bold text-blue-600 uppercase">Fixed Recipe</div>
                                    )}
                                  </div>
                                  {isEditMode && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPreviewCustomizer(item)}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm ${
                                        item.is_customized
                                          ? "bg-purple-100 text-[#6A0FAD] border border-purple-200 hover:bg-purple-200"
                                          : "bg-neutral-100 text-neutral-700 hover:bg-[#6A0FAD] hover:text-white"
                                      }`}
                                      title="Customize bowl ingredients & weights"
                                    >
                                      <SlidersHorizontal className="w-3.5 h-3.5" />
                                      <span>{item.is_customized ? "Edit Custom" : "Customize"}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                )}

              </div>

              {/* Right Column (Status & Macros) */}
              <div className="space-y-6">
                
                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-2xl border border-green-100 p-6 shadow-sm">
                  <h3 className="text-xs font-bold text-green-700 uppercase tracking-wider mb-2">Total Calories Delivered</h3>
                  <div className="flex items-end gap-2">
                    <span className="text-3xl font-black text-green-900">
                      {customer.total_calories_ordered ? customer.total_calories_ordered.toLocaleString("en-US", { maximumFractionDigits: 1 }) : "0"}
                    </span>
                    <span className="text-sm font-bold text-green-700 mb-1">kcal</span>
                  </div>
                  <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider mt-2">Lifetime Consumption</p>
                </div>

                <div className="bg-white rounded-2xl border border-neutral-200 p-6">
                  <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4">Customer Status</h3>
                  {isEditMode ? (
                    <select value={formData.status} onChange={e => updateField("status", e.target.value)} className="w-full bg-[#f8f5fb] border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]">
                      <option value="ONBOARDING">Onboarding</option>
                      <option value="PENDING_PLAN">Pending Plan</option>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  ) : (
                    <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                      customer.status === "ONBOARDING" ? "bg-blue-100 text-blue-800" :
                      customer.status === "PENDING_PLAN" ? "bg-yellow-100 text-yellow-800" :
                      customer.status === "ACTIVE" ? "bg-green-100 text-green-800" :
                      "bg-gray-100 text-gray-800"
                    }`}>
                      {customer.status}
                    </span>
                  )}
                </div>

                {customer.calorie_profile && (
                  <div className="bg-white rounded-2xl border border-neutral-200 p-6">
                    <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4">Calculated TDEE</h3>
                    <div className="flex items-center justify-center p-6 bg-[#6A0FAD]/5 rounded-2xl border border-[#6A0FAD]/10 mb-6">
                      <div className="text-center">
                        <div className="text-3xl font-black text-[#6A0FAD]">{customer.calorie_profile.total}</div>
                        <div className="text-xs font-bold text-neutral-500 uppercase tracking-wider mt-1">Kcal / Day</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-center">
                        <div className="text-lg font-bold text-neutral-900">{customer.calorie_profile.protein}g</div>
                        <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Protein</div>
                      </div>
                      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-center">
                        <div className="text-lg font-bold text-neutral-900">{customer.calorie_profile.carbs}g</div>
                        <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Carbs</div>
                      </div>
                      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-center">
                        <div className="text-lg font-bold text-neutral-900">{customer.calorie_profile.fat}g</div>
                        <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Fats</div>
                      </div>
                      <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-100 text-center">
                        <div className="text-lg font-bold text-neutral-900">{customer.calorie_profile.fiber}g</div>
                        <div className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider">Fiber</div>
                      </div>
                    </div>
                    
                    <div className="pt-6 border-t border-neutral-100 space-y-6">
                      <div>
                        <label className="block text-xs font-bold text-[#6A0FAD] uppercase tracking-wider mb-2">Probae Calorie Target</label>
                        {isEditMode ? (
                          <div>
                            <div className="flex items-center gap-3">
                              <input 
                                type="number" 
                                value={formData.probaeTarget}
                                onChange={(e) => handleProbaeTargetChange(Number(e.target.value))}
                                disabled={customer.status === "ACTIVE"}
                                className={`w-32 border border-neutral-200 rounded-xl px-4 py-3 font-bold outline-none ${customer.status === "ACTIVE" ? "bg-neutral-100 text-neutral-400 cursor-not-allowed" : "bg-[#f8f5fb] text-neutral-900 focus:ring-2 focus:ring-[#6A0FAD]/20"}`}
                              />
                              <span className="text-neutral-500 font-medium text-sm">kcal / day</span>
                            </div>
                            {customer.status === "ACTIVE" && (
                              <div className="text-[10px] text-red-500 font-bold mt-2">Matrix locked while subscription is active.</div>
                            )}
                          </div>
                        ) : (
                          <div className="text-2xl font-black text-neutral-900">{customer.calorie_profile.probaeTarget || formData.probaeTarget} <span className="text-sm text-neutral-500 font-medium">kcal / day</span></div>
                        )}
                      </div>

                      {formData.mealSlots.length > 0 && (
                        <div>
                          <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-4 flex justify-between items-center">
                            <span>Meal Allocation</span>
                            <span className={Object.values(formData.mealCalories).reduce((a,b)=>a+b,0) !== formData.probaeTarget ? "text-red-500 font-bold" : "text-[#6A0FAD] font-bold"}>
                              {Object.values(formData.mealCalories).reduce((a,b)=>a+b,0)} / {formData.probaeTarget}
                            </span>
                          </label>
                          <div className="space-y-4">
                            {formData.mealSlots.map(slot => {
                              const isLocked = formData.lockedMeals[slot];
                              return (
                                <div key={slot} className="flex items-center gap-2 sm:gap-3">
                                  <div className="w-16 shrink-0 text-[10px] sm:text-xs font-bold text-neutral-700 uppercase tracking-wider whitespace-nowrap">{slot}</div>
                                  {isEditMode ? (
                                    <>
                                      <button type="button" onClick={() => toggleLock(slot)} disabled={customer.status === "ACTIVE"} className={`p-1 sm:p-1.5 shrink-0 rounded-lg transition-colors ${isLocked ? "bg-red-100 text-red-600" : "bg-neutral-100 text-neutral-400 hover:bg-neutral-200"} ${customer.status === "ACTIVE" ? "opacity-50 cursor-not-allowed" : ""}`}>
                                        {isLocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                                      </button>
                                      <input 
                                        type="range" 
                                        min="0"
                                        max={formData.probaeTarget} 
                                        value={formData.mealCalories[slot] || 0}
                                        onChange={(e) => handleMealCalorieChange(slot, Number(e.target.value))}
                                        disabled={isLocked || customer.status === "ACTIVE"}
                                        className={`flex-1 min-w-[40px] ${isLocked || customer.status === "ACTIVE" ? "opacity-50 cursor-not-allowed grayscale" : "accent-[#6A0FAD]"}`}
                                      />
                                      <div className="w-16 sm:w-20 shrink-0 relative">
                                        <input
                                          type="number"
                                          value={formData.mealCalories[slot] || 0}
                                          onChange={(e) => handleMealCalorieChange(slot, Number(e.target.value))}
                                          disabled={isLocked || customer.status === "ACTIVE"}
                                          className={`w-full border-none rounded-lg px-1 sm:px-2 py-1.5 text-xs sm:text-sm font-bold text-center focus:ring-2 focus:ring-[#6A0FAD]/20 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${isLocked || customer.status === "ACTIVE" ? "bg-neutral-100 text-neutral-400" : "bg-[#f8f5fb] text-neutral-900"}`}
                                        />
                                      </div>
                                    </>
                                  ) : (
                                    <div className="flex-1 flex justify-end text-lg font-bold text-neutral-900">{customer.calorie_profile.mealCalories?.[slot] || formData.mealCalories[slot] || 0} <span className="text-xs text-neutral-500 font-medium ml-1">kcal</span></div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {isEditMode && (
                      <p className="text-xs text-neutral-500 mt-6 text-center">
                        *Macros will auto-recalculate if you update biological factors.
                      </p>
                    )}
                  </div>
                )}
              </div>

            </div>
            </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={() => {
          setShowConfirmModal(false);
          handleSave();
        }}
        title="Assign Plan & Finalize"
        message="Are you sure you want to assign this plan to the customer and finalize their setup?"
        type="info"
        confirmText="Yes, Finalize"
        cancelText="Cancel"
      />

      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        title="Delete Customer"
        message={`Are you sure you want to delete ${customer?.name}? This action cannot be undone.`}
        confirmText={isDeleting ? "Deleting..." : "Delete Customer"}
        type="delete"
      />
      
      <ConfirmationModal
        isOpen={!!errorMsg}
        onClose={() => setErrorMsg("")}
        title="Action Failed"
        message={errorMsg}
        type="error"
        cancelText="Close"
      />

      <ConfirmationModal
        isOpen={showToggleUserModal}
        onClose={() => !togglingUserStatus && setShowToggleUserModal(false)}
        isLoading={togglingUserStatus}
        onConfirm={async () => {
          if (!customer?.ulid) return;
          try {
            setTogglingUserStatus(true);
            const res: any = await endpoints.customers.toggleUserStatus(customer.ulid);
            setCustomer((prev: any) =>
              prev
                ? {
                    ...prev,
                    user_account: {
                      ...prev.user_account,
                      is_active: Boolean(res?.is_active),
                    },
                  }
                : prev
            );
            setShowToggleUserModal(false);
          } catch (err: any) {
            setShowToggleUserModal(false);
            setErrorMsg(err?.message || "Failed to update account status.");
          } finally {
            setTogglingUserStatus(false);
          }
        }}
        title={
          customer?.user_account?.is_active
            ? "Deactivate Login Account"
            : "Activate Login Account"
        }
        message={
          customer?.user_account?.is_active
            ? `Are you sure you want to deactivate @${customer?.user_account?.username}? They will be logged out immediately and unable to sign in until reactivated.`
            : `Are you sure you want to activate @${customer?.user_account?.username} so they can sign in again?`
        }
        type={customer?.user_account?.is_active ? "delete" : "success"}
        confirmText={
          customer?.user_account?.is_active ? "Yes, Deactivate" : "Yes, Activate"
        }
        cancelText="Cancel"
      />

      {/* Delete / Cancel Plan Modal */}
      {showCancelPlanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-neutral-100 space-y-6">
            <div className="flex items-start justify-between">
              <div>
                <span className="px-3 py-1 bg-red-100 text-red-700 text-xs font-bold rounded-full uppercase tracking-wider">
                  Destructive Action
                </span>
                <h3 className="text-xl font-black text-neutral-900 mt-2">
                  Cancel & Remove Plan
                </h3>
                <p className="text-xs text-neutral-500 mt-1">
                  Remove currently assigned plan and choose financial and quota reversal options.
                </p>
              </div>
              <button 
                onClick={() => setShowCancelPlanModal(false)}
                className="text-neutral-400 hover:text-neutral-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {/* Current Status Highlights */}
            <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-200/80 space-y-2">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-neutral-500">Currently Assigned:</span>
                <span className="font-black text-neutral-900">
                  {allPlans.find(p => p._id === formData.selectedPlanId)?.name || (formData.selectedPlanId === "CUSTOM_BUILDER" ? "Bespoke Custom Plan" : "Assigned Plan")}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="font-bold text-neutral-500">Wallet Balance:</span>
                <span className="font-black text-[#6A0FAD]">₹{(Number(customer?.wallet_balance) || 0).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="font-bold text-neutral-500">Remaining Bowls:</span>
                <span className="font-black text-orange-600">{customer?.remaining_bowl_count || 0} Bowls</span>
              </div>
            </div>

            {/* Config Options */}
            <div className="space-y-4">
              <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={cancelPlanConfig.removeTransaction}
                  onChange={(e) => setCancelPlanConfig(prev => ({ ...prev, removeTransaction: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 rounded border-neutral-300 focus:ring-red-500"
                />
                <div className="text-xs">
                  <div className="font-bold text-neutral-900">
                    Refund Unused Bowl Value to Wallet
                  </div>
                    <div className="text-neutral-500 mt-0.5">
                      Calculates the unused value from bowls remaining, credits that amount to the wallet, and keeps the original plan charge in the ledger.
                    </div>
                    {!cancelPlanConfig.removeRemainingBowls && (
                      <div className="mt-1 font-bold text-amber-700">Clear the remaining bowl quota to issue a refund.</div>
                    )}
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={cancelPlanConfig.removeRemainingBowls}
                  onChange={(e) => setCancelPlanConfig(prev => ({ ...prev, removeRemainingBowls: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 rounded border-neutral-300 focus:ring-red-500"
                />
                <div className="text-xs">
                  <div className="font-bold text-neutral-900">
                    Clear Remaining Bowls Quota
                  </div>
                  <div className="text-neutral-500 mt-0.5">
                    Resets the remaining bowls quota to 0 so no automated orders can consume it.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-2xl border border-neutral-200 bg-white hover:bg-neutral-50 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={cancelPlanConfig.deleteFutureOrders}
                  onChange={(e) => setCancelPlanConfig(prev => ({ ...prev, deleteFutureOrders: e.target.checked }))}
                  className="mt-1 w-4 h-4 text-red-600 rounded border-neutral-300 focus:ring-red-500"
                />
                <div className="text-xs">
                  <div className="font-bold text-neutral-900">
                    Cancel Upcoming Unfulfilled Orders
                  </div>
                  <div className="text-neutral-500 mt-0.5">
                    Cancels any upcoming scheduled orders created for this plan starting today onwards.
                  </div>
                </div>
              </label>

              <div>
                <label className="block text-xs font-bold text-neutral-600 uppercase tracking-wider mb-1.5">
                  Reason / Notes (Logged for Audit)
                </label>
                <textarea
                  value={cancelPlanConfig.reason}
                  onChange={(e) => setCancelPlanConfig(prev => ({ ...prev, reason: e.target.value }))}
                  placeholder="e.g. Customer cancelled subscription, switched diet, etc."
                  rows={2}
                  className="w-full text-sm text-neutral-900 font-medium bg-white border border-neutral-300 rounded-xl p-3 placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 shadow-sm"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCancelPlanModal(false)}
                disabled={isCancellingPlan}
                className="flex-1 px-4 py-3 border border-neutral-200 rounded-xl text-xs font-bold text-neutral-700 hover:bg-neutral-50 transition-colors"
              >
                Keep Plan
              </button>
              <button
                type="button"
                onClick={handleCancelPlan}
                disabled={isCancellingPlan}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isCancellingPlan ? <BowlLoader className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                Confirm & Cancel Plan
              </button>
            </div>
          </div>
        </div>
      )}

      <BowlCustomizerModal
        isOpen={customizerModal.isOpen}
        onClose={() => setCustomizerModal(prev => ({ ...prev, isOpen: false }))}
        bowlUlid={customizerModal.bowlUlid}
        bowlName={customizerModal.bowlName}
        dayIndex={customizerModal.dayIndex}
        mealSlot={customizerModal.mealSlot}
        scheduleUlid={customizerModal.scheduleUlid}
        customerUlid={customer?.ulid || (params?.ulid as string)}
        initialIngredients={customizerModal.initialIngredients}
        basePackagingCost={customizerModal.packagingCost}
        baseFixedCost={customizerModal.fixedCost}
        onSave={async () => {
          await fetchCustomer();
        }}
      />

      {previewCustomizer.isOpen && (
        <BowlCustomizerModal
          isOpen={previewCustomizer.isOpen}
          onClose={() => setPreviewCustomizer(prev => ({ ...prev, isOpen: false }))}
          bowlUlid={previewCustomizer.bowlUlid}
          bowlName={previewCustomizer.bowlName}
          dayIndex={previewCustomizer.dayIndex}
          mealSlot={previewCustomizer.mealSlot}
          initialIngredients={previewCustomizer.initialIngredients}
          basePackagingCost={previewCustomizer.packagingCost}
          baseFixedCost={previewCustomizer.fixedCost}
          onSave={handleSavePreviewCustomization}
        />
      )}
    </div>
  );
}
