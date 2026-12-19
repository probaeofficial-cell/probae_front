import {
  Wallet,
  Banknote,
  Home,
  Calendar,
  Wheat,
  Layers,
  Coffee, // using Coffee or Salad for bowl as fallback if bowl doesn't exist
  Package,
  Box,
  Users, Network,
  
  CircleUser,
  Settings,
  Truck,
  MessageSquare,
  ShieldCheck,
  Award,
  Tag,
  FileSpreadsheet,
} from "lucide-react";
import { PERMISSIONS, type PermissionCode } from "@/lib/permissions";

export type SubMenuItem = {
  label: string;
  dotColor: string;
  badge?: number;
  path?: string;
  roles?: string[];
  permission?: PermissionCode;
};

export type MenuItem = {
  label: string;
  icon: React.ElementType;
  badge?: number;
  subItems?: Record<string, SubMenuItem>;
  active?: boolean;
  path?: string;
  roles?: string[];
  permission?: PermissionCode;
};

export function canAccessMenuItem(
  item: MenuItem | SubMenuItem,
  role: string | null,
  hasPermission: (permission: string) => boolean,
) {
  return (
    (!item.roles || (!!role && item.roles.includes(role))) &&
    (!item.permission || hasPermission(item.permission))
  );
}

export function getAdminLandingPath(
  role: string | null,
  hasPermission: (permission: string) => boolean,
): string {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role !== "STAFF") return "/admin/profile";
  if (hasPermission(PERMISSIONS.orders.read)) return "/admin/orders";
  if (hasPermission(PERMISSIONS.inventory.read)) return "/admin/raw-materials/stock";
  if (hasPermission(PERMISSIONS.customers.read)) return "/admin/customers";
  if (hasPermission(PERMISSIONS.expenses.read)) return "/admin/expenses/logs";
  if (hasPermission(PERMISSIONS.plans.read)) return "/admin/plans/builder";
  if (hasPermission(PERMISSIONS.plans.calculate)) return "/admin/plans/calculator";
  return "/admin/profile";
}

export function getPlanPermissionForPath(pathname: string): PermissionCode | null {
  if (pathname === "/admin/plans/calculator") return PERMISSIONS.plans.calculate;
  if (pathname === "/admin/plans/bulk-upload" || pathname === "/admin/plans/builder/new") return PERMISSIONS.plans.create;
  if (/^\/admin\/plans\/builder\/[^/]+$/.test(pathname)) return PERMISSIONS.plans.update;
  if (pathname.startsWith("/admin/plans/menu-blueprint")) return PERMISSIONS.plans.read;
  if (pathname.startsWith("/admin/plans/preview/")) return PERMISSIONS.plans.read;
  if (pathname === "/admin/plans" || pathname === "/admin/plans/builder") return PERMISSIONS.plans.read;
  return null;
}

export const MAIN_MENU: Record<string, MenuItem> = {
  dashboard: { label: "Dashboard", icon: Home, path: "/admin/dashboard", roles: ["ADMIN"] },
  deliveryDashboard: { label: "Dashboard", icon: Home, path: "/delivery", roles: ["DELIVERY"] },
  deliveryOrders: { label: "My Orders", icon: Package, path: "/delivery/orders", roles: ["DELIVERY"] },
  rawMaterials: {
    label: "Raw materials",
    icon: Wheat,
    permission: PERMISSIONS.inventory.read,
    subItems: {
      vendors: { label: "Vendors", dotColor: "bg-purple-500", path: "/admin/raw-materials/vendors" },
      categories: { label: "Categories", dotColor: "bg-blue-500", path: "/admin/raw-materials/categories", roles: ["ADMIN"] },
      costMgt: { label: "Cost MGT", dotColor: "bg-yellow-500", path: "/admin/raw-materials/cost-management", roles: ["ADMIN"] },
      calorieMgt: { label: "Calorie MGT", dotColor: "bg-red-500", path: "/admin/raw-materials/calorie-management", roles: ["ADMIN"] },
      stockMgt: { label: "Stock MGT", dotColor: "bg-green-500", badge: 3, path: "/admin/raw-materials/stock", permission: PERMISSIONS.inventory.read },
      purchaseHistory: { label: "Purchase History", dotColor: "bg-teal-500", path: "/admin/raw-materials/purchase-history", permission: PERMISSIONS.inventory.read },
      costReport: { label: "Cost Report", dotColor: "bg-emerald-500", path: "/admin/raw-materials/cost-report", permission: PERMISSIONS.inventory.read },
      bulkUpload: { label: "Bulk Upload", dotColor: "bg-indigo-500", path: "/admin/raw-materials/bulk-upload", roles: ["ADMIN"] },
    },
  },
  ingredients: { label: "Components", icon: Layers, path: "/admin/ingredients", roles: ["ADMIN"] },
  bowls: {
    label: "Bowls",
    icon: Coffee,
    roles: ["ADMIN"],
    subItems: {
      mealCategories: { label: "Meal Slots", dotColor: "bg-green-500", path: "/admin/bowls/meal-categories" },
      categories: { label: "Categories", dotColor: "bg-blue-500", path: "/admin/bowls/categories" },
      list: { label: "Bowl List", dotColor: "bg-purple-500", path: "/admin/bowls" },
    },
  },
  packaging: {
    label: "Packaging",
    icon: Box,
    roles: ["ADMIN"],
    subItems: {
      components: { label: "Items", dotColor: "bg-orange-500", path: "/admin/packaging/components" },
      bundles: { label: "Packaging Sets", dotColor: "bg-teal-500", path: "/admin/packaging/bundles" },
    },
  },
  plans: {
    label: "Plans",
    icon: Calendar,
    permission: PERMISSIONS.plans.read,
    subItems: {
      rotations: { label: "Menu Rotations", dotColor: "bg-blue-500", path: "/admin/plans/menu-blueprint", permission: PERMISSIONS.plans.read },
      tiers: { label: "Plan Tiers", dotColor: "bg-purple-500", path: "/admin/plans/builder", permission: PERMISSIONS.plans.read },
      bulkUpload: { label: "Bulk Upload", dotColor: "bg-indigo-500", path: "/admin/plans/bulk-upload", permission: PERMISSIONS.plans.create },
      calculator: { label: "Price Calculator", dotColor: "bg-emerald-500", path: "/admin/plans/calculator", permission: PERMISSIONS.plans.calculate },
    },
  },
  orders: {
    label: "Orders & KDS",
    icon: Package,
    permission: PERMISSIONS.orders.read,
    subItems: {
      dailyBowls: { label: "Daily Bowls", dotColor: "bg-amber-500", path: "/admin/orders/daily-bowls", roles: ["ADMIN"] },
      daily: { label: "Daily Orders", dotColor: "bg-blue-500", path: "/admin/orders", permission: PERMISSIONS.orders.read },
      procurement: { label: "Daily Purchase", dotColor: "bg-red-500", path: "/admin/kds/procurement", roles: ["ADMIN"] },
      prep: { label: "Kitchen Prep", dotColor: "bg-orange-500", path: "/admin/kds/prep", permission: PERMISSIONS.orders.read },
      assembly: { label: "Bowl Assembly", dotColor: "bg-green-500", path: "/admin/kds/assembly", permission: PERMISSIONS.orders.update },
      packaging: { label: "Packaging Prep", dotColor: "bg-teal-500", path: "/admin/kds/packaging", permission: PERMISSIONS.orders.read },
      dispatch: { label: "Dispatch Prep", dotColor: "bg-purple-500", path: "/admin/kds/dispatch", permission: PERMISSIONS.orders.dispatch },
      delivered: { label: "Dispatch Orders", dotColor: "bg-pink-500", path: "/admin/dispatch", permission: PERMISSIONS.orders.dispatch },
    },
  },
  delivery: {
    label: "Delivery",
    icon: Truck,
    roles: ["ADMIN"],
    subItems: {
      dashboard: { label: "Dashboard", dotColor: "bg-blue-500", path: "/admin/delivery/dashboard" },
      today: { label: "Delivery Today", dotColor: "bg-orange-500", path: "/admin/delivery/today" },
      zones: { label: "Delivery Zones", dotColor: "bg-purple-500", path: "/admin/delivery/zones" },
      agents: { label: "Delivery Agents", dotColor: "bg-pink-500", path: "/admin/delivery/agents" },
    },
  },
  transactions: {
    label: "Transactions",
    icon: Banknote,
    roles: ["ADMIN"],
    subItems: {
      dashboard: { label: "Dashboard", dotColor: "bg-blue-500", path: "/admin/transactions/dashboard" },
      logs: { label: "Transaction Logs", dotColor: "bg-purple-500", path: "/admin/transactions/logs" },
    },
  },
  expenses: {
    label: "Expenses",
    icon: Wallet,
    permission: PERMISSIONS.expenses.read,
    subItems: {
      dashboard: { label: "Dashboard", dotColor: "bg-purple-500", path: "/admin/expenses/dashboard", roles: ["ADMIN"] },
      settlements: { label: "User Settlements", dotColor: "bg-emerald-500", path: "/admin/expenses/settlements", roles: ["ADMIN"] },
      categories: { label: "Categories", dotColor: "bg-orange-500", path: "/admin/expenses/categories", roles: ["ADMIN"] },
      logs: { label: "Expense Logs", dotColor: "bg-red-500", path: "/admin/expenses/logs", permission: PERMISSIONS.expenses.read },
    },
  },

  messaging: { label: "Templates", icon: MessageSquare, path: "/admin/message-templates", roles: ["ADMIN"] },
  affiliates: { label: "Affiliates", icon: Network, path: "/admin/affiliates", roles: ["ADMIN"] },
  customers: {
    label: "Customers",
    icon: Users,
    permission: PERMISSIONS.customers.read,
    subItems: {
      directory: { label: "Directory", dotColor: "bg-blue-500", path: "/admin/customers", permission: PERMISSIONS.customers.read },
      subscriptions: { label: "Subscriptions", dotColor: "bg-purple-500", path: "/admin/subscriptions", roles: ["ADMIN"] },
      transactions: { label: "Wallet & Transactions", dotColor: "bg-green-500", path: "/admin/customers/transactions", roles: ["ADMIN"] },
      dues: { label: "Dues", dotColor: "bg-red-500", path: "/admin/customers/dues", roles: ["ADMIN"] },
      bulkOrders: { label: "Bulk Legacy Orders", dotColor: "bg-amber-500", path: "/admin/customers/bulk-orders", roles: ["ADMIN"] },
    },
  },
  badges: {
    label: "Badges",
    icon: Award,
    roles: ["ADMIN"],
    subItems: {
      list: { label: "Badge List", dotColor: "bg-blue-500", path: "/admin/badges" },
      assigned: { label: "Assigned Badges", dotColor: "bg-emerald-500", path: "/admin/badges/assigned" },
      assign: { label: "Assign Badge", dotColor: "bg-amber-500", path: "/admin/badges/assign" },
    },
  },
  enquiries: { label: "Enquiries", icon: MessageSquare, path: "/admin/enquiries", roles: ["ADMIN"] },
  coupons: { label: "Coupons", icon: Tag, path: "/admin/coupons", roles: ["ADMIN"] },
  businessReports: { label: "Business Data Export", icon: FileSpreadsheet, path: "/admin/business-reports", roles: ["ADMIN"] },
  accessRoles: { label: "Roles & Permissions", icon: ShieldCheck, path: "/admin/settings/roles", roles: ["ADMIN"] },
};

export const BOTTOM_MENU: Record<string, MenuItem> = {
  profile: { label: "Profile", icon: CircleUser, path: "/admin/profile", roles: ["ADMIN", "STAFF", "DELIVERY"] },
  users: { label: "Staff Management", icon: Users, path: "/admin/users", roles: ["ADMIN"] },
  settings: { label: "Settings", icon: Settings, path: "/admin/settings", roles: ["ADMIN"] },
};
