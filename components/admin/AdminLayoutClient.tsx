"use client";

import { BowlLoader } from "@/components/admin/BowlLoader";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar } from "@/components/admin/Sidebar";
import React, { useEffect } from "react";
import { useAuth } from "@/lib/AuthContext";
import { getAdminLandingPath, getPlanPermissionForPath } from "@/lib/sidebarConfig";
import { PERMISSIONS } from "@/lib/permissions";

export function AdminLayoutClient({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, permissionsLoaded, hasPermission } = useAuth();

  const isLoginPage = pathname === "/admin/login" || pathname === "/admin/login/";
  const planPermission = getPlanPermissionForPath(pathname);
  const isStaff = user?.role?.toUpperCase() === "STAFF";
  const inventoryRouteDenied = isStaff && pathname.startsWith("/admin/raw-materials/") && !hasPermission(PERMISSIONS.inventory.read);

  useEffect(() => {
    if (isLoading) return;

    const redirectWithFallback = (targetPath: string) => {
      router.replace(targetPath);
      const timer = setTimeout(() => {
        if (typeof window !== "undefined" && window.location.pathname !== targetPath) {
          window.location.replace(targetPath);
        }
      }, 800);
      return () => clearTimeout(timer);
    };

    if (isLoginPage) {
      if (user) {
        if (user.role?.toLowerCase() === "delivery") {
          return redirectWithFallback("/delivery");
        } else {
          return redirectWithFallback("/admin");
        }
      }
    } else if (!user) {
      return redirectWithFallback("/admin/login");
    } else if (user.role?.toLowerCase() === "delivery") {
      return redirectWithFallback("/delivery");
    } else if (user.role?.toUpperCase() === "STAFF" && pathname === "/admin/dashboard" && permissionsLoaded) {
      return redirectWithFallback(getAdminLandingPath("STAFF", hasPermission));
    } else if (isStaff && planPermission && permissionsLoaded && !hasPermission(planPermission)) {
      return redirectWithFallback(getAdminLandingPath("STAFF", hasPermission));
    } else if (inventoryRouteDenied && permissionsLoaded) {
      return redirectWithFallback(getAdminLandingPath("STAFF", hasPermission));
    }
  }, [isLoginPage, isLoading, user, router, pathname, permissionsLoaded, hasPermission, isStaff, planPermission, inventoryRouteDenied]);

  if (isLoading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#141414] text-white">
        <BowlLoader className="h-8 w-8 text-[#6A0FAD]" />
      </div>
    );
  }

  // While waiting for router.push to take effect, show the loader instead of returning null
  // Returning null during an active Next.js App Router transition can cause the page to freeze
  if ((isLoginPage && user) || (!isLoginPage && !user) || (!isLoginPage && user?.role?.toLowerCase() === "delivery") || (!isLoginPage && isStaff && pathname === "/admin/dashboard") || (!isLoginPage && isStaff && planPermission && (!permissionsLoaded || !hasPermission(planPermission))) || (!isLoginPage && isStaff && pathname.startsWith("/admin/raw-materials/") && (!permissionsLoaded || !hasPermission(PERMISSIONS.inventory.read)))) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-[#141414] text-white">
        <BowlLoader className="h-8 w-8 text-[#6A0FAD]" />
      </div>
    );
  }

  if (isLoginPage) return <>{children}</>;

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#141414] text-white">
      <Sidebar />
      <main className="flex-1 overflow-hidden relative">
        {children}
      </main>
      
      {/* Liquid Glass Version Bubble */}
      <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[9999] pointer-events-none">
        <div className="pointer-events-auto backdrop-blur-xl bg-white/30 border border-white/50 shadow-[0_8px_32px_rgba(31,38,135,0.15)] rounded-full px-3 py-1.5 flex items-center justify-center hover:bg-white/40 transition-all duration-300 cursor-default">
          <span className="text-[10px] sm:text-xs font-black text-neutral-800/70 tracking-widest uppercase">
            v1.261206
          </span>
        </div>
      </div>
    </div>
  );
}
