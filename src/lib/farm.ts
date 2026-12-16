export const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

export function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value || 0);
}

export type Product = {
  _id: string;
  code: string;
  name: string;
  active: boolean;
  stockQty: number;
  stockWeight: number;
  stockCases: number;
};

export type Party = {
  _id: string;
  code: string;
  type: "customer" | "supplier";
  name: string;
  mobile: string;
  email?: string;
  address: string;
  openingBalance: number;
  openingSide: "Dr" | "Cr";
  balance: number;
  active: boolean;
};

export type TransactionLine = {
  product: string;
  productName: string;
  qty: number;
  weight: number;
  rate: number;
  gst: number;
  cases: number;
  amount: number;
  gstAmount: number;
};

export type Transaction = {
  _id: string;
  kind: "purchase" | "sale" | "receipt" | "payment";
  gstMethod?: "exclusive" | "inclusive";
  invoiceNo: string;
  date: string;
  partyName: string;
  invoiceType?: "Cash" | "Credit";
  amount: number;
  cancelled: boolean;
  party?: string;
  freight?: number;
  otherCharges?: number;
  paymentMode?: string;
  reference?: string;
  lines?: TransactionLine[];
  warnings?: string[];
};

export type FarmSettings = {
  companyName: string;
  address: string;
  mobile: string;
  currency: string;
  weightUnit: string;
  gstMethod: "exclusive" | "inclusive";
};

export type Dashboard = {
  todayPurchase: number;
  todaySales: number;
  customerOutstanding: number;
  supplierOutstanding: number;
  productCount: number;
  stockWeight: number;
  recentTransactions: Transaction[];
};

export type Role =
  | "super_admin"
  | "admin"
  | "manager"
  | "supervisor"
  | "accountant"
  | "cashier"
  | "sales_executive"
  | "purchase_officer"
  | "inventory_clerk"
  | "operator"
  | "auditor"
  | "viewer";

export type Permission =
  | "overview:read"
  | "products:create"
  | "products:read"
  | "products:update"
  | "products:delete"
  | "customers:create"
  | "customers:read"
  | "customers:update"
  | "customers:delete"
  | "suppliers:create"
  | "suppliers:read"
  | "suppliers:update"
  | "suppliers:delete"
  | "sales:create"
  | "sales:read"
  | "sales:update"
  | "sales:delete"
  | "purchases:create"
  | "purchases:read"
  | "purchases:update"
  | "purchases:delete"
  | "payments:create"
  | "payments:read"
  | "payments:update"
  | "payments:delete"
  | "reports:create"
  | "reports:read"
  | "users:create"
  | "users:read"
  | "users:update"
  | "users:delete"
  | "settings:create"
  | "settings:read"
  | "settings:update";

export type CrudAction = "create" | "read" | "update" | "delete";

export type RoleDefinition = {
  role: Role;
  label: string;
  summary: string;
  permissions: Permission[];
  defaultPermissions?: Permission[];
  locked?: boolean;
  customized?: boolean;
};

const ALL_PERMISSIONS: Permission[] = [
  "overview:read",
  "products:create",
  "products:read",
  "products:update",
  "products:delete",
  "customers:create",
  "customers:read",
  "customers:update",
  "customers:delete",
  "suppliers:create",
  "suppliers:read",
  "suppliers:update",
  "suppliers:delete",
  "sales:create",
  "sales:read",
  "sales:update",
  "sales:delete",
  "purchases:create",
  "purchases:read",
  "purchases:update",
  "purchases:delete",
  "payments:create",
  "payments:read",
  "payments:update",
  "payments:delete",
  "reports:create",
  "reports:read",
  "users:create",
  "users:read",
  "users:update",
  "users:delete",
  "settings:create",
  "settings:read",
  "settings:update",
];

export const TOTAL_PERMISSIONS_COUNT = ALL_PERMISSIONS.length;

export type SidebarAccessModule = {
  id: Section;
  label: string;
  group: string;
  actions: Partial<Record<CrudAction, { permission: Permission; hint: string }>>;
};

export const SIDEBAR_ACCESS_MODULES: SidebarAccessModule[] = [
  {
    id: "overview",
    label: "Overview",
    group: "WORKSPACE",
    actions: {
      read: { permission: "overview:read", hint: "View farm dashboard, charts & low-stock alerts" },
    },
  },
  {
    id: "products",
    label: "Products",
    group: "MASTER",
    actions: {
      create: { permission: "products:create", hint: "Add new products" },
      read: { permission: "products:read", hint: "View products & live stock" },
      update: { permission: "products:update", hint: "Edit or activate products" },
      delete: { permission: "products:delete", hint: "Deactivate products" },
    },
  },
  {
    id: "customers",
    label: "Customer",
    group: "MASTER",
    actions: {
      create: { permission: "customers:create", hint: "Add new customers" },
      read: { permission: "customers:read", hint: "View customer directory & balances" },
      update: { permission: "customers:update", hint: "Edit or activate customers" },
      delete: { permission: "customers:delete", hint: "Deactivate customers" },
    },
  },
  {
    id: "suppliers",
    label: "Supplier",
    group: "MASTER",
    actions: {
      create: { permission: "suppliers:create", hint: "Add new suppliers" },
      read: { permission: "suppliers:read", hint: "View supplier directory & balances" },
      update: { permission: "suppliers:update", hint: "Edit or activate suppliers" },
      delete: { permission: "suppliers:delete", hint: "Deactivate suppliers" },
    },
  },
  {
    id: "sales",
    label: "Sales",
    group: "TRANSACTIONS",
    actions: {
      create: { permission: "sales:create", hint: "Create sales invoices" },
      read: { permission: "sales:read", hint: "View & print sales invoices" },
      update: { permission: "sales:update", hint: "Edit posted sales invoices" },
      delete: { permission: "sales:delete", hint: "Cancel sales invoices" },
    },
  },
  {
    id: "purchase",
    label: "Purchases",
    group: "TRANSACTIONS",
    actions: {
      create: { permission: "purchases:create", hint: "Create purchase invoices" },
      read: { permission: "purchases:read", hint: "View purchase invoices" },
      update: { permission: "purchases:update", hint: "Edit posted purchase invoices" },
      delete: { permission: "purchases:delete", hint: "Cancel purchase invoices" },
    },
  },
  {
    id: "payments",
    label: "Payments",
    group: "TRANSACTIONS",
    actions: {
      create: { permission: "payments:create", hint: "Record customer receipts & supplier payments" },
      read: { permission: "payments:read", hint: "View payment & receipt entries" },
      update: { permission: "payments:update", hint: "Edit payment & receipt entries" },
      delete: { permission: "payments:delete", hint: "Cancel payment & receipt entries" },
    },
  },
  {
    id: "reports",
    label: "Reports",
    group: "INSIGHTS",
    actions: {
      create: { permission: "reports:create", hint: "Export reports to Excel CSV" },
      read: { permission: "reports:read", hint: "Generate, view & print reports" },
    },
  },
  {
    id: "users",
    label: "Users & Roles",
    group: "SYSTEM",
    actions: {
      create: { permission: "users:create", hint: "Create new staff accounts" },
      read: { permission: "users:read", hint: "View users & RBAC role policies" },
      update: { permission: "users:update", hint: "Edit users, roles, passwords & policies" },
      delete: { permission: "users:delete", hint: "Deactivate staff accounts" },
    },
  },
  {
    id: "settings",
    label: "Settings & backup",
    group: "SYSTEM",
    actions: {
      create: { permission: "settings:create", hint: "Restore JSON backup snapshot" },
      read: { permission: "settings:read", hint: "View settings & download JSON backup" },
      update: { permission: "settings:update", hint: "Update company details" },
    },
  },
];

export function getModulePermissions(module: SidebarAccessModule): Permission[] {
  return (["create", "read", "update", "delete"] as CrudAction[])
    .map((action) => module.actions[action]?.permission)
    .filter((perm): perm is Permission => Boolean(perm));
}

export function isAdminRole(role: string | undefined | null): boolean {
  return role === "super_admin" || role === "admin";
}

export const ROLE_CATALOG: RoleDefinition[] = [
  {
    role: "super_admin",
    label: "Super Admin",
    summary: "Unrestricted system-wide control over all sidebar modules, users, roles, and backups.",
    permissions: ALL_PERMISSIONS,
    locked: true,
  },
  {
    role: "admin",
    label: "Administrator",
    summary: "Full farm workspace administration including users, roles, company settings, and backups.",
    permissions: ALL_PERMISSIONS,
    locked: true,
  },
  {
    role: "manager",
    label: "Farm Manager",
    summary: "Full CRUD across products, customers, suppliers, sales, purchases, payments, and reports.",
    permissions: [
      "overview:read",
      "products:create",
      "products:read",
      "products:update",
      "products:delete",
      "customers:create",
      "customers:read",
      "customers:update",
      "customers:delete",
      "suppliers:create",
      "suppliers:read",
      "suppliers:update",
      "suppliers:delete",
      "sales:create",
      "sales:read",
      "sales:update",
      "sales:delete",
      "purchases:create",
      "purchases:read",
      "purchases:update",
      "purchases:delete",
      "payments:create",
      "payments:read",
      "payments:update",
      "payments:delete",
      "reports:create",
      "reports:read",
    ],
  },
  {
    role: "supervisor",
    label: "Shed / Farm Supervisor",
    summary: "Manages products/stock, daily sales & purchases, and operational reporting.",
    permissions: [
      "overview:read",
      "products:create",
      "products:read",
      "products:update",
      "customers:read",
      "suppliers:read",
      "sales:create",
      "sales:read",
      "purchases:create",
      "purchases:read",
      "reports:read",
    ],
  },
  {
    role: "accountant",
    label: "Accountant",
    summary: "Handles party accounts, invoice edits/cancellations, payments, and CSV report exports.",
    permissions: [
      "overview:read",
      "products:read",
      "customers:create",
      "customers:read",
      "customers:update",
      "suppliers:create",
      "suppliers:read",
      "suppliers:update",
      "sales:create",
      "sales:read",
      "sales:update",
      "sales:delete",
      "purchases:create",
      "purchases:read",
      "purchases:update",
      "purchases:delete",
      "payments:create",
      "payments:read",
      "payments:update",
      "payments:delete",
      "reports:create",
      "reports:read",
    ],
  },
  {
    role: "cashier",
    label: "Cashier / Billing Clerk",
    summary: "Records daily sales invoices, customer receipts, and supplier payments.",
    permissions: [
      "overview:read",
      "products:read",
      "customers:read",
      "suppliers:read",
      "sales:create",
      "sales:read",
      "payments:create",
      "payments:read",
      "reports:read",
    ],
  },
  {
    role: "sales_executive",
    label: "Sales Executive",
    summary: "Manages customers, creates sales invoices, and records customer receipts.",
    permissions: [
      "overview:read",
      "products:read",
      "customers:create",
      "customers:read",
      "customers:update",
      "sales:create",
      "sales:read",
      "payments:create",
      "payments:read",
      "reports:read",
    ],
  },
  {
    role: "purchase_officer",
    label: "Purchase Officer",
    summary: "Manages suppliers, records purchase invoices, and enters supplier payments.",
    permissions: [
      "overview:read",
      "products:read",
      "suppliers:create",
      "suppliers:read",
      "suppliers:update",
      "purchases:create",
      "purchases:read",
      "payments:create",
      "payments:read",
      "reports:read",
    ],
  },
  {
    role: "inventory_clerk",
    label: "Inventory / Store Keeper",
    summary: "Maintains product catalog, stock quantities, and stock movement reports.",
    permissions: [
      "overview:read",
      "products:create",
      "products:read",
      "products:update",
      "sales:read",
      "purchases:read",
      "reports:read",
    ],
  },
  {
    role: "operator",
    label: "Operator",
    summary: "Records daily sales, purchases, payments, and manages product/customer/supplier records.",
    permissions: [
      "overview:read",
      "products:create",
      "products:read",
      "products:update",
      "customers:create",
      "customers:read",
      "customers:update",
      "suppliers:create",
      "suppliers:read",
      "suppliers:update",
      "sales:create",
      "sales:read",
      "purchases:create",
      "purchases:read",
      "payments:create",
      "payments:read",
      "reports:read",
    ],
  },
  {
    role: "auditor",
    label: "Auditor",
    summary: "Read-only financial & stock audit across all modules with CSV report exports.",
    permissions: [
      "overview:read",
      "products:read",
      "customers:read",
      "suppliers:read",
      "sales:read",
      "purchases:read",
      "payments:read",
      "reports:create",
      "reports:read",
    ],
  },
  {
    role: "viewer",
    label: "Viewer",
    summary: "Read-only visibility across dashboard, masters, transactions, and reports.",
    permissions: [
      "overview:read",
      "products:read",
      "customers:read",
      "suppliers:read",
      "sales:read",
      "purchases:read",
      "payments:read",
      "reports:read",
    ],
  },
];

export type User = {
  id: string;
  username: string;
  fullName?: string;
  role: Role;
  permissionMode?: "role" | "custom";
  customPermissions?: Permission[];
  active?: boolean;
  permissions?: Permission[];
  lastLoginAt?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type ManagedUser = User & { active: boolean };

export function getRoleDefinition(role: Role, catalog: RoleDefinition[] = ROLE_CATALOG): RoleDefinition {
  return catalog.find((item) => item.role === role) ?? ROLE_CATALOG.find((item) => item.role === role) ?? ROLE_CATALOG[9];
}

export function roleLabel(role: Role): string {
  return getRoleDefinition(role).label;
}

export function can(user: User | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  if (Array.isArray(user.permissions)) {
    return user.permissions.includes(permission);
  }
  return getRoleDefinition(user.role).permissions.includes(permission);
}

export type Section =
  | "overview"
  | "products"
  | "customers"
  | "suppliers"
  | "purchase"
  | "sales"
  | "payments"
  | "reports"
  | "users"
  | "settings";

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? window.localStorage.getItem("featherledger-token") : null;
  let response: Response;
  try {
    response = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("Unable to connect to the server. Please check that the backend service is running and try again.");
  }
  if (response.status === 401 && path !== "/auth/login" && typeof window !== "undefined") {
    window.localStorage.removeItem("featherledger-token");
    window.localStorage.removeItem("featherledger-user");
    window.dispatchEvent(new Event("featherledger-auth-expired"));
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `Request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export type InvoiceLineDraft = {
  key: number;
  product: string;
  qty: number;
  weight: number;
  rate: number;
  gst: number;
  cases: number;
};

export type NewPartyDraft = {
  name: string;
  mobile: string;
  address: string;
  openingBalance: number;
  openingSide: "Dr" | "Cr";
};

export type PartyInvoiceDraft = {
  version: 2 | 3;
  sessionId: string;
  idempotencyKey: string;
  partyMode: "existing" | "new";
  selectedPartyId: string;
  createdParty: Party | null;
  newParty: NewPartyDraft;
  invoiceNo: string;
  date: string;
  invoiceType: "Cash" | "Credit";
  freight: number;
  otherCharges: number;
  lines: InvoiceLineDraft[];
  updatedAt: string;
};

export function createEmptyInvoiceLine(key = 0, gst = 0): InvoiceLineDraft {
  return { key, product: "", qty: 1, weight: 1, rate: 0, gst, cases: 0 };
}

export function createEmptyInvoiceDraft(
  kind: "sale" | "purchase",
  partyMode: "existing" | "new" = "existing",
): PartyInvoiceDraft {
  const now = new Date();
  return {
    version: 3,
    sessionId: typeof crypto !== "undefined" ? crypto.randomUUID() : `sess-${Date.now()}`,
    idempotencyKey: typeof crypto !== "undefined" ? crypto.randomUUID() : `${kind}-${Date.now()}`,
    partyMode,
    selectedPartyId: "",
    createdParty: null,
    newParty: {
      name: "",
      mobile: "",
      address: "",
      openingBalance: 0,
      openingSide: kind === "sale" ? "Dr" : "Cr",
    },
    invoiceNo: "",
    date: now.toISOString().slice(0, 10),
    invoiceType: "Cash",
    freight: 0,
    otherCharges: 0,
    lines: [createEmptyInvoiceLine(0, kind === "sale" ? 18 : 0)],
    updatedAt: now.toISOString(),
  };
}

function draftStorageKey(kind: "sale" | "purchase", userId: string) {
  return `featherledger-${kind}-session:${userId}`;
}

export function hasMeaningfulInvoiceDraft(draft: PartyInvoiceDraft): boolean {
  if (draft.createdParty || draft.selectedPartyId || draft.invoiceNo.trim()) return true;
  if (
    draft.newParty.name.trim() ||
    draft.newParty.mobile.trim() ||
    draft.newParty.address.trim() ||
    draft.newParty.openingBalance > 0
  ) {
    return true;
  }
  if (draft.freight > 0 || draft.otherCharges > 0 || draft.lines.length > 1) return true;
  return draft.lines.some((line) => Boolean(line.product) || line.rate > 0);
}

export function loadInvoiceSessionDraft(kind: "sale" | "purchase", userId: string): PartyInvoiceDraft | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = window.sessionStorage.getItem(draftStorageKey(kind, userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PartyInvoiceDraft;
    if (!parsed || (parsed.version !== 2 && parsed.version !== 3) || !Array.isArray(parsed.lines) || parsed.lines.length === 0) {
      return null;
    }
    if (kind === "sale" && parsed.version === 2) {
      parsed.version = 3;
      parsed.lines = parsed.lines.map((line) => ({
        ...line,
        gst: line.gst === 0 ? 18 : line.gst,
      }));
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveInvoiceSessionDraft(
  kind: "sale" | "purchase",
  userId: string,
  draft: PartyInvoiceDraft,
): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.sessionStorage.setItem(draftStorageKey(kind, userId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearInvoiceSessionDraft(kind: "sale" | "purchase", userId: string): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.sessionStorage.removeItem(draftStorageKey(kind, userId));
  } catch {
    // Ignore storage errors
  }
}
