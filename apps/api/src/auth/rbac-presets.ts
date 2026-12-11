import { UserRole } from "@repo/db";

export interface PermissionPreset {
  slug: string;
  name: string;
  module: string;
  description: string;
}

export interface RolePreset {
  name: string;
  description: string;
  isSystemRole: boolean;
  recommendedPrimaryRole: UserRole;
  permissionSlugs: string[];
}

export const DEFAULT_PERMISSIONS: PermissionPreset[] = [
  { slug: "*", name: "Super Admin All Access", module: "system", description: "Universal root access" },
  { slug: "catalog:view", name: "View Catalog", module: "catalog", description: "View master catalog items" },
  { slug: "catalog:create", name: "Create Products", module: "catalog", description: "Create products in master catalog" },
  { slug: "catalog:update", name: "Update Products", module: "catalog", description: "Modify master catalog products" },
  { slug: "catalog:stock", name: "Manage Inventory", module: "catalog", description: "Update product warehouse stock" },
  { slug: "orders:read", name: "Read Orders", module: "orders", description: "View platform-wide orders" },
  { slug: "orders:dispatch", name: "Dispatch Orders", module: "orders", description: "Ship and fulfill customer orders" },
  { slug: "orders:returns", name: "Manage Returns", module: "orders", description: "Handle order returns and refunds" },
  { slug: "finance:view_ledger", name: "View Financial Ledger", module: "finance", description: "Inspect platform and student financial ledgers" },
  { slug: "finance:payout", name: "Approve Payouts", module: "finance", description: "Review and approve student withdrawal payouts" },
  { slug: "students:view", name: "View Students", module: "students", description: "Inspect student records and performance" },
  { slug: "students:suspend", name: "Suspend Stores", module: "students", description: "Suspend fraudulent or violating stores" },
  { slug: "students:verify", name: "Verify Students", module: "students", description: "Verify student identity and documentation" },
  { slug: "roles:manage", name: "Manage Roles & RBAC", module: "roles", description: "Create custom roles, staff accounts, and configure permissions" },
  { slug: "subscriptions:manage", name: "Manage Subscriptions", module: "subscriptions", description: "Configure subscription plans and pricing" },
  { slug: "students:kyc_audit", name: "Audit KYC Documents", module: "students", description: "View unredacted national ID numbers" },
  { slug: "branches:manage", name: "Manage Branches & Batches", module: "branches", description: "Create campuses, batches, and enroll students" },
  { slug: "exchanges:manage", name: "Manage Exchanges", module: "exchanges", description: "Review, approve, and inspect exchange orders" },
  { slug: "sellers:manage", name: "Manage Sellers", module: "sellers", description: "Onboard, adjust, and deactivate external sellers" },
  { slug: "sellers:approve_adjustment", name: "Approve Seller Adjustments", module: "sellers", description: "Second-approver sign-off for large balance adjustments" },
  { slug: "finance:gateways", name: "Manage Payment Methods", module: "finance", description: "Configure encrypted payment gateway credentials" },
  { slug: "inventory:view", name: "View Inventory", module: "inventory", description: "Inspect stock levels and the stock ledger" },
  { slug: "inventory:manage", name: "Manage Inventory", module: "inventory", description: "Reserve stock and post audit adjustments" },
  { slug: "purchases:manage", name: "Manage Purchases", module: "purchases", description: "Raise purchase orders, receive goods, and process returns" },
  { slug: "suppliers:manage", name: "Manage Suppliers", module: "suppliers", description: "Maintain the supplier directory" },
  { slug: "reports:view", name: "View Operational Reports", module: "reports", description: "Courier, supplier, and profit lifecycle reports" },
  { slug: "wholesale:manage", name: "Manage Wholesale", module: "wholesale", description: "Create and manage B2B wholesale orders and credit" },
  { slug: "cms:manage", name: "Manage Site & CMS", module: "cms", description: "Site settings, pages, banners, FAQ, and About Us" },
  { slug: "employees:manage", name: "Manage Employees", module: "employees", description: "Employee records, commissions, and penalties" },
  { slug: "payroll:finalize", name: "Finalize Payroll", module: "employees", description: "Seal monthly salary sheets" },
  { slug: "reviews:moderate", name: "Moderate Reviews", module: "reviews", description: "Inspect and publish or unpublish customer reviews" },
  { slug: "challenges:manage", name: "Manage Milestones & XP", module: "gamification", description: "Inspect student milestones, challenges, and XP overview" },
];

export const PRESET_STAFF_ROLES: RolePreset[] = [
  {
    name: "SUPER_ADMIN",
    description: "Full system administrative control with wildcard access",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.SUPER_ADMIN,
    permissionSlugs: ["*"],
  },
  {
    name: "INSTITUTE_ADMIN",
    description: "Institute manager with catalog, order, student, finance, CMS, and governance permissions",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.INSTITUTE_ADMIN,
    permissionSlugs: [
      "catalog:view",
      "catalog:create",
      "catalog:update",
      "catalog:stock",
      "orders:read",
      "orders:dispatch",
      "orders:returns",
      "finance:view_ledger",
      "finance:payout",
      "students:view",
      "students:suspend",
      "students:verify",
      "students:kyc_audit",
      "roles:manage",
      "subscriptions:manage",
      "branches:manage",
      "exchanges:manage",
      "sellers:manage",
      "sellers:approve_adjustment",
      "finance:gateways",
      "inventory:view",
      "inventory:manage",
      "purchases:manage",
      "suppliers:manage",
      "reports:view",
      "wholesale:manage",
      "cms:manage",
      "employees:manage",
      "reviews:moderate",
      "challenges:manage",
    ],
  },
  {
    name: "BRANCH_MANAGER",
    description: "Campus manager scoped to their assigned branch",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.BRANCH_MANAGER,
    permissionSlugs: ["students:view", "employees:manage"],
  },
  {
    name: "PRODUCT_MANAGER",
    description: "Catalog product, taxonomy, and inventory manager",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.PRODUCT_MANAGER,
    permissionSlugs: [
      "catalog:view",
      "catalog:create",
      "catalog:update",
      "catalog:stock",
      "inventory:view",
      "inventory:manage",
      "purchases:manage",
      "suppliers:manage",
    ],
  },
  {
    name: "ORDER_MANAGER",
    description: "Order fulfillment, invoicing, courier dispatch, and returns manager",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.ORDER_MANAGER,
    permissionSlugs: [
      "orders:read",
      "orders:dispatch",
      "orders:returns",
      "exchanges:manage",
      "inventory:view",
    ],
  },
  {
    name: "SUPPORT_AGENT",
    description: "Customer service, order tracking, exchange, and review moderation agent",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.SUPPORT_AGENT,
    permissionSlugs: [
      "orders:read",
      "students:view",
      "catalog:view",
      "exchanges:manage",
      "reviews:moderate",
    ],
  },
  {
    name: "FINANCE_MANAGER",
    description: "Finance & Payout Manager — payouts, financial ledgers, payment gateways, seller adjustments, and reports",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.INSTITUTE_ADMIN,
    permissionSlugs: [
      "finance:view_ledger",
      "finance:payout",
      "finance:gateways",
      "sellers:approve_adjustment",
      "reports:view",
      "students:view",
      "orders:read",
    ],
  },
  {
    name: "INVENTORY_PROCUREMENT_MANAGER",
    description: "Inventory & Procurement Manager — warehouse stock, audit adjustments, suppliers, purchase orders, and returns",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.PRODUCT_MANAGER,
    permissionSlugs: [
      "inventory:view",
      "inventory:manage",
      "purchases:manage",
      "suppliers:manage",
      "catalog:view",
      "catalog:stock",
      "reports:view",
    ],
  },
  {
    name: "TRAINING_MANAGER",
    description: "Training & Campus Manager — branches, batches, student KYC verification, and Milestones & XP challenges",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.TRAINING_MANAGER,
    permissionSlugs: [
      "branches:manage",
      "students:view",
      "students:verify",
      "students:kyc_audit",
      "challenges:manage",
    ],
  },
  {
    name: "CMS_CONTENT_MANAGER",
    description: "CMS & Content Manager — site settings, pages, About Us, platform banners, FAQs, and review moderation",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.SUPPORT_AGENT,
    permissionSlugs: [
      "cms:manage",
      "reviews:moderate",
      "catalog:view",
    ],
  },
  {
    name: "HR_PAYROLL_MANAGER",
    description: "HR & Payroll Manager — employees directory, commissions, disciplinary penalties, and salary sheet finalization",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.INSTITUTE_ADMIN,
    permissionSlugs: [
      "employees:manage",
      "payroll:finalize",
      "students:view",
    ],
  },
  {
    name: "SELLER_WHOLESALE_MANAGER",
    description: "Seller & Wholesale Manager — external sellers onboarding, support tickets, B2B wholesale orders, and credit accounts",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.ORDER_MANAGER,
    permissionSlugs: [
      "sellers:manage",
      "wholesale:manage",
      "catalog:view",
      "orders:read",
      "inventory:view",
      "reports:view",
      "students:view",
    ],
  },
  {
    name: "STUDENT",
    description: "Student reseller role",
    isSystemRole: true,
    recommendedPrimaryRole: UserRole.STUDENT,
    permissionSlugs: [],
  },
];

export const NON_STAFF_USER_ROLES = new Set<string>([
  UserRole.STUDENT,
  UserRole.CUSTOMER,
  UserRole.SELLER,
]);

/**
 * Derives a sensible primary `UserRole` enum from a list of assigned role names,
 * ranking higher-scope operational enums first while never auto-escalating to SUPER_ADMIN
 * unless SUPER_ADMIN is explicitly among the assigned role names.
 */
export function derivePrimaryUserRole(roleNames: string[]): UserRole {
  if (roleNames.includes("SUPER_ADMIN")) return UserRole.SUPER_ADMIN;
  if (roleNames.includes("INSTITUTE_ADMIN")) return UserRole.INSTITUTE_ADMIN;

  const directEnumPriority: UserRole[] = [
    UserRole.PRODUCT_MANAGER,
    UserRole.ORDER_MANAGER,
    UserRole.TRAINING_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.SUPPORT_AGENT,
  ];

  for (const candidate of directEnumPriority) {
    if (roleNames.includes(candidate)) {
      return candidate;
    }
  }

  // Check preset mapping for common feature roles (e.g. FINANCE_MANAGER, CMS_CONTENT_MANAGER)
  for (const name of roleNames) {
    const preset = PRESET_STAFF_ROLES.find((r) => r.name === name);
    if (preset && !NON_STAFF_USER_ROLES.has(preset.recommendedPrimaryRole)) {
      return preset.recommendedPrimaryRole;
    }
  }

  return UserRole.SUPPORT_AGENT;
}
