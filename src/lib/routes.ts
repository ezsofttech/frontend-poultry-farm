import { Section } from "./farm";

export const SECTION_PATHS: Record<Section, string> = {
  overview: "/admin/overview",
  products: "/admin/products",
  customers: "/admin/customer",
  suppliers: "/admin/supplier",
  sales: "/admin/sales",
  purchase: "/admin/purchases",
  payments: "/admin/payments",
  reports: "/admin/reports",
  users: "/admin/users",
  settings: "/admin/settings",
};

const SLUG_TO_SECTION: Record<string, Section> = {
  overview: "overview",
  products: "products",
  product: "products",
  customer: "customers",
  customers: "customers",
  supplier: "suppliers",
  suppliers: "suppliers",
  sales: "sales",
  sale: "sales",
  purchases: "purchase",
  purchase: "purchase",
  payments: "payments",
  payment: "payments",
  reports: "reports",
  report: "reports",
  users: "users",
  user: "users",
  settings: "settings",
  setting: "settings",
};

export const VALID_ADMIN_SLUGS = Object.keys(SLUG_TO_SECTION);

export function normalizePathname(pathname: string | null | undefined): string {
  if (!pathname) return "/";
  const trimmed = pathname.replace(/\/+$/, "");
  return trimmed || "/";
}

export function isValidAdminSlug(slug: string): boolean {
  return Object.prototype.hasOwnProperty.call(SLUG_TO_SECTION, slug.toLowerCase());
}

export function parseSectionFromPath(pathname: string | null | undefined): Section | null {
  const normalized = normalizePathname(pathname).toLowerCase();
  if (normalized === "/" || normalized === "/admin") {
    return "overview";
  }
  if (!normalized.startsWith("/admin/")) {
    return null;
  }
  const rest = normalized.slice("/admin/".length);
  if (!rest || rest.includes("/")) {
    return null;
  }
  return SLUG_TO_SECTION[rest] ?? null;
}

export function sectionToPath(section: Section): string {
  return SECTION_PATHS[section];
}
