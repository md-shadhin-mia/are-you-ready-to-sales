import type { User } from "@repo/api-client";
import type { AdminDashboardTab } from "../components/AdminLayout";

const NON_STAFF_ROLES = new Set(["STUDENT", "CUSTOMER", "SELLER"]);

export const COMMON_FEATURE_ROLE_NAMES = new Set([
  "FINANCE_MANAGER",
  "INVENTORY_PROCUREMENT_MANAGER",
  "TRAINING_MANAGER",
  "CMS_CONTENT_MANAGER",
  "HR_PAYROLL_MANAGER",
  "SELLER_WHOLESALE_MANAGER",
]);

export const ROLE_FRIENDLY_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  INSTITUTE_ADMIN: "Institute Admin",
  BRANCH_MANAGER: "Branch Manager",
  PRODUCT_MANAGER: "Product Manager",
  ORDER_MANAGER: "Order Manager",
  SUPPORT_AGENT: "Support Agent",
  FINANCE_MANAGER: "Finance & Payout Manager",
  INVENTORY_PROCUREMENT_MANAGER: "Inventory & Procurement Manager",
  TRAINING_MANAGER: "Training & Campus Manager",
  CMS_CONTENT_MANAGER: "CMS & Content Manager",
  HR_PAYROLL_MANAGER: "HR & Payroll Manager",
  SELLER_WHOLESALE_MANAGER: "Seller & Wholesale Manager",
  STUDENT: "Student (Reseller)",
};

export function formatRoleLabel(roleName: string): string {
  if (!roleName) return "Staff";
  if (ROLE_FRIENDLY_LABELS[roleName]) return ROLE_FRIENDLY_LABELS[roleName];
  return roleName
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ");
}

export function getUserInitials(fullName?: string | null): string {
  if (!fullName || !fullName.trim()) return "AD";
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isSuperAdminUser(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (user.role === "SUPER_ADMIN") return true;
  if (user.assignedRoles?.some((r) => r.name === "SUPER_ADMIN")) return true;
  if (user.effectivePermissions?.includes("*")) return true;
  return false;
}

export function isAuthorizedStaffUser(user?: Partial<User> | null): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;

  if (Array.isArray(user.effectivePermissions)) {
    return user.effectivePermissions.length > 0;
  }

  // Fallback for legacy profile responses without effectivePermissions
  return Boolean(user.role && !NON_STAFF_ROLES.has(user.role));
}

export function hasAnyPermission(
  user: Partial<User> | null | undefined,
  requiredSlugs: string[],
): boolean {
  if (requiredSlugs.length === 0) return true;
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;

  const perms = user.effectivePermissions;
  if (!Array.isArray(perms)) {
    return Boolean(user.role && !NON_STAFF_ROLES.has(user.role));
  }

  if (perms.includes("*")) return true;

  return requiredSlugs.some((slug) => {
    if (perms.includes(slug)) return true;
    const parts = slug.split(":");
    if (parts.length === 2 && perms.includes(`${parts[0]}:*`)) {
      return true;
    }
    return false;
  });
}

export const TAB_REQUIRED_ANY_PERMISSIONS: Record<AdminDashboardTab, string[]> = {
  overview: ["students:view"],

  // 1. Students
  students: ["students:view"],
  students_registered: ["students:view"],
  students_records: ["students:view"],
  students_pending: ["students:view", "students:verify", "students:kyc_audit"],
  students_kyc: ["students:view", "students:verify", "students:kyc_audit"],
  students_cancelled: ["students:suspend", "students:view"],
  students_restrictions: ["students:suspend", "students:view"],
  students_profit_payment: ["finance:payout", "finance:view_ledger"],

  // 2 & 3. Branches & Batches
  branches: ["branches:manage", "students:view"],
  batches: ["branches:manage", "students:view"],

  // 4. Orders
  orders_overview: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_all: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_new: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_complete: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_partial: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_unmatch: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_invoiced: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_hold: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_cancelled: ["orders:read", "orders:dispatch", "orders:returns"],

  // 5. In Courier
  in_courier: ["orders:read", "orders:dispatch", "orders:returns"],
  orders_courier: ["orders:read", "orders:dispatch", "orders:returns"],

  // 6. Exchange Orders
  exchange_overview: ["exchanges:manage", "orders:returns"],
  exchange_all: ["exchanges:manage", "orders:returns"],
  orders_exchange: ["exchanges:manage", "orders:returns"],
  exchange_new: ["exchanges:manage", "orders:returns"],
  exchange_complete: ["exchanges:manage", "orders:returns"],
  exchange_invoiced: ["exchanges:manage", "orders:returns"],
  exchange_hold: ["exchanges:manage", "orders:returns"],
  exchange_cancelled: ["exchanges:manage", "orders:returns"],
  exchange_courier: ["exchanges:manage", "orders:returns"],

  // 7. Seller Panel
  sellers: ["sellers:manage", "sellers:approve_adjustment"],
  sellers_overview: ["sellers:manage", "sellers:approve_adjustment"],
  sellers_list: ["sellers:manage", "sellers:approve_adjustment"],
  sellers_adjustment: ["sellers:manage", "sellers:approve_adjustment"],
  sellers_support_tickets: ["sellers:manage", "sellers:approve_adjustment"],
  sellers_active: ["sellers:manage", "sellers:approve_adjustment"],

  // 8. Payments
  payments_requests: ["finance:payout", "finance:view_ledger"],
  payouts: ["finance:payout", "finance:view_ledger"],
  payments_paid: ["finance:view_ledger", "finance:payout"],
  payments_methods: ["finance:gateways"],

  // 9. Purchases
  purchases_add: ["purchases:manage"],
  purchases_manage: ["purchases:manage"],
  purchases_po_add: ["purchases:manage"],
  purchases_po_manage: ["purchases:manage"],
  purchases_returns: ["purchases:manage"],
  purchases_return_types: ["purchases:manage"],

  // 10. Products
  products_catalog: ["catalog:view", "catalog:create", "catalog:update"],
  catalog: ["catalog:view", "catalog:create", "catalog:update"],
  products_categories: ["catalog:view", "catalog:create", "catalog:update"],
  categories: ["catalog:view", "catalog:create", "catalog:update"],
  products_subcategories: ["catalog:view", "catalog:create", "catalog:update"],
  products_sizes: ["catalog:view", "catalog:create", "catalog:update"],
  products_colors: ["catalog:view", "catalog:create", "catalog:update"],
  products_brands: ["catalog:view", "catalog:create", "catalog:update"],

  // 11. Inventory
  inventory_stock: ["inventory:view", "inventory:manage", "catalog:stock"],
  inventory_ledger: ["inventory:view", "inventory:manage", "catalog:stock"],
  inventory_adjustments: ["inventory:manage", "catalog:stock"],

  // 12. Reports
  reports_courier_status: ["reports:view"],
  reports_supplier_products: ["reports:view"],
  reports_supplier_profit: ["reports:view"],

  // 13. Wholesale
  wholesale_create: ["wholesale:manage"],
  wholesale_manage: ["wholesale:manage"],
  wholesale_product_report: ["wholesale:manage"],

  // 14. Suppliers
  suppliers: ["suppliers:manage"],

  // 15, 16, 18, 19. CMS & Storefront Content
  settings_general: ["cms:manage"],
  settings_pages: ["cms:manage"],
  about_us: ["cms:manage"],
  banner: ["cms:manage"],
  faq: ["cms:manage"],

  // 17. Employees & Payroll
  employees_list: ["employees:manage", "payroll:finalize"],
  employees_add: ["employees:manage"],
  employees_commissions: ["employees:manage", "payroll:finalize"],
  employees_penalties: ["employees:manage", "payroll:finalize"],
  employees_salary: ["payroll:finalize", "employees:manage"],

  // Platform & Governance
  reviews: ["reviews:moderate"],
  challenges: ["challenges:manage"],
  roles: ["roles:manage"],
};

export function canAccessTab(
  user: Partial<User> | null | undefined,
  tab: AdminDashboardTab,
): boolean {
  const req = TAB_REQUIRED_ANY_PERMISSIONS[tab] || [];
  return hasAnyPermission(user, req);
}

const DEFAULT_LANDING_PRIORITY: AdminDashboardTab[] = [
  "overview",
  "orders_overview",
  "payments_requests",
  "products_catalog",
  "inventory_stock",
  "purchases_manage",
  "sellers_overview",
  "wholesale_manage",
  "branches",
  "employees_list",
  "settings_general",
  "reviews",
  "challenges",
  "roles",
];

export function getFirstPermittedTab(
  user?: Partial<User> | null,
): AdminDashboardTab {
  for (const tab of DEFAULT_LANDING_PRIORITY) {
    if (canAccessTab(user, tab)) {
      return tab;
    }
  }
  return "overview";
}
