"use client";

import { useState, useEffect, useCallback } from "react";
import { customerEndpoints } from "./customerApiService";

export interface CustomerSessionState {
  isLoggedIn: boolean;
  isLoading: boolean;
  token: string | null;
  phone: string | null;
  profile: any | null;
  onboardingCompleted: boolean;
  logout: () => void;
  refresh: () => Promise<void>;
}

interface SessionSnapshot {
  token: string | null;
  phone: string | null;
  profile: any | null;
  onboardingCompleted: boolean;
  isLoading: boolean;
  initialized: boolean;
}

let snapshot: SessionSnapshot = {
  token: null,
  phone: null,
  profile: null,
  onboardingCompleted: false,
  isLoading: true,
  initialized: false,
};

let inflightPromise: Promise<void> | null = null;
const listeners = new Set<() => void>();
let authListenerAttached = false;

function emit() {
  listeners.forEach((fn) => fn());
}

async function fetchSession(force = false): Promise<void> {
  if (typeof window === "undefined") return;

  const storedToken = localStorage.getItem("customer_token");
  const storedPhone = localStorage.getItem("customer_phone");

  if (!storedToken) {
    snapshot = {
      token: null,
      phone: null,
      profile: null,
      onboardingCompleted: false,
      isLoading: false,
      initialized: true,
    };
    emit();
    return;
  }

  // If token changed or not yet initialized, reflect stored token immediately
  if (!snapshot.initialized || snapshot.token !== storedToken) {
    snapshot = {
      ...snapshot,
      token: storedToken,
      phone: storedPhone,
      // Only show loading spinner on the very first load when we don't have a session yet
      isLoading: !snapshot.initialized,
    };
    emit();
  }

  if (!force && snapshot.initialized && snapshot.token === storedToken && snapshot.profile !== null) {
    return;
  }

  if (inflightPromise && !force) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      const res = await customerEndpoints.getCustomerOnboardingProfile(storedToken);
      if (res && res.success) {
        snapshot = {
          token: storedToken,
          phone: storedPhone,
          profile: res.profile || null,
          onboardingCompleted: Boolean(res.onboarding_completed),
          isLoading: false,
          initialized: true,
        };
      } else {
        snapshot = {
          ...snapshot,
          isLoading: false,
          initialized: true,
        };
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        localStorage.removeItem("customer_token");
        localStorage.removeItem("customer_phone");
        snapshot = {
          token: null,
          phone: null,
          profile: null,
          onboardingCompleted: false,
          isLoading: false,
          initialized: true,
        };
      } else {
        snapshot = {
          ...snapshot,
          isLoading: false,
          initialized: true,
        };
      }
    } finally {
      inflightPromise = null;
      emit();
    }
  })();

  return inflightPromise;
}

export function useCustomerSession(): CustomerSessionState {
  const [, setTick] = useState(0);

  useEffect(() => {
    const onStoreChange = () => setTick((t) => t + 1);
    listeners.add(onStoreChange);

    if (!authListenerAttached && typeof window !== "undefined") {
      authListenerAttached = true;
      window.addEventListener("customer-auth-changed", () => {
        fetchSession(true);
      });
    }

    fetchSession(false);

    return () => {
      listeners.delete(onStoreChange);
    };
  }, []);

  const logout = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.removeItem("customer_token");
    localStorage.removeItem("customer_refresh_token");
    localStorage.removeItem("customer_phone");
    localStorage.removeItem("probae_direct_cart_v1");
    snapshot = {
      token: null,
      phone: null,
      profile: null,
      onboardingCompleted: false,
      isLoading: false,
      initialized: true,
    };
    emit();
    window.dispatchEvent(new CustomEvent("probae-cart-changed"));
    window.dispatchEvent(new CustomEvent("customer-auth-changed"));
  }, []);

  const refresh = useCallback(async () => {
    await fetchSession(true);
  }, []);

  return {
    isLoggedIn: !!snapshot.token,
    isLoading: snapshot.isLoading,
    token: snapshot.token,
    phone: snapshot.phone,
    profile: snapshot.profile,
    onboardingCompleted: snapshot.onboardingCompleted,
    logout,
    refresh,
  };
}
