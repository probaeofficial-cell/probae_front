"use client";
import { BowlLoader } from "@/components/admin/BowlLoader";
import { useState, useEffect, useMemo, Suspense } from "react";
import { ArrowLeft, CheckCircle2, Search, Plus, Trash2, User, Activity, AlertCircle } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { endpoints } from "@/lib/apiService";
import { Header } from "@/components/admin/Header";
import { ProbaeButton } from "@/components/ProbaeButton";
import { Breadcrumbs } from "@/components/admin/Breadcrumbs";

type OrderType = "PLAN" | "CUSTOM" | "AFFILIATE" | "TRIAL";
type ScalingStrategy = "PROFILE_SCALED" | "STANDARD";

function customerHasCalorieTarget(customer: any): boolean {
  const profile = customer?.calorie_profile;
  if (!profile) return false;
  if (Number(profile.probaeTarget || profile.tdee || 0) > 0) return true;
  return Object.values(profile.mealCalories || {}).some((value: any) => Number(value) > 0);
}

export default function NewOrderPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col flex-1 h-full bg-[#E6E6E6] items-center justify-center">
          <BowlLoader className="w-10 h-10" />
        </div>
      }
    >
      <NewOrderPageContent />
    </Suspense>
  );
}

function NewOrderPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramCustomerUlid = searchParams.get("customer_ulid");
  const paramOrderType = searchParams.get("order_type");
  
  const [customers, setCustomers] = useState<any[]>([]);
  const [bowls, setBowls] = useState<any[]>([]);
  const [mealCategories, setMealCategories] = useState<any[]>([]);
  
  const [targetDate, setTargetDate] = useState(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().split('T')[0]);
  
  // Custom Search States
  const [customerSearch, setCustomerSearch] = useState("");
  const [isCustomerOpen, setIsCustomerOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [orderType, setOrderType] = useState<OrderType>("CUSTOM");
  const [scalingStrategy, setScalingStrategy] = useState<ScalingStrategy>("STANDARD");
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [recalculationError, setRecalculationError] = useState<string | null>(null);

  const [bowlSearch, setBowlSearch] = useState("");
  const [isBowlOpen, setIsBowlOpen] = useState(false);
  const [selectedBowl, setSelectedBowl] = useState<any>(null);
  
  const [selectedMealSlot, setSelectedMealSlot] = useState("");

  useEffect(() => {
    if (mealCategories.length > 0 && !selectedMealSlot) {
      setSelectedMealSlot(mealCategories[0].slug || mealCategories[0].name);
    }
  }, [mealCategories, selectedMealSlot]);

  const [orderItems, setOrderItems] = useState<any[]>([]);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isPaidNow, setIsPaidNow] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [paymentIntent, setPaymentIntent] = useState<string>("");
  const [showWarningModal, setShowWarningModal] = useState(false);

  // If customer_ulid is in URL, fetch customer directly
  useEffect(() => {
    if (!paramCustomerUlid) return;
    const loadSpecificCustomer = async () => {
      try {
        const res = await endpoints.customers.get(paramCustomerUlid) as any;
        if (res && res.ulid) {
          setSelectedCustomer(res);
          setCustomerSearch(res.name);
          const hasPlan = Boolean(
            paramOrderType === "PLAN" ||
            res.subscription_status === "ACTIVE" ||
            (res.remaining_bowl_count && res.remaining_bowl_count > 0) ||
            res.selected_plan_id ||
            res.active_subscription_id
          );
          if (hasPlan || paramOrderType === "PLAN") {
            setOrderType("PLAN");
            setPaymentIntent("PLAN_SUBSCRIPTION");
          } else {
            setOrderType(res.is_affiliate ? "AFFILIATE" : "CUSTOM");
          }
          setScalingStrategy(customerHasCalorieTarget(res) ? "PROFILE_SCALED" : "STANDARD");
        }
      } catch (e) {
        console.error("Failed to load customer from URL parameter", e);
      }
    };
    loadSpecificCustomer();
  }, [paramCustomerUlid, paramOrderType]);

  // Pick sensible defaults for each newly selected customer.
  useEffect(() => {
    if (!selectedCustomer) return;
    const hasPlan = Boolean(
      paramOrderType === "PLAN" ||
      selectedCustomer.subscription_status === "ACTIVE" ||
      (selectedCustomer.remaining_bowl_count && selectedCustomer.remaining_bowl_count > 0) ||
      selectedCustomer.selected_plan_id ||
      selectedCustomer.active_subscription_id
    );
    if (hasPlan || paramOrderType === "PLAN") {
      setOrderType("PLAN");
      setPaymentIntent("PLAN_SUBSCRIPTION");
    } else {
      setOrderType(selectedCustomer.is_affiliate ? "AFFILIATE" : "CUSTOM");
      setPaymentIntent("");
    }
    setScalingStrategy(customerHasCalorieTarget(selectedCustomer) ? "PROFILE_SCALED" : "STANDARD");
  }, [selectedCustomer?.ulid]);

  // Delivery charge state
  const [includeDelivery, setIncludeDelivery] = useState(true);
  const [deliveryInfo, setDeliveryInfo] = useState<{
    delivery_charge: number; distance_km: number | null; free_km: number;
    billable_km: number; charge_per_km: number; configured: boolean; no_location: boolean;
  } | null>(null);
  const [deliveryLoading, setDeliveryLoading] = useState(false);

  // Per-item price override state: { [itemId]: { overridePrice: string, enabled: boolean } }
  const [priceOverrides, setPriceOverrides] = useState<Record<string, { enabled: boolean; price: string }>>({});

  // All meal categories are shown — no time-based filtering
  const availableMealCategories = useMemo(() => mealCategories, [mealCategories]);


  useEffect(() => {
    const fetchData = async () => {
      try {
        const [custData, mealCatData] = await Promise.all([
          endpoints.customers.list({ limit: 100 }) as any,
          endpoints.mealCategories.getMealCategories(1, 100) as any
        ]);
        if (custData.success) setCustomers(custData.customers || []);
        if (mealCatData.items) setMealCategories(mealCatData.items || []); else if (mealCatData.categories) setMealCategories(mealCatData.categories || []);
      } catch (e) {
        console.error(e);
      }
    };
    fetchData();
  }, []);

  // Auto-fetch delivery charge when customer changes
  useEffect(() => {
    if (!selectedCustomer?.ulid) {
      setDeliveryInfo(null);
      setSelectedAddressId("");
      return;
    }
    const locs = Array.isArray(selectedCustomer.saved_locations) ? selectedCustomer.saved_locations : [];
    const defLoc = locs.find((l: any) => l.is_default) || locs[0];
    setSelectedAddressId(defLoc?.id || "");
    const fetchDelivery = async () => {
      setDeliveryLoading(true);
      try {
        const info = await endpoints.settings.calculateDeliveryCharge(selectedCustomer.ulid);
        setDeliveryInfo(info as any);
      } catch {
        setDeliveryInfo(null);
      } finally {
        setDeliveryLoading(false);
      }
    };
    fetchDelivery();
  }, [selectedCustomer?.ulid]);

  useEffect(() => {
    const fetchBowlsForSlot = async () => {
      if (!selectedMealSlot || mealCategories.length === 0) return;
      const cat = mealCategories.find(c => (c.slug === selectedMealSlot || c.name === selectedMealSlot));
      if (!cat) return;
      
      try {
        const bowlData = await endpoints.bowls.getBowls(1, 100, undefined, cat.ulid) as any;
        if (bowlData.items) setBowls(bowlData.items || []); else if (bowlData.bowls) setBowls(bowlData.bowls || []);
      } catch (e) {
        console.error(e);
      }
    };
    
    fetchBowlsForSlot();
    setSelectedBowl(null);
    setBowlSearch("");
  }, [selectedMealSlot, mealCategories]);

  // Also run server-side bowl search (debounced) when typing so >100 bowls are searchable
  useEffect(() => {
    if (selectedBowl || !selectedMealSlot || mealCategories.length === 0) return;
    const cat = mealCategories.find(c => (c.slug === selectedMealSlot || c.name === selectedMealSlot));
    if (!cat) return;

    const q = bowlSearch.trim();
    const timer = setTimeout(async () => {
      try {
        const bowlData = await endpoints.bowls.getBowls(1, 100, q || undefined, cat.ulid) as any;
        if (bowlData.items) setBowls(bowlData.items || []);
        else if (bowlData.bowls) setBowls(bowlData.bowls || []);
      } catch (e) {
        console.error(e);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [bowlSearch, selectedBowl, selectedMealSlot, mealCategories]);

  const filteredCustomers = customers.filter(c => c.name.toLowerCase().includes(customerSearch.toLowerCase()) || c.phone.includes(customerSearch));
  const bowlQuery = bowlSearch.trim().toLowerCase();
  const filteredBowls = bowls.filter(b => {
    if (!bowlQuery) return true;
    const name = String(b.name || "").toLowerCase();
    const code = String(b.bowl_code || b.code || "").toLowerCase();
    const combined = code ? `${name} [${code}]` : name;
    return name.includes(bowlQuery) || (code && code.includes(bowlQuery)) || combined.includes(bowlQuery);
  });

  const changeScalingStrategy = async (nextStrategy: ScalingStrategy) => {
    setScalingStrategy(nextStrategy);
    setRecalculationError(null);
    if (!selectedCustomer || orderItems.length === 0 || nextStrategy === scalingStrategy) return;

    setIsRecalculating(true);
    try {
      const recalculated = await Promise.all(orderItems.map(async (item) => {
        const response = await endpoints.orders.preview({
          customer_ulid: selectedCustomer.ulid,
          bowl_ulid: item.bowlUlid,
          meal_slot: item.mealSlot,
          scaling_strategy: nextStrategy,
        }) as any;
        if (!response?.success || !response.preview) {
          throw new Error(`Could not recalculate ${item.bowlName}.`);
        }
        return {
          ...item,
          previewData: response.preview,
          workingIngredients: JSON.parse(JSON.stringify(response.preview.ingredients)),
        };
      }));
      setOrderItems(recalculated);
    } catch (error) {
      console.error("Failed to recalculate order for scaling strategy", error);
      setRecalculationError("Could not recalculate the cart. Please try again before checkout.");
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleAddBowl = async () => {
    if (!selectedCustomer || !selectedBowl || !selectedMealSlot) return;
    
    setIsPreviewLoading(true);
    try {
      const data = await endpoints.orders.preview({
        customer_ulid: selectedCustomer.ulid,
        bowl_ulid: selectedBowl.ulid,
        meal_slot: selectedMealSlot,
        scaling_strategy: scalingStrategy,
      }) as any;

      if (data.success && data.preview) {
        setOrderItems([
          ...orderItems,
          {
            id: Math.random().toString(36).substr(2, 9),
            bowlUlid: selectedBowl.ulid,
            bowlName: selectedBowl.name,
            mealSlot: selectedMealSlot,
            quantity: 1,
            previewData: data.preview,
            workingIngredients: JSON.parse(JSON.stringify(data.preview.ingredients))
          }
        ]);
        // Reset selection
        setSelectedBowl(null);
        setBowlSearch("");
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const updateItemQuantity = (index: number, qty: number) => {
    const newItems = [...orderItems];
    newItems[index].quantity = Math.max(1, qty);
    setOrderItems(newItems);
  };

  const removeItem = (index: number) => {
    const newItems = [...orderItems];
    newItems.splice(index, 1);
    setOrderItems(newItems);
  };

  // Handle manual weight tweak inside a specific item
  const handleWeightChange = (itemIndex: number, ingIndex: number, newWeightStr: string) => {
    const newWeight = parseFloat(newWeightStr) || 0;
    const newItems = [...orderItems];
    const item = newItems[itemIndex];
    const ing = item.workingIngredients[ingIndex];
    const previewIng = item.previewData?.ingredients?.[ingIndex] || ing;
    
    const originalScaledWeight = Number(previewIng.new_weight ?? previewIng.weight_g ?? ing.new_weight ?? ing.weight_g ?? 0);
    const ratio = originalScaledWeight > 0 ? (newWeight / originalScaledWeight) : 0;
    
    ing.new_weight = newWeight;
    ing.weight_g = newWeight;
    ing.calories = Number(previewIng.calories || 0) * ratio;
    ing.protein = Number(previewIng.protein || 0) * ratio;
    ing.carbs = Number(previewIng.carbs || 0) * ratio;
    ing.fat = Number(previewIng.fat || 0) * ratio;
    ing.fiber = Number(previewIng.fiber || 0) * ratio;
    ing.cost = Number(previewIng.cost || previewIng.raw_cost || 0) * ratio;
    
    setOrderItems(newItems);
  };

  const handleCalorieChange = (itemIndex: number, ingIndex: number, newCalStr: string) => {
    const newCal = parseFloat(newCalStr) || 0;
    const newItems = [...orderItems];
    const item = newItems[itemIndex];
    const ing = item.workingIngredients[ingIndex];
    const previewIng = item.previewData?.ingredients?.[ingIndex] || ing;
    
    const originalScaledCal = Number(previewIng.calories || 0);
    const ratio = originalScaledCal > 0 ? (newCal / originalScaledCal) : 0;
    
    const baseWeight = Number(previewIng.new_weight ?? previewIng.weight_g ?? ing.new_weight ?? ing.weight_g ?? 0);
    ing.calories = newCal;
    ing.new_weight = baseWeight * ratio;
    ing.weight_g = baseWeight * ratio;
    ing.protein = Number(previewIng.protein || 0) * ratio;
    ing.carbs = Number(previewIng.carbs || 0) * ratio;
    ing.fat = Number(previewIng.fat || 0) * ratio;
    ing.fiber = Number(previewIng.fiber || 0) * ratio;
    ing.cost = Number(previewIng.cost || previewIng.raw_cost || 0) * ratio;
    
    setOrderItems(newItems);
  };


  // Calculate live totals for an item (respects price overrides)
  const getItemLiveTotals = (item: any) => {
    const totals = item.workingIngredients.reduce((acc: any, ing: any) => {
      acc.cals += (ing.calories || 0);
      acc.pro += (ing.protein || 0);
      acc.carb += (ing.carbs || 0);
      acc.fat += (ing.fat || 0);
      acc.cost += (ing.cost || 0);
      return acc;
    }, { cals: 0, pro: 0, carb: 0, fat: 0, cost: 0 });

    const explicitCosts = item.previewData ? ((item.previewData.packaging_cost || 0) + (item.previewData.fixed_cost || 0)) : 0;
    const fallbackCosts = item.previewData ? ((item.previewData.final_price || 0) - (item.previewData.new_raw_material_cost || 0)) : 0;
    const additionalCosts = explicitCosts > 0 ? explicitCosts : fallbackCosts;
    
    // If ingredients had no cost data (old records), fallback to the original raw material cost
    const effectiveRawCost = totals.cost > 0 ? totals.cost : (item.previewData?.new_raw_material_cost || 0);
    const computedPrice = effectiveRawCost + additionalCosts;

    // Apply price override if enabled for this item
    const override = priceOverrides[item.id];
    const finalPrice = (override?.enabled && override.price !== "") ? parseFloat(override.price) || computedPrice : computedPrice;

    totals.rawCost = effectiveRawCost;
    totals.packagingCost = item.previewData?.packaging_cost || 0;
    totals.fixedCost = item.previewData?.fixed_cost || 0;
    totals.computedPrice = computedPrice;
    totals.finalPrice = finalPrice;
    totals.isOverridden = !!(override?.enabled && override.price !== "");
    totals.isBelowCost = finalPrice < (effectiveRawCost + (item.previewData?.packaging_cost || 0));
    return totals;
  };

  // Delivery charge for this order
  const effectiveDeliveryCharge = (includeDelivery && deliveryInfo?.delivery_charge) ? deliveryInfo.delivery_charge : 0;

  // Grand total across all items (price * qty) + delivery
  const grandTotal = orderItems.reduce((sum, item) => {
    const totals = getItemLiveTotals(item);
    return sum + (totals.finalPrice * item.quantity);
  }, 0) + effectiveDeliveryCharge;

  const checkDeviation = () => {
    if (!selectedCustomer) return false;
    const targetCalories = selectedCustomer.calorie_profile?.mealCalories || {};
    
    const slotTotals: Record<string, number> = {};
    orderItems.forEach(item => {
      const cals = getItemLiveTotals(item).cals * item.quantity;
      slotTotals[item.mealSlot] = (slotTotals[item.mealSlot] || 0) + cals;
    });

    for (const [slot, total] of Object.entries(slotTotals)) {
      const target = targetCalories[slot] || 0;
      if (Math.abs(total - target) > 50) {
        return true;
      }
    }
    return false;
  };

  const initiateCheckout = () => {
    if (checkDeviation()) {
      setShowWarningModal(true);
    } else {
      handleCheckout();
    }
  };

  const handleCheckout = async () => {
    if (!selectedCustomer || orderItems.length === 0) return;
    setIsSubmitting(true);
    setCheckoutError(null);
    
    const payloadItems = orderItems.map(item => {
      const totals = getItemLiveTotals(item);
      return {
        meal_slot: item.mealSlot,
        bowl_ulid: item.bowlUlid,
        quantity: item.quantity,
        adjusted_calories: totals.cals,
        adjusted_protein: totals.pro,
        adjusted_carbs: totals.carb,
        adjusted_fat: totals.fat,
        adjusted_fiber: item.workingIngredients.reduce((sum: number, ing: any) => sum + ing.fiber, 0),
        adjusted_price: totals.finalPrice,
        raw_material_cost: item.previewData?.new_raw_material_cost || 0,
        packaging_cost: item.previewData?.packaging_cost || 0,
        fixed_cost: item.previewData?.fixed_cost || 0,
        delivery_cost: 0,  // per-item delivery cost is 0; total delivery is on the order
        price_overridden: totals.isOverridden,
        adjusted_ingredients: item.workingIngredients
      };
    });

    try {
      const data = await endpoints.orders.checkout({
        customer_ulid: selectedCustomer.ulid,
        order_type: orderType,
        scaling_strategy: scalingStrategy,
        target_date: targetDate,
        items: payloadItems,
        payment_intent: orderType === "PLAN" ? "PLAN_SUBSCRIPTION" : paymentIntent,
        payment_method: (paymentIntent === 'UPFRONT_PAYMENT' && orderType !== "PLAN") ? paymentMethod : null,
        include_delivery_charge: includeDelivery,
        delivery_cost_total: effectiveDeliveryCharge,
      }) as any;
      
      if (data.success) {
        router.push("/admin/orders");
      }
    } catch (e: any) {
      console.error(e);
      setCheckoutError(e?.message || e?.detail || "Could not complete order checkout.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 h-full bg-[#E6E6E6]">
      <div className="p-4 sm:p-8 h-full rounded-tl-3xl shadow-[0_0_15px_rgba(0,0,0,0.05)] flex flex-col bg-white overflow-hidden relative">
        <Header />
        <Breadcrumbs segments={["Admin", "Orders", "Create Custom Order"]} />
        
        <div className="mt-4 flex-1 flex flex-col min-h-0 overflow-y-auto">
          <div className="max-w-5xl mx-auto w-full space-y-8 pb-32 pt-2">
          <div className="flex items-center gap-4">
            <Link href="/admin/orders" className="p-2 hover:bg-neutral-200 rounded-full transition-colors">
              <ArrowLeft className="w-5 h-5 text-neutral-600" />
            </Link>
            <h1 className="text-3xl font-black text-neutral-900 tracking-tight">Create Custom Order</h1>
          </div>

          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-neutral-200 shadow-sm space-y-8">
            
            {/* Top Selection Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative">
              <div>
                <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Target Date</label>
                <input 
                  type="date" 
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none"
                />
              </div>

              <div className="relative">
                <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Select Customer</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Search className="h-4 w-4 text-neutral-400" />
                  </div>
                  <input
                    type="text"
                    placeholder="Search by name or phone..."
                    value={selectedCustomer ? selectedCustomer.name : customerSearch}
                    onChange={(e) => {
                      setCustomerSearch(e.target.value);
                      setSelectedCustomer(null);
                      setOrderItems([]);
                      setPriceOverrides({});
                      setIsCustomerOpen(true);
                    }}
                    onFocus={() => setIsCustomerOpen(true)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl pl-10 pr-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none"
                  />
                  {isCustomerOpen && (
                    <div className="absolute z-10 mt-1 w-full bg-white border border-neutral-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-4 text-sm text-neutral-500 text-center">No customers found</div>
                      ) : (
                        filteredCustomers.map(c => (
                          <div 
                            key={c.ulid}
                            className="px-4 py-3 hover:bg-neutral-50 cursor-pointer border-b border-neutral-100 last:border-0"
                            onClick={() => {
                              setOrderItems([]);
                              setPriceOverrides({});
                              setSelectedCustomer(c);
                              setCustomerSearch(c.name);
                              setIsCustomerOpen(false);
                            }}
                          >
                            <div className="font-bold text-neutral-900">{c.name}</div>
                            <div className="text-xs text-neutral-500">{c.phone}</div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Detail Card */}
            {selectedCustomer && (
              <div className="bg-[#f8f5fb] border border-[#6A0FAD]/20 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-6">
                <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center border border-neutral-200 shadow-sm shrink-0">
                  <User className="w-8 h-8 text-[#6A0FAD]" />
                </div>
                <div className="flex-1 w-full">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h3 className="text-xl font-black text-neutral-900">{selectedCustomer.name}</h3>
                    <div className="flex items-center gap-2">
                      {orderType === "PLAN" ? (
                        <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                          (selectedCustomer.remaining_bowl_count ?? 0) > 0
                            ? "bg-green-100 text-green-700 border border-green-200"
                            : "bg-red-100 text-red-700 border border-red-200"
                        }`}>
                          Plan Quota: {selectedCustomer.remaining_bowl_count ?? 0} Bowls Left
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-neutral-100 text-neutral-600">
                          {orderType} Order
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-4 mt-2 mb-4">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-600">
                      <Activity className="w-4 h-4 text-[#6A0FAD]" />
                      Goal: <span className="text-neutral-900 font-bold uppercase">{selectedCustomer.goal || 'General'}</span>
                    </div>
                    {selectedCustomer.calorie_profile?.tdee && (
                      <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-600">
                        Total Target: <span className="text-neutral-900 font-bold">{Math.round(selectedCustomer.calorie_profile.probaeTarget || selectedCustomer.calorie_profile.tdee)} kcal</span>
                      </div>
                    )}
                    {selectedCustomer.wallet_balance !== undefined && (
                      <div className="flex items-center gap-1.5 text-sm font-medium text-neutral-600">
                        Wallet: <span className="text-neutral-900 font-bold">₹{Number(selectedCustomer.wallet_balance).toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                  
                  {selectedCustomer.calorie_profile?.mealCalories && (
                    <div className="flex flex-wrap gap-2 pt-4 border-t border-[#6A0FAD]/10">
                       {Object.entries(selectedCustomer.calorie_profile.mealCalories).map(([slot, cals]: any) => (
                         <div key={slot} className="bg-white border border-neutral-200 px-3 py-1.5 rounded-lg flex items-center gap-2">
                           <span className="text-[10px] font-black uppercase tracking-widest text-[#6A0FAD]">{mealCategories.find(c => c.slug === slot)?.name || slot}</span>
                           <span className="text-sm font-bold text-neutral-900">{Math.round(cals)} kcal</span>
                         </div>
                       ))}
                    </div>
                  )}

                  {/* Customer Saved Delivery Addresses */}
                  {(Array.isArray(selectedCustomer.saved_locations) && selectedCustomer.saved_locations.length > 0) || selectedCustomer.address ? (
                    <div className="pt-4 mt-4 border-t border-[#6A0FAD]/10">
                      <label className="block text-[10px] font-black uppercase tracking-widest text-[#6A0FAD] mb-2">
                        Delivery Address
                      </label>
                      {Array.isArray(selectedCustomer.saved_locations) && selectedCustomer.saved_locations.length > 1 ? (
                        <select
                          value={selectedAddressId}
                          onChange={(e) => setSelectedAddressId(e.target.value)}
                          className="w-full bg-white border border-neutral-200 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-neutral-900 focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none"
                        >
                          {selectedCustomer.saved_locations.map((loc: any) => (
                            <option key={loc.id} value={loc.id}>
                              [{loc.label || "Home"}] {loc.full_address || loc.address_line}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="bg-white border border-neutral-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-neutral-800 flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#6A0FAD] text-[10px] font-black uppercase">
                            {selectedCustomer.saved_locations?.[0]?.label || "Home"}
                          </span>
                          <span className="truncate">
                            {selectedCustomer.saved_locations?.[0]?.full_address ||
                              selectedCustomer.saved_locations?.[0]?.address_line ||
                              selectedCustomer.address}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>
            )}

            {selectedCustomer && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="order-type" className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Order Type</label>
                  <select
                    id="order-type"
                    value={orderType}
                    onChange={(event) => {
                      const nextType = event.target.value as OrderType;
                      setOrderType(nextType);
                      if (nextType === "PLAN") {
                        setPaymentIntent("PLAN_SUBSCRIPTION");
                        if (customerHasCalorieTarget(selectedCustomer)) {
                          changeScalingStrategy("PROFILE_SCALED");
                        }
                      } else if (paymentIntent === "PLAN_SUBSCRIPTION") {
                        setPaymentIntent("");
                      }
                    }}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none"
                  >
                    <option value="PLAN">Plan (Prepaid Subscription)</option>
                    <option value="CUSTOM">Custom</option>
                    <option value="AFFILIATE">Affiliate</option>
                    <option value="TRIAL">Trial</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="scaling-strategy" className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Scaling Strategy</label>
                  <select
                    id="scaling-strategy"
                    value={scalingStrategy}
                    disabled={isRecalculating}
                    onChange={(event) => changeScalingStrategy(event.target.value as ScalingStrategy)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none disabled:opacity-60"
                  >
                    <option value="PROFILE_SCALED" disabled={!customerHasCalorieTarget(selectedCustomer)}>Profile Scaled</option>
                    <option value="STANDARD">Standard (recipe base)</option>
                  </select>
                  <p className="mt-2 text-xs text-neutral-500">
                    {isRecalculating ? "Recalculating cart macros and prices…" : "Changing this updates each bowl from its profile target or base recipe."}
                  </p>
                  {recalculationError && <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{recalculationError}</p>}
                </div>
              </div>
            )}

            {/* Add Bowl Section */}
            {selectedCustomer && (
              <div className="pt-6 border-t border-neutral-100 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                <div className="md:col-span-4">
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Meal Slot Target</label>
                  <select 
                    value={selectedMealSlot}
                    onChange={(e) => setSelectedMealSlot(e.target.value)}
                    className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none appearance-none"
                  >
                    {availableMealCategories.length > 0 ? availableMealCategories.map(cat => (
                      <option key={cat.ulid} value={cat.slug || cat.name}>{cat.name} Target</option>
                    )) : (
                      <option value="" disabled>No slots available for today</option>
                    )}
                  </select>
                </div>
                <div className="md:col-span-5 relative">
                  <label className="block text-xs font-bold text-neutral-500 uppercase tracking-wider mb-2">Bowl Recipe</label>
                  <div className="relative">
                    <Search className="absolute inset-y-0 left-0 pl-4 h-full w-8 text-neutral-400 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search bowls (e.g. BOWL-001)..."
                      value={selectedBowl ? ((selectedBowl.bowl_code || selectedBowl.code) ? `${selectedBowl.name} [${selectedBowl.bowl_code || selectedBowl.code}]` : selectedBowl.name) : bowlSearch}
                      onChange={(e) => {
                        setBowlSearch(e.target.value);
                        setSelectedBowl(null);
                        setIsBowlOpen(true);
                      }}
                      onFocus={() => setIsBowlOpen(true)}
                      className="w-full bg-neutral-50 border border-neutral-200 rounded-xl pl-10 pr-4 py-3 text-neutral-900 font-medium focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD] outline-none"
                    />
                    {isBowlOpen && (
                      <div className="absolute z-20 mt-1 w-full bg-white border border-neutral-200 rounded-xl shadow-lg max-h-60 overflow-y-auto">
                        {filteredBowls.length === 0 ? (
                          <div className="p-4 text-sm text-neutral-500 text-center">No bowls found</div>
                        ) : (
                          filteredBowls.map(b => {
                            const bCode = b.bowl_code || b.code;
                            return (
                              <div 
                                key={b.ulid}
                                className="px-4 py-3 hover:bg-neutral-50 cursor-pointer border-b border-neutral-100 last:border-0"
                                onClick={() => {
                                  setSelectedBowl(b);
                                  setBowlSearch(b.name);
                                  setIsBowlOpen(false);
                                }}
                              >
                                <div className="font-bold text-neutral-900">
                                  {b.name} {bCode && <span className="text-neutral-500 font-normal">[{bCode}]</span>}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </div>
                <div className="md:col-span-3">
                  <button 
                    onClick={handleAddBowl}
                    disabled={!selectedBowl || isPreviewLoading || isRecalculating}
                    className="w-full h-[50px] flex items-center justify-center gap-2 bg-[#6A0FAD] text-white font-bold rounded-xl hover:bg-[#5b0c96] transition-colors shadow-sm disabled:opacity-50"
                  >
                    {isPreviewLoading ? <BowlLoader className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
                    Add to Order
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Render Added Bowls */}
          <div className="space-y-6">
            {orderItems.map((item, itemIndex) => {
              const liveTotals = getItemLiveTotals(item);
              return (
                <div key={item.id} className="bg-white rounded-3xl border border-neutral-200 overflow-hidden shadow-sm">
                  <div className="px-6 py-4 bg-neutral-50 border-b border-neutral-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="px-2 py-0.5 rounded text-[10px] font-black tracking-widest uppercase bg-[#6A0FAD] text-white">
                          {item.mealSlot}
                        </span>
                        <h2 className="font-black text-neutral-900 text-lg">{item.bowlName}</h2>
                      </div>
                      <p className="text-xs text-neutral-500 font-medium">Auto-scaled by AI based on customer targets. Tweak ingredients below.</p>
                    </div>
                    
                    <div className="flex items-center gap-4">
                      <div className="flex items-center bg-white border border-neutral-200 rounded-lg overflow-hidden">
                        <button onClick={() => updateItemQuantity(itemIndex, item.quantity - 1)} className="px-3 py-2 text-neutral-600 hover:bg-neutral-100 font-bold transition-colors">-</button>
                        <div className="px-4 py-2 font-black text-neutral-900 border-x border-neutral-200 bg-neutral-50">{item.quantity}</div>
                        <button onClick={() => updateItemQuantity(itemIndex, item.quantity + 1)} className="px-3 py-2 text-neutral-600 hover:bg-neutral-100 font-bold transition-colors">+</button>
                      </div>
                      <button onClick={() => removeItem(itemIndex)} className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="overflow-x-auto border-t border-neutral-100">
                    <table className="w-full text-left text-sm border-collapse min-w-[600px]">
                      <tbody className="divide-y divide-neutral-100">
                        {item.workingIngredients.map((ing: any, i: number) => {
                          const previewIng = item.previewData?.ingredients?.[i];
                          const origWeight = Number(previewIng?.original_weight ?? ing.original_weight ?? ing.new_weight ?? ing.weight_g ?? 0);
                          const scaledWeight = Number(previewIng?.new_weight ?? ing.new_weight ?? ing.weight_g ?? 0);
                          const currentWeight = Number(ing.new_weight ?? ing.weight_g ?? 0);
                          const currentCals = Number(ing.calories ?? 0);

                          return (
                            <tr key={i} className="hover:bg-neutral-50/50 transition-colors">
                              <td className="px-6 py-4 font-bold text-neutral-900 w-1/4">{ing.name}</td>
                              <td className="px-6 py-4 w-1/6">
                                <span className="px-2 py-1 rounded text-[9px] font-black tracking-wider uppercase bg-neutral-100 text-neutral-500">{ing.macro_tag}</span>
                              </td>
                              <td className="px-6 py-4 text-right text-neutral-400 font-bold w-1/6">{origWeight.toFixed(1)}g</td>
                              <td className="px-6 py-4 text-right text-[#6A0FAD] font-bold bg-[#F9F5FD] w-1/6">{scaledWeight.toFixed(1)}g</td>
                              <td className="px-6 py-4 text-right w-1/3">
                                <div className="flex items-center justify-end gap-2">
                                  <div className="flex items-center bg-white border border-neutral-200 rounded-lg focus-within:ring-2 focus-within:ring-[#6A0FAD]/20 focus-within:border-[#6A0FAD] transition-all">
                                    <input 
                                      type="number" 
                                      value={currentWeight.toFixed(1)}
                                      onChange={(e) => handleWeightChange(itemIndex, i, e.target.value)}
                                      className="w-20 text-center bg-transparent px-2 py-1.5 font-bold text-neutral-900 outline-none"
                                    />
                                    <span className="pr-3 text-xs text-neutral-400 font-bold select-none">g</span>
                                  </div>
                                  <div className="flex items-center bg-white border border-neutral-200 rounded-lg focus-within:ring-2 focus-within:ring-[#6A0FAD]/20 focus-within:border-[#6A0FAD] transition-all">
                                    <input 
                                      type="number" 
                                      value={currentCals.toFixed(1)}
                                      onChange={(e) => handleCalorieChange(itemIndex, i, e.target.value)}
                                      className="w-20 text-center bg-transparent px-2 py-1.5 font-bold text-neutral-900 outline-none"
                                    />
                                    <span className="pr-3 text-xs text-neutral-400 font-bold select-none">kcal</span>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Per Item Footer — Price Breakdown + Override */}
                  <div className="bg-neutral-50 border-t border-neutral-100 p-5 space-y-4">
                    {/* Macros row */}
                    <div className="flex flex-wrap gap-6">
                      <div>
                        <div className="text-[9px] text-neutral-400 font-bold uppercase tracking-wider mb-0.5">Calories</div>
                        <div className="text-base font-black text-neutral-900 leading-none">{Math.round(liveTotals.cals)} <span className="text-xs text-neutral-400 font-medium">kcal</span></div>
                      </div>
                      <div>
                        <div className="text-[9px] text-neutral-400 font-bold uppercase tracking-wider mb-0.5">Protein</div>
                        <div className="text-base font-black text-blue-600 leading-none">{Math.round(liveTotals.pro)}g</div>
                      </div>
                      <div>
                        <div className="text-[9px] text-neutral-400 font-bold uppercase tracking-wider mb-0.5">Carbs</div>
                        <div className="text-base font-black text-orange-500 leading-none">{Math.round(liveTotals.carb)}g</div>
                      </div>
                    </div>

                    {/* Cost breakdown */}
                    <div className="bg-white border border-neutral-100 rounded-xl p-4">
                      <div className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-3">Price Breakdown</div>
                      <div className="space-y-1.5 text-sm">
                        <div className="flex justify-between text-neutral-600">
                          <span>Raw Material Cost</span>
                          <span className="font-medium">₹{(liveTotals.rawCost || 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-neutral-600">
                          <span>Packaging Cost</span>
                          <span className="font-medium">₹{(liveTotals.packagingCost || 0).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between text-neutral-600">
                          <span>Fixed / Overhead</span>
                          <span className="font-medium">₹{(liveTotals.fixedCost || 0).toFixed(2)}</span>
                        </div>
                        <div className="border-t border-neutral-100 pt-1.5 flex justify-between font-bold text-neutral-800">
                          <span>Computed Price</span>
                          <span>₹{(liveTotals.computedPrice || 0).toFixed(2)}</span>
                        </div>
                      </div>

                      {/* Price Override */}
                      <div className="mt-3 pt-3 border-t border-neutral-100">
                        <label className="flex items-center gap-2 cursor-pointer mb-2">
                          <input
                            type="checkbox"
                            checked={priceOverrides[item.id]?.enabled || false}
                            onChange={e => setPriceOverrides(prev => ({
                              ...prev,
                              [item.id]: { enabled: e.target.checked, price: prev[item.id]?.price || "" }
                            }))}
                            className="w-4 h-4 rounded accent-[#6A0FAD]"
                          />
                          <span className="text-xs font-bold text-neutral-600">Override Price (Admin)</span>
                        </label>
                        {priceOverrides[item.id]?.enabled && (
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-neutral-500">₹</span>
                            <input
                              type="number" step="0.5" min="0"
                              placeholder={liveTotals.computedPrice?.toFixed(2)}
                              value={priceOverrides[item.id]?.price || ""}
                              onChange={e => setPriceOverrides(prev => ({
                                ...prev,
                                [item.id]: { ...prev[item.id], price: e.target.value }
                              }))}
                              className="flex-1 border border-neutral-200 rounded-lg px-3 py-1.5 text-sm font-bold text-neutral-900 outline-none focus:ring-2 focus:ring-[#6A0FAD]/20 focus:border-[#6A0FAD]"
                            />
                          </div>
                        )}
                        {/* Below-cost warning */}
                        {liveTotals.isBelowCost && (
                          <div className="mt-2 flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                            <svg className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
                            <p className="text-xs font-medium text-amber-700">
                              Price ₹{liveTotals.finalPrice.toFixed(2)} is below the minimum cost (raw + packaging = ₹{(liveTotals.rawCost + liveTotals.packagingCost).toFixed(2)}). Selling at a loss.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Final price display */}
                      <div className="mt-3 pt-3 border-t border-neutral-200 flex justify-between items-center">
                        <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider">Final Unit Price</span>
                        <div className="text-right flex items-center justify-end gap-2">
                          {liveTotals.isOverridden ? (
                            <>
                              <span className="text-sm font-bold text-neutral-400 line-through">
                                ₹{liveTotals.computedPrice.toFixed(2)}
                              </span>
                              <span className="text-sm font-bold text-red-500">
                                -₹{(liveTotals.computedPrice - liveTotals.finalPrice).toFixed(2)}
                              </span>
                              <span className="px-3 py-1 rounded-full bg-green-100 text-green-700 text-base font-black">
                                ₹{liveTotals.finalPrice.toFixed(2)}
                              </span>
                            </>
                          ) : (
                            <div className={`text-xl font-black leading-none text-neutral-900`}>
                              ₹{liveTotals.finalPrice.toFixed(2)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>

        {/* Global Floating Footer */}
        {orderItems.length > 0 && (
          <div className="shrink-0 w-full flex flex-col gap-4 mt-4">
            {/* Delivery Cost Breakdown Panel */}
            {selectedCustomer && (
              <div className="bg-white border border-neutral-200 p-4 md:px-8 rounded-2xl shadow-sm flex flex-col md:flex-row justify-between items-center gap-4">
                <div>
                  <h3 className="font-bold text-neutral-800 flex items-center gap-2">
                    <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                    Delivery Configuration
                  </h3>
                  <div className="text-sm text-neutral-500 mt-1">
                    {deliveryLoading ? (
                      <span className="flex items-center gap-2"><BowlLoader className="w-4 h-4" /> Calculating...</span>
                    ) : !deliveryInfo?.configured ? (
                      <span className="text-amber-600">Kitchen location not configured in Settings.</span>
                    ) : deliveryInfo.no_location ? (
                      <span className="text-amber-600">Customer location not available.</span>
                    ) : (
                      <span>
                        Distance: <b>{deliveryInfo.distance_km} km</b> 
                        (Free: {deliveryInfo.free_km} km, Billable: {deliveryInfo.billable_km} km @ ₹{deliveryInfo.charge_per_km}/km)
                      </span>
                    )}
                  </div>
                </div>
                
                <div className="flex items-center gap-4">
                  {deliveryInfo && !deliveryInfo.no_location && deliveryInfo.configured && (
                    <div className="flex items-center gap-3 bg-neutral-50 border border-neutral-200 px-4 py-2 rounded-xl">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeDelivery}
                          onChange={(e) => setIncludeDelivery(e.target.checked)}
                          className="w-4 h-4 rounded accent-orange-500"
                        />
                        <span className="text-sm font-bold text-neutral-700 select-none">Include Charge</span>
                      </label>
                      <div className="w-px h-6 bg-neutral-300"></div>
                      <div className="text-lg font-black text-neutral-900">
                        ₹{deliveryInfo.delivery_charge.toFixed(2)}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Grand Total Footer */}
            <div className="w-full bg-[#1c1c1c] p-4 md:px-8 flex flex-col md:flex-row justify-between items-center gap-4 z-30 rounded-2xl shadow-xl">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8 w-full sm:w-auto">
                <div className="text-center sm:text-left">
                  <div className="text-neutral-400 font-bold text-sm">Grand Total ({orderItems.length} bowl{orderItems.length > 1 ? 's' : ''})</div>
                  {orderType === "PLAN" ? (
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-[#00E676]">₹0.00</span>
                        <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Plan Quota</span>
                      </div>
                      <div className="text-xs text-neutral-400 mt-0.5">
                        Retail Value: ₹{grandTotal.toFixed(2)} • Deducts {orderItems.reduce((sum, item) => sum + item.quantity, 0)} bowl(s) upon delivery
                      </div>
                    </div>
                  ) : (
                    <div className="text-3xl font-black text-[#00E676]">₹{grandTotal.toFixed(2)}</div>
                  )}
                </div>
                <div className="hidden sm:block w-px h-12 bg-neutral-700"></div>
                <div className="flex flex-col gap-2 w-full sm:w-auto text-white">
                  {orderType === "PLAN" ? (
                    <div className="bg-neutral-800/90 border border-emerald-500/40 rounded-xl px-4 py-2 text-sm text-emerald-300 font-medium flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Prepaid via Active Subscription ({selectedCustomer?.remaining_bowl_count ?? 0} bowls left)</span>
                    </div>
                  ) : (
                    <>
                      <select value={paymentIntent} onChange={e => setPaymentIntent(e.target.value)} className="bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3 py-1.5 text-sm outline-none focus:border-[#6A0FAD]">
                        <option value="" disabled>Select Payment Method...</option>
                        <option value="UPFRONT_PAYMENT">Pay Now (Cash/UPI)</option>
                        <option value="WALLET_DEDUCTION">Deduct from Wallet</option>
                        <option value="PAY_ON_DELIVERY">Pay on Delivery (COD)</option>
                      </select>
                      {paymentIntent === 'UPFRONT_PAYMENT' && (
                        <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="bg-neutral-800 border border-neutral-700 text-white rounded-lg px-3 py-1.5 text-sm outline-none focus:border-[#6A0FAD]">
                          <option value="UPI">UPI / Scan</option>
                          <option value="CASH">Cash</option>
                        </select>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 w-full md:w-auto">
                {checkoutError && (
                  <div className="w-full md:max-w-md rounded-xl bg-red-500/15 border border-red-500/40 px-3.5 py-2 text-xs font-semibold text-red-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <span>{checkoutError}</span>
                  </div>
                )}
                <ProbaeButton 
                  onClick={initiateCheckout}
                  disabled={isSubmitting || isRecalculating || !!recalculationError || (orderType !== "PLAN" && (!paymentIntent || (paymentIntent === 'UPFRONT_PAYMENT' && !paymentMethod)))}
                  className="w-full md:w-auto md:!px-10 disabled:opacity-50"
                >
                  {isSubmitting ? <BowlLoader className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                  {orderType === "PLAN" ? "Approve Plan Order" : "Approve & Create Order"}
                </ProbaeButton>
              </div>
            </div>
          </div>
        )}

        {/* Warning Modal */}
        {showWarningModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-3xl w-full max-w-md p-8 shadow-2xl flex flex-col">
              <h2 className="text-2xl font-black text-neutral-900 mb-2">Calorie Deviation Detected</h2>
              <p className="text-neutral-500 font-medium mb-8">
                The total calories in this custom order deviate significantly from the customer's prescribed meal targets. Are you sure you want to approve this order?
              </p>
              <div className="flex gap-4">
                <button onClick={() => setShowWarningModal(false)} className="flex-1 py-3 bg-neutral-100 text-neutral-600 font-bold rounded-[20px] hover:bg-neutral-200 transition-colors">Cancel</button>
                <ProbaeButton onClick={() => { setShowWarningModal(false); handleCheckout(); }} className="flex-1">
                  {isSubmitting ? <BowlLoader className="w-5 h-5" /> : null}
                  Approve Anyway
                </ProbaeButton>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
