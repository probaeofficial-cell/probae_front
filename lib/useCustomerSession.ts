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

export function useCustomerSession(): CustomerSessionState {
  const [token, setToken] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [profile, setProfile] = useState<any | null>(null);
  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const loadSession = useCallback(async () => {
    if (typeof window === "undefined") return;
    const storedToken = localStorage.getItem("customer_token");
    const storedPhone = localStorage.getItem("customer_phone");
    setToken(storedToken);
    setPhone(storedPhone);

    if (!storedToken) {
      setProfile(null);
      setOnboardingCompleted(false);
      setIsLoading(false);
      return;
    }

    try {
      const res = await customerEndpoints.getCustomerOnboardingProfile(storedToken);
      if (res && res.success) {
        setProfile(res.profile || null);
        setOnboardingCompleted(Boolean(res.onboarding_completed));
      }
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403) {
        localStorage.removeItem("customer_token");
        localStorage.removeItem("customer_phone");
        setToken(null);
        setPhone(null);
        setProfile(null);
        setOnboardingCompleted(false);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
    const onAuthChange = () => {
      loadSession();
    };
    window.addEventListener("customer-auth-changed", onAuthChange);
    return () => window.removeEventListener("customer-auth-changed", onAuthChange);
  }, [loadSession]);

  const logout = useCallback(() => {
    if (typeof window === "undefined") return;
    localStorage.removeItem("customer_token");
    localStorage.removeItem("customer_phone");
    setToken(null);
    setPhone(null);
    setProfile(null);
    setOnboardingCompleted(false);
    window.dispatchEvent(new CustomEvent("customer-auth-changed"));
  }, []);

  return {
    isLoggedIn: !!token,
    isLoading,
    token,
    phone,
    profile,
    onboardingCompleted,
    logout,
    refresh: loadSession,
  };
}
