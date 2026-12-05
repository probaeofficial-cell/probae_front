/**
 * customerApiService.ts
 *
 * Dedicated, unauthenticated API Service for the customer-facing website and onboarding flow.
 *
 * Key design guarantees:
 * 1. Independent of admin session & tokens (no admin Bearer tokens injected).
 * 2. NEVER redirects to /admin/login or /delivery/login on 401 or any error.
 * 3. Does not run admin token refresh logic (/auth/refresh).
 * 4. Graceful error handling returning typed errors or safe defaults.
 */

const BASE_URL =
  typeof window !== "undefined" && window.location.hostname.endsWith(".devtunnels.ms")
    ? "/api/v1"
    : process.env.NEXT_PUBLIC_API_URL || "https://api.probae.in/api/v1";

export interface CustomerFetchOptions extends Omit<RequestInit, "body"> {
  body?: any;
}

export class CustomerApiError extends Error {
  public status: number;
  public detail?: any;
  constructor(message: string, status: number, detail?: any) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

let customerRefreshPromise: Promise<string | null> | null = null;

async function refreshCustomerAccessToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (customerRefreshPromise) return customerRefreshPromise;

  customerRefreshPromise = (async () => {
    try {
      const storedRefresh = localStorage.getItem("customer_refresh_token");
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(storedRefresh ? { refresh_token: storedRefresh } : {}),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.access_token) {
        localStorage.setItem("customer_token", data.access_token);
        if (data.refresh_token) {
          localStorage.setItem("customer_refresh_token", data.refresh_token);
        }
        window.dispatchEvent(new CustomEvent("customer-auth-changed"));
        return data.access_token as string;
      }
      return null;
    } catch {
      return null;
    } finally {
      customerRefreshPromise = null;
    }
  })();

  return customerRefreshPromise;
}

async function customerFetch<T>(
  endpoint: string,
  options: CustomerFetchOptions = {},
  hasRetried = false
): Promise<T> {
  const url = `${BASE_URL}${endpoint}`;
  const headers = new Headers(options.headers || {});

  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let body = options.body;
  if (body && !(body instanceof FormData) && typeof body === "object") {
    body = JSON.stringify(body);
  }

  const config: RequestInit = {
    cache: "no-store",
    ...options,
    headers,
    body,
  };

  try {
    const response = await fetch(url, config);

    if (response.status === 401 && headers.has("Authorization")) {
      if (!hasRetried) {
        const newToken = await refreshCustomerAccessToken();
        if (newToken) {
          const retryHeaders = new Headers(options.headers || {});
          retryHeaders.set("Authorization", `Bearer ${newToken}`);
          return customerFetch<T>(endpoint, { ...options, headers: retryHeaders }, true);
        }
      }
      if (typeof window !== "undefined") {
        localStorage.removeItem("customer_token");
        localStorage.removeItem("customer_refresh_token");
        localStorage.removeItem("customer_phone");
        window.dispatchEvent(new CustomEvent("customer-auth-changed"));
      }
    }

    if (!response.ok) {
      let errorMessage = `HTTP Error: ${response.status} ${response.statusText}`;
      let detail = null;
      try {
        const errorData = await response.json();
        detail = errorData.detail;
        if (errorData.detail) {
          if (typeof errorData.detail === "string") {
            errorMessage = errorData.detail;
          } else if (Array.isArray(errorData.detail) && errorData.detail.length > 0) {
            errorMessage = errorData.detail.map((err: any) => err.msg || JSON.stringify(err)).join(", ");
          }
        }
      } catch {
        // Response was not JSON
      }

      // DO NOT REDIRECT ON 401! Just throw the error so the UI can handle or fallback gracefully.
      throw new CustomerApiError(errorMessage, response.status, detail);
    }

    if (response.status === 204) {
      return null as any;
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
}

export const customerApi = {
  get: <T>(endpoint: string, options?: Omit<CustomerFetchOptions, "method" | "body">) =>
    customerFetch<T>(endpoint, { ...options, method: "GET" }),

  post: <T>(endpoint: string, data?: any, options?: Omit<CustomerFetchOptions, "method" | "body">) =>
    customerFetch<T>(endpoint, { ...options, method: "POST", body: data }),

  put: <T>(endpoint: string, data?: any, options?: Omit<CustomerFetchOptions, "method" | "body">) =>
    customerFetch<T>(endpoint, { ...options, method: "PUT", body: data }),

  patch: <T>(endpoint: string, data?: any, options?: Omit<CustomerFetchOptions, "method" | "body">) =>
    customerFetch<T>(endpoint, { ...options, method: "PATCH", body: data }),

  del: <T>(endpoint: string, options?: Omit<CustomerFetchOptions, "method" | "body">) =>
    customerFetch<T>(endpoint, { ...options, method: "DELETE" }),
};

const MENU_CACHE_TTL_MS = 5 * 60 * 1000;
const menuMemoryCache = new Map<string, { data: any; ts: number }>();
const menuInFlight = new Map<string, Promise<any>>();

function getMenuCacheKey(page: number, limit: number, mealType: string): string {
  return `probae_menu_v2:${page}:${limit}:${mealType || "all"}`;
}

function readMenuCache(key: string): { data: any; ts: number } | null {
  const mem = menuMemoryCache.get(key);
  if (mem) return mem;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ts === "number" && parsed.data) {
      menuMemoryCache.set(key, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage parse errors
  }
  return null;
}

function writeMenuCache(key: string, data: any): void {
  const entry = { data, ts: Date.now() };
  menuMemoryCache.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore quota errors
  }
}

export interface CalculateCaloriesPayload {
  sex: string;
  age: number;
  height: number;
  weight: number;
  activity_level: string;
  goal: string;
}

export interface CalorieProfileResult {
  total: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  probaeTarget?: number;
  mealCalories?: Record<string, number>;
  lockedMeals?: Record<string, boolean>;
  mealSlots?: string[];
}

export const customerEndpoints = {
  /**
   * Public Calorie Calculation
   * Calibrates user's BMR, TDEE and macronutrient baseline without requiring login.
   */
  calculateCalories: async (data: CalculateCaloriesPayload): Promise<CalorieProfileResult> => {
    try {
      return await customerApi.post<CalorieProfileResult>("/public/calculate-calories", data);
    } catch {
      // Fallback to /customers/calculate-calories
      return await customerApi.post<CalorieProfileResult>("/customers/calculate-calories", data);
    }
  },

  /**
   * Synchronously read cached menu (for instant zero-flicker hydration)
   */
  getCachedMenu: (page = 1, limit = 50, mealType = ""): any | null => {
    const key = getMenuCacheKey(page, limit, mealType);
    return readMenuCache(key)?.data ?? null;
  },

  /**
   * Public Menu Items (5-minute memory + sessionStorage cache & in-flight deduplication)
   */
  getMenu: async (page = 1, limit = 50, mealType = "", forceRefresh = false): Promise<any> => {
    const key = getMenuCacheKey(page, limit, mealType);
    const cached = !forceRefresh ? readMenuCache(key) : null;
    if (cached && Date.now() - cached.ts < MENU_CACHE_TTL_MS) {
      return cached.data;
    }

    const existingPromise = menuInFlight.get(key);
    if (existingPromise) {
      return existingPromise;
    }

    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (mealType) params.set("meal_type", mealType);

    const request = customerApi
      .get<any>(`/public/menu?${params.toString()}`)
      .then((res) => {
        writeMenuCache(key, res);
        return res;
      })
      .finally(() => {
        menuInFlight.delete(key);
      });

    menuInFlight.set(key, request);
    return await request;
  },

  /**
   * Public Meal Categories
   */
  getMealCategories: async (): Promise<any> => {
    return await customerApi.get<any>("/public/meal-categories");
  },

  /**
   * Public Bowl Categories (from DB bowl_categories table)
   */
  getBowlCategories: async (): Promise<any> => {
    return await customerApi.get<any>("/public/bowl-categories");
  },

  /**
   * Public Plans
   */
  getPlans: async (page = 1, limit = 9, category = ""): Promise<any> => {
    const params = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (category) params.set("category", category);
    return await customerApi.get<any>(`/public/plans?${params.toString()}`);
  },

  /**
   * Filtered Plans for Onboarding
   */
  getFilteredPlans: async (filters: {
    duration?: string;
    frequency?: string;
    days?: number;
    mealSlots?: string[];
    category?: string;
  }): Promise<any> => {
    const params = new URLSearchParams({ limit: "50" });
    if (filters.duration) params.set("duration", filters.duration);
    if (filters.frequency) params.set("frequency", filters.frequency);
    if (filters.days) params.set("days", String(filters.days));
    if (filters.mealSlots && filters.mealSlots.length > 0) {
      params.set("meal_slots", filters.mealSlots.join(","));
    }
    if (filters.category) params.set("category", filters.category);
    return await customerApi.get<any>(`/public/plans?${params.toString()}`);
  },

  /**
   * Public Plan Price & Bowl Rotation Preview
   */
  previewPlanPrice: async (payload: {
    plan_tier_ulid?: string;
    duration?: string;
    days?: number;
    frequency?: string;
    meal_slots?: string[];
    calorie_profile?: any;
    goal?: string;
    discount_percentage?: number;
  }): Promise<any> => {
    return await customerApi.post<any>("/public/preview-plan-price", payload);
  },

  /**
   * Public Enquiry Submission
   */
  submitEnquiry: async (data: {
    name: string;
    phone: string;
    email?: string;
    message?: string;
    plan_interest?: string;
    device_fingerprint?: string;
    meta_data?: any;
  }): Promise<any> => {
    return await customerApi.post<any>("/public/enquiry", data);
  },

  /**
   * Fetch previous enquiry suggestions by device fingerprint or phone
   */
  getEnquirySuggestions: async (fingerprint?: string, phone?: string): Promise<any> => {
    const params = new URLSearchParams();
    if (fingerprint) params.set("fingerprint", fingerprint);
    if (phone) params.set("phone", phone);
    return await customerApi.get<any>(`/public/enquiry-suggestions?${params.toString()}`);
  },

  /**
   * Save guest onboarding or enquiry draft to Redis
   */
  saveDraftToRedis: async (key: string, data: any, ttlSeconds = 86400): Promise<any> => {
    return await customerApi.post<any>("/public/draft", { key, data, ttl_seconds: ttlSeconds });
  },

  /**
   * Get and verify guest draft from Redis only
   */
  getDraftFromRedis: async (key: string): Promise<any> => {
    return await customerApi.get<any>(`/public/draft?key=${encodeURIComponent(key)}`);
  },

  /**
   * Remove guest draft from Redis
   */
  deleteDraftFromRedis: async (key: string): Promise<any> => {
    return await customerApi.del<any>(`/public/draft?key=${encodeURIComponent(key)}`);
  },

  /**
   * Send Customer OTP (Saved in Redis with 5-minute TTL)
   */
  sendCustomerOtp: async (phone: string): Promise<any> => {
    return await customerApi.post<any>("/auth/customer/send-otp", { phone });
  },

  /**
   * Verify Customer OTP (Verified against Redis)
   */
  verifyCustomerOtp: async (phone: string, otp: string, name?: string): Promise<any> => {
    return await customerApi.post<any>("/auth/customer/verify-otp", { phone, otp, name });
  },

  /**
   * Send Customer Email OTP (Saved in Redis with 5-minute TTL)
   */
  sendCustomerEmailOtp: async (email: string): Promise<any> => {
    return await customerApi.post<any>("/auth/customer/send-email-otp", { email });
  },

  /**
   * Verify Customer Email OTP (Verified against Redis)
   */
  verifyCustomerEmailOtp: async (email: string, otp: string, name?: string): Promise<any> => {
    return await customerApi.post<any>("/auth/customer/verify-email-otp", { email, otp, name });
  },

  /**
   * Customer Sign In with Username / Email / Phone + Password
   */
  loginCustomerWithPassword: async (identifier: string, password: string): Promise<any> => {
    return await customerApi.post<any>("/auth/customer/login-password", { identifier, password });
  },

  /**
   * Save Authenticated Customer Onboarding Profile to PostgreSQL & clear temporary Redis drafts
   */
  saveCustomerOnboardingProfile: async (
    payload: {
      name: string;
      email?: string;
      sex: string;
      age: number;
      height: number;
      weight: number;
      activity_level: string;
      goal: string;
      meal_frequency: number;
      meal_slots: string[];
      calorie_split?: Record<string, number>;
      probae_target?: number;
      fingerprint?: string;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.put<any>("/customers/me/onboarding-profile", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Lightweight profile update (name & email) for casual users without altering onboarding status
   */
  updateCustomerBasicProfile: async (
    payload: { name: string; email?: string },
    token: string
  ): Promise<any> => {
    return await customerApi.patch<any>("/customers/me/basic-profile", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Fetch Authenticated Customer Onboarding Profile
   */
  getCustomerOnboardingProfile: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/onboarding-profile", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Save Guest Onboarding Profile to Redis (when user skipped login)
   */
  saveGuestOnboardingProfile: async (payload: {
    name: string;
    sex: string;
    age: number;
    height: number;
    weight: number;
    activity_level: string;
    goal: string;
    meal_frequency: number;
    meal_slots: string[];
    calorie_split?: Record<string, number>;
    probae_target?: number;
    fingerprint?: string;
  }): Promise<any> => {
    return await customerApi.post<any>("/public/onboarding-profile", payload);
  },

  /**
   * Fetch Guest Onboarding Profile from Redis
   */
  getGuestOnboardingProfile: async (fingerprint: string): Promise<any> => {
    return await customerApi.get<any>(`/public/onboarding-profile?fingerprint=${encodeURIComponent(fingerprint)}`);
  },

  /**
   * Fetch authenticated customer's Plans Overview (current plan, calorie aggregates, requests)
   */
  getCustomerPlansOverview: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/plans-overview", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Paginated, server-filtered customized plans catalog
   */
  getCustomerPlansCatalog: async (
    token: string,
    params: { page?: number; limit?: number; category?: string; meal_slots?: string[] } = {}
  ): Promise<any> => {
    const qs = new URLSearchParams({
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 6),
      category: params.category || "ALL",
      meal_slots: (params.meal_slots || []).join(","),
    });
    return await customerApi.get<any>(`/customers/me/plans-catalog?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Paginated per-order calorie breakdown
   */
  getCustomerOrdersCalories: async (
    token: string,
    page = 1,
    limit = 6
  ): Promise<any> => {
    return await customerApi.get<any>(
      `/customers/me/orders-calories?page=${page}&limit=${limit}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
  },

  /**
   * Fetch authenticated customer's isolated Dashboard analytics (Day/Week/Month/Year + Date)
   */
  getCustomerDashboard: async (
    token: string,
    params: { period?: "day" | "week" | "month" | "year"; target_date?: string; page?: number; limit?: number } = {}
  ): Promise<any> => {
    const qs = new URLSearchParams({
      period: params.period || "day",
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 10),
    });
    if (params.target_date) {
      qs.set("target_date", params.target_date);
    }
    return await customerApi.get<any>(`/customers/me/dashboard?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Customer Plan Checkout Draft (Redis-persisted)
   */
  getCustomerPlanDraft: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/plan-draft", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  saveCustomerPlanDraft: async (
    payload: {
      plan_ulid: string;
      plan_start_date?: string;
      include_delivery?: boolean;
      saved_location_id?: string;
      coupon_code?: string;
      custom_schedule?: any[];
    },
    token: string
  ): Promise<any> => {
    return await customerApi.put<any>("/customers/me/plan-draft", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  deleteCustomerPlanDraft: async (token: string): Promise<any> => {
    return await customerApi.del<any>("/customers/me/plan-draft", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  previewCustomerPlanCheckout: async (
    payload: {
      plan_ulid: string;
      include_delivery?: boolean;
      saved_location_id?: string;
      coupon_code?: string;
      custom_schedule?: any[];
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/plan-checkout-preview", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  confirmCustomerPlanCheckout: async (
    payload: {
      plan_ulid: string;
      plan_start_date?: string;
      include_delivery?: boolean;
      saved_location_id?: string;
      coupon_code?: string;
      custom_schedule?: any[];
      payment_method: string;
      payment_confirmed: boolean;
      payment_reference?: string;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/plan-checkout", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Submit a secure plan request (CLOSURE | EXTEND | UPGRADE | MESSAGE | ACTIVATE)
   */
  submitCustomerPlanRequest: async (
    payload: {
      request_type: "CLOSURE" | "EXTEND" | "UPGRADE" | "MESSAGE" | "ACTIVATE";
      target_plan_ulid?: string;
      message?: string;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/plan-request", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Create an authenticated Direct Order from Cart (Login -> Pay -> Confirm)
   */
  createDirectOrder: async (
    payload: {
      items?: {
        bowl_ulid: string;
        quantity: number;
        meal_slot?: string;
        scaling_strategy?: "STANDARD" | "PROFILE_SCALED";
        target_calories?: number;
      }[];
      bowl_ulid?: string;
      quantity?: number;
      meal_slot?: string;
      target_date?: string;
      delivery_address?: string;
      latitude?: number;
      longitude?: number;
      location_id?: string;
      save_location?: boolean;
      location_label?: string;
      coupon_code?: string;
      payment_method?: string;
      payment_reference?: string;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/direct-order", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Fetch System Settings (order window, delivery rates, kitchen status)
   */
  getSystemSettings: async (): Promise<Record<string, string>> => {
    return await customerApi.get<Record<string, string>>("/settings/");
  },

  /**
   * Fetch Authenticated Customer Saved Locations
   */
  getCustomerLocations: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/locations", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Save or Update a Customer Delivery Location
   */
  saveCustomerLocation: async (
    payload: {
      id?: string;
      label: string;
      address_line: string;
      city?: string;
      zone?: string;
      pincode?: string;
      latitude?: number | null;
      longitude?: number | null;
      is_default?: boolean;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/locations", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Delete a Customer Delivery Location
   */
  deleteCustomerLocation: async (locationId: string, token: string): Promise<any> => {
    return await customerApi.del<any>(`/customers/me/locations/${encodeURIComponent(locationId)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Fetch available unused ORDER coupons for the customer
   */
  getAvailableCustomerCoupons: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/coupons/available", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Validate a coupon code for normal orders
   */
  validateCustomerCoupon: async (
    code: string,
    orderAmount: number,
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>(
      "/customers/me/coupons/validate",
      { code, order_amount: orderAmount, coupon_type: "ORDER" },
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  },

  /**
   * Scale a bowl using the backend scaling engine (profile-scaled or custom target calories)
   */
  scaleCustomerBowl: async (
    payload: {
      bowl_ulid: string;
      meal_slot: string;
      scaling_strategy: "STANDARD" | "PROFILE_SCALED";
      target_calories?: number;
    },
    token: string
  ): Promise<any> => {
    return await customerApi.post<any>("/customers/me/scale-bowl", payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Fetch Authenticated Customer Orders (Paginated)
   */
  getCustomerOrders: async (token: string, page = 1, limit = 10): Promise<any> => {
    return await customerApi.get<any>(`/customers/me/orders?page=${page}&limit=${limit}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Download Official Probae PDF Invoice for an authenticated customer's order
   */
  downloadCustomerOrderInvoice: async (ulid: string, token: string): Promise<Blob> => {
    const url = `${BASE_URL}/customers/me/orders/${encodeURIComponent(ulid)}/invoice.pdf`;
    let res = await fetch(url, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      const newToken = await refreshCustomerAccessToken();
      if (newToken) {
        res = await fetch(url, {
          cache: "no-store",
          headers: { Authorization: `Bearer ${newToken}` },
        });
      }
    }
    if (!res.ok) {
      throw new CustomerApiError(`Failed to download invoice (${res.status})`, res.status);
    }
    return await res.blob();
  },

  /**
   * Fetch Authenticated Customer Persisted Cart
   */
  getCustomerCart: async (token: string): Promise<any> => {
    return await customerApi.get<any>("/customers/me/cart", {
      headers: { Authorization: `Bearer ${token}` },
    });
  },

  /**
   * Persist Authenticated Customer Cart to Backend
   */
  saveCustomerCart: async (items: any[], token: string): Promise<any> => {
    return await customerApi.put<any>(
      "/customers/me/cart",
      { items },
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  },
};
