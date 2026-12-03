"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCustomerSession } from "@/lib/useCustomerSession";

export default function LoggedInRedirect() {
  const router = useRouter();
  const { isLoggedIn, isLoading } = useCustomerSession();

  useEffect(() => {
    if (!isLoading && isLoggedIn) {
      router.replace("/app");
    }
  }, [isLoading, isLoggedIn, router]);

  return null;
}
