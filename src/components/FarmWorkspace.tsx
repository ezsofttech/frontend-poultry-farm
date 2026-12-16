"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Ban,
  Boxes,
  ChevronDown,
  ChevronRight,
  Clock3,
  CreditCard,
  Download,
  Egg,
  Eye,
  FileBarChart,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings2,
  Shield,
  ShoppingBasket,
  ShoppingCart,
  Truck,
  UserRoundCheck,
  UserRoundX,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MobileInput } from "@/components/MobileInput";
import { PartyInvoicePageForm } from "@/components/PartyInvoicePageForm";
import { PartyPageForm } from "@/components/PartyPageForm";
import { PartyViewPage } from "@/components/PartyViewPage";
import { PaymentPageForm, PaymentPrefill } from "@/components/PaymentPageForm";
import { ProductPageForm } from "@/components/ProductPageForm";
import { ProductViewPage } from "@/components/ProductViewPage";
import { ProfilePasswordModal } from "@/components/ProfilePasswordModal";
import { UserPageForm } from "@/components/UserPageForm";
import { UsersPage } from "@/components/UsersPage";
import {
  can,
  clearInvoiceSessionDraft,
  Dashboard,
  FarmSettings,
  initials,
  ManagedUser,
  money,
  Party,
  Permission,
  Product,
  request,
  Role,
  ROLE_CATALOG,
  RoleDefinition,
  roleLabel,
  Section,
  Transaction,
  User,
} from "@/lib/farm";
import { normalizePathname, parseSectionFromPath, sectionToPath } from "@/lib/routes";
import { normalizeMobileNumber, validateMobileNumber } from "@/lib/mobile";
import { sequentialFormProps } from "@/lib/formNavigation";
import { printReportDocument, ReportPrintColumn, ReportPrintFilter, ReportPrintRow } from "@/lib/reportPrint";

type NavItem = {
  label: string;
  icon: typeof LayoutDashboard;
  section: Section;
  permissions: Permission[];
};
type NavGroup = { id: string; label: string; breadcrumb: string; items: NavItem[] };

const navigationGroups: NavGroup[] = [
  {
    id: "workspace",
    label: "WORKSPACE",
    breadcrumb: "Workspace",
    items: [{ label: "Overview", icon: LayoutDashboard, section: "overview", permissions: ["overview:read"] }],
  },
  {
    id: "master",
    label: "MASTER",
    breadcrumb: "Master",
    items: [
      { label: "Products", icon: Boxes, section: "products", permissions: ["products:read"] },
      { label: "Customer", icon: Users, section: "customers", permissions: ["customers:read"] },
      { label: "Supplier", icon: Truck, section: "suppliers", permissions: ["suppliers:read"] },
    ],
  },
  {
    id: "transactions",
    label: "TRANSACTIONS",
    breadcrumb: "Transactions",
    items: [
      { label: "Sales", icon: ShoppingCart, section: "sales", permissions: ["sales:read"] },
      { label: "Purchases", icon: ShoppingBasket, section: "purchase", permissions: ["purchases:read"] },
      { label: "Payments", icon: Wallet, section: "payments", permissions: ["payments:read"] },
    ],
  },
  {
    id: "insights",
    label: "INSIGHTS",
    breadcrumb: "Insights",
    items: [{ label: "Reports", icon: FileBarChart, section: "reports", permissions: ["reports:read"] }],
  },
  {
    id: "system",
    label: "SYSTEM",
    breadcrumb: "System",
    items: [
      { label: "Users & Roles", icon: Shield, section: "users", permissions: ["users:read"] },
      {
        label: "Settings & backup",
        icon: Settings2,
        section: "settings",
        permissions: ["settings:read", "settings:update", "settings:create"],
      },
    ],
  },
];

function getVisibleNavGroups(activeUser: User | null): NavGroup[] {
  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.permissions.some((perm) => can(activeUser, perm))),
    }))
    .filter((group) => group.items.length > 0);
}

function resolveSectionForUser(requested: Section, activeUser: User | null): Section {
  const groups = getVisibleNavGroups(activeUser);
  const allowed = new Set(groups.flatMap((group) => group.items.map((item) => item.section)));
  if (allowed.has(requested)) return requested;
  return groups[0]?.items[0]?.section ?? "overview";
}

export function FarmWorkspace() {
  const pathname = usePathname();
  const router = useRouter();
  const normalizedPathname = normalizePathname(pathname);
  const routeSection = parseSectionFromPath(normalizedPathname);
  const section: Section = routeSection ?? "overview";
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ text: string; transaction?: Transaction } | null>(null);
  const [todayLabel, setTodayLabel] = useState("");
  const [todayISO, setTodayISO] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [invoiceFormKind, setInvoiceFormKind] = useState<"sale" | "purchase" | null>(null);
  const [partyFormType, setPartyFormType] = useState<"customer" | "supplier" | null>(null);
  const [paymentFormKind, setPaymentFormKind] = useState<"receipt" | "payment" | null>(null);
  const [paymentPrefill, setPaymentPrefill] = useState<PaymentPrefill | null>(null);
  const [productFormOpen, setProductFormOpen] = useState(false);
  const [invoiceFormNonce, setInvoiceFormNonce] = useState(0);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [viewingProductId, setViewingProductId] = useState<string | null>(null);
  const [viewingPartyId, setViewingPartyId] = useState<string | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [previewTransaction, setPreviewTransaction] = useState<Transaction | null>(null);
  const [managedUsers, setManagedUsers] = useState<ManagedUser[]>([]);
  const [rolesCatalog, setRolesCatalog] = useState<RoleDefinition[]>(ROLE_CATALOG);
  const [userFormOpen, setUserFormOpen] = useState(false);
  const [editingManagedUser, setEditingManagedUser] = useState<ManagedUser | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const userRef = useRef<User | null>(null);
  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refresh = useCallback(async (activeUser?: User | null) => {
    const effectiveUser = activeUser === undefined ? userRef.current : activeUser;
    setLoading(true);
    setError("");
    try {
      const canDash = can(effectiveUser, "overview:read");
      const canProducts =
        can(effectiveUser, "products:read") ||
        canDash ||
        can(effectiveUser, "sales:create") ||
        can(effectiveUser, "purchases:create") ||
        can(effectiveUser, "reports:read");
      const canParties =
        can(effectiveUser, "customers:read") ||
        can(effectiveUser, "suppliers:read") ||
        can(effectiveUser, "sales:create") ||
        can(effectiveUser, "purchases:create") ||
        can(effectiveUser, "payments:create") ||
        can(effectiveUser, "reports:read");
      const canTxns =
        canDash ||
        can(effectiveUser, "sales:read") ||
        can(effectiveUser, "purchases:read") ||
        can(effectiveUser, "payments:read") ||
        can(effectiveUser, "reports:read");

      const [summary, stock, people, activity] = await Promise.all([
        canDash ? request<Dashboard>("/dashboard") : Promise.resolve(null),
        canProducts ? request<Product[]>("/products") : Promise.resolve([]),
        canParties ? request<Party[]>("/parties") : Promise.resolve([]),
        canTxns ? request<Transaction[]>("/transactions?includeCancelled=true") : Promise.resolve([]),
      ]);
      setDashboard(summary);
      setProducts(stock);
      setParties(people);
      setTransactions(activity);
      if (can(effectiveUser, "users:read")) {
        const [usersList, roleDefs] = await Promise.all([
          request<ManagedUser[]>("/auth/users"),
          request<RoleDefinition[]>("/auth/roles").catch(() => ROLE_CATALOG),
        ]);
        setManagedUsers(usersList);
        setRolesCatalog(roleDefs);
      } else {
        setManagedUsers([]);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load farm data");
    } finally {
      setLoading(false);
    }
  }, []);

  const resetTransientForms = useCallback(() => {
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setEditingProduct(null);
    setEditingParty(null);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setSearch("");
    setMobileNav(false);
  }, []);

  useEffect(() => {
    if (routeSection === null) return;
    const timer = window.setTimeout(() => {
      const currentDate = new Date();
      setTodayISO(currentDate.toISOString());
      setTodayLabel(new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" }).format(currentDate));
      const token = window.localStorage.getItem("featherledger-token");
      if (!token) {
        setSessionReady(true);
        setLoading(false);
        return;
      }
      void request<User>("/auth/me")
        .then((currentUser) => {
          setUser(currentUser);
          setSessionReady(true);
          void refresh(currentUser);
        })
        .catch(() => {
          setUser(null);
          setSessionReady(true);
          setLoading(false);
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh, routeSection]);

  useEffect(() => {
    window.addEventListener("popstate", resetTransientForms);
    return () => window.removeEventListener("popstate", resetTransientForms);
  }, [resetTransientForms]);

  useEffect(() => {
    const expire = () => {
      setUser(null);
      setInvoiceFormKind(null);
      setPartyFormType(null);
      setPaymentFormKind(null);
      setPaymentPrefill(null);
      setProductFormOpen(false);
      setUserFormOpen(false);
      setViewingProductId(null);
      setViewingPartyId(null);
      setProfileOpen(false);
      setError("Your session expired. Sign in again to continue where you left off.");
    };
    window.addEventListener("featherledger-auth-expired", expire);
    return () => window.removeEventListener("featherledger-auth-expired", expire);
  }, []);

  async function signIn(username: string, password: string) {
    const result = await request<{ accessToken: string; user: User }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    window.localStorage.setItem("featherledger-token", result.accessToken);
    window.localStorage.setItem("featherledger-user", JSON.stringify(result.user));
    setUser(result.user);
    setError("");
    const requestedSection: Section =
      normalizedPathname === "/" || normalizedPathname === "/admin"
        ? "overview"
        : (routeSection ?? "overview");
    const targetPath = sectionToPath(resolveSectionForUser(requestedSection, result.user));
    if (normalizedPathname !== targetPath) {
      router.replace(targetPath);
    }
    await refresh(result.user);
  }

  function signOut() {
    if (user?.id) {
      clearInvoiceSessionDraft("sale", user.id);
      clearInvoiceSessionDraft("purchase", user.id);
    }
    window.localStorage.removeItem("featherledger-token");
    window.localStorage.removeItem("featherledger-user");
    resetTransientForms();
    setProfileOpen(false);
    setManagedUsers([]);
    setNotice(null);
    setUser(null);
    if (normalizedPathname !== "/") {
      router.replace("/");
    }
  }

  const customers = parties.filter((party) => party.type === "customer");
  const suppliers = parties.filter((party) => party.type === "supplier");
  const activeTransactions = transactions.filter((transaction) => !transaction.cancelled);
  const visibleNavGroups = useMemo(() => getVisibleNavGroups(user), [user]);
  const visibleSections = useMemo(
    () => new Set(visibleNavGroups.flatMap((group) => group.items.map((item) => item.section))),
    [visibleNavGroups],
  );
  const firstAvailableSection: Section =
    visibleNavGroups[0]?.items[0]?.section ?? "overview";
  const effectiveSection: Section = visibleSections.has(section)
    ? section
    : firstAvailableSection;

  useEffect(() => {
    if (!sessionReady || !user || routeSection === null) return;
    const canonicalPath = sectionToPath(effectiveSection);
    if (normalizedPathname !== canonicalPath) {
      router.replace(canonicalPath);
    }
  }, [effectiveSection, normalizedPathname, routeSection, router, sessionReady, user]);
  const activeGroup =
    visibleNavGroups.find((group) => group.items.some((item) => item.section === effectiveSection)) ??
    visibleNavGroups[0] ??
    navigationGroups[0];
  const pageTitle =
    activeGroup.items.find((item) => item.section === effectiveSection)?.label ?? "Overview";
  const navCounts: Partial<Record<Section, number>> = {
    products: products.length,
    customers: customers.length,
    suppliers: suppliers.length,
    users: managedUsers.length,
  };
  const searchedProducts = products.filter((item) => `${item.name} ${item.code}`.toLowerCase().includes(search.toLowerCase()));
  const sectionTransactions = useMemo(() => {
    if (effectiveSection === "purchase") return transactions.filter((item) => item.kind === "purchase");
    if (effectiveSection === "sales") return transactions.filter((item) => item.kind === "sale");
    if (effectiveSection === "payments") return transactions.filter((item) => item.kind === "receipt" || item.kind === "payment");
    return transactions;
  }, [effectiveSection, transactions]);

  if (routeSection === null) return null;
  if (!sessionReady) return <div className="loading-screen"><div className="brand-mark"><Egg size={23} /></div><strong>Billing</strong><span>Checking your session…</span></div>;
  if (!user) return <LoginPage onSignIn={signIn} error={error} />;

  function navigateToSection(target: Section) {
    const targetPath = sectionToPath(target);
    if (normalizedPathname !== targetPath) {
      router.push(targetPath);
    }
  }

  function openSection(next: Section) {
    resetTransientForms();
    navigateToSection(next);
  }

  function openProductForm(product: Product | null = null) {
    if (product ? !can(user, "products:update") : !can(user, "products:create")) return;
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setUserFormOpen(false);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingParty(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setEditingProduct(product);
    navigateToSection("products");
    setProductFormOpen(true);
    setMobileNav(false);
  }

  function openProductView(product: Product) {
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setViewingPartyId(null);
    setViewingProductId(product._id);
    navigateToSection("products");
    setMobileNav(false);
  }

  function openInvoiceForm(kind: "sale" | "purchase") {
    if (!can(user, kind === "sale" ? "sales:create" : "purchases:create")) return;
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setInvoiceFormNonce((value) => value + 1);
    navigateToSection(kind === "sale" ? "sales" : "purchase");
    setInvoiceFormKind(kind);
    setMobileNav(false);
  }

  function openPartyForm(type: "customer" | "supplier", party: Party | null = null) {
    const required: Permission =
      type === "customer"
        ? party
          ? "customers:update"
          : "customers:create"
        : party
          ? "suppliers:update"
          : "suppliers:create";
    if (!can(user, required)) return;
    setInvoiceFormKind(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingProduct(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setEditingParty(party);
    navigateToSection(type === "customer" ? "customers" : "suppliers");
    setPartyFormType(type);
    setMobileNav(false);
  }

  function openPartyView(type: "customer" | "supplier", party: Party) {
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingTransaction(null);
    setEditingManagedUser(null);
    setViewingProductId(null);
    setViewingPartyId(party._id);
    navigateToSection(type === "customer" ? "customers" : "suppliers");
    setMobileNav(false);
  }

  function openPaymentForm(kind: "receipt" | "payment", transaction: Transaction | null = null) {
    if (transaction ? !can(user, "payments:update") : !can(user, "payments:create")) return;
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setProductFormOpen(false);
    setUserFormOpen(false);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingManagedUser(null);
    setPaymentPrefill(null);
    setEditingTransaction(transaction);
    navigateToSection("payments");
    setPaymentFormKind(kind);
    setMobileNav(false);
  }

  function openUserForm(targetUser: ManagedUser | null = null) {
    if (targetUser ? !can(user, "users:update") : !can(user, "users:create")) return;
    setInvoiceFormKind(null);
    setPartyFormType(null);
    setPaymentFormKind(null);
    setPaymentPrefill(null);
    setProductFormOpen(false);
    setViewingProductId(null);
    setViewingPartyId(null);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingTransaction(null);
    setEditingManagedUser(targetUser);
    navigateToSection("users");
    setUserFormOpen(true);
    setMobileNav(false);
  }

  function closeUserForm() {
    setUserFormOpen(false);
    setEditingManagedUser(null);
  }

  async function handleUserSaved(savedUser: ManagedUser) {
    const wasEditing = Boolean(editingManagedUser);
    setUserFormOpen(false);
    setEditingManagedUser(null);
    await refresh(user);
    setNotice({
      text: wasEditing
        ? `User @${savedUser.username} (${roleLabel(savedUser.role)}) updated.`
        : `User @${savedUser.username} created as ${roleLabel(savedUser.role)}.`,
    });
  }

  async function toggleManagedUser(target: ManagedUser) {
    try {
      const updated = await request<ManagedUser>(`/auth/users/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !target.active }),
      });
      await refresh(user);
      setNotice({
        text: `User @${updated.username} ${updated.active ? "activated" : "deactivated"}.`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update user");
    }
  }

  async function saveRolePermissions(role: Role, permissions: Permission[]) {
    try {
      await request<RoleDefinition>(`/auth/roles/${role}`, {
        method: "PATCH",
        body: JSON.stringify({ permissions }),
      });
      await refresh(user);
      setNotice({
        text: `Updated access policy for ${roleLabel(role)}.`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update role permissions");
    }
  }

  async function resetRolePolicy(role: Role) {
    try {
      await request<RoleDefinition>(`/auth/roles/${role}/reset`, {
        method: "POST",
      });
      await refresh(user);
      setNotice({
        text: `Reset ${roleLabel(role)} permissions to industry defaults.`,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset role permissions");
    }
  }

  function closeProductForm() {
    setProductFormOpen(false);
    setEditingProduct(null);
  }

  async function handleProductSaved(savedProduct: Product) {
    const wasEditing = Boolean(editingProduct);
    setProductFormOpen(false);
    setEditingProduct(null);
    await refresh();
    setNotice({
      text: wasEditing ? `Product ${savedProduct.name} updated.` : `Product ${savedProduct.name} saved.`,
    });
  }

  function closePaymentForm() {
    setPaymentFormKind(null);
    setEditingTransaction(null);
    setPaymentPrefill(null);
  }

  async function handlePaymentSaved(savedTransaction: Transaction) {
    const wasEditing = Boolean(editingTransaction);
    const label = savedTransaction.kind === "receipt" ? "Customer receipt" : "Supplier payment";
    setPaymentFormKind(null);
    setEditingTransaction(null);
    setPaymentPrefill(null);
    await refresh();
    setNotice({
      text: wasEditing
        ? `${label} ${savedTransaction.invoiceNo} updated.`
        : `${label} ${savedTransaction.invoiceNo} saved.`,
      transaction: savedTransaction,
    });
  }

  async function editTransaction(transaction: Transaction) {
    const required: Permission =
      transaction.kind === "sale"
        ? "sales:update"
        : transaction.kind === "purchase"
          ? "purchases:update"
          : "payments:update";
    if (!can(user, required)) return;
    try {
      const full = await request<Transaction>(`/transactions/${transaction._id}`);
      setEditingTransaction(full);
      if (full.kind === "sale" || full.kind === "purchase") {
        setPartyFormType(null);
        setPaymentFormKind(null);
        setPaymentPrefill(null);
        setInvoiceFormNonce((value) => value + 1);
        navigateToSection(full.kind === "sale" ? "sales" : "purchase");
        setInvoiceFormKind(full.kind);
        return;
      }
      setInvoiceFormKind(null);
      setPartyFormType(null);
      setPaymentPrefill(null);
      navigateToSection("payments");
      setPaymentFormKind(full.kind);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load transaction");
    }
  }

  async function viewTransaction(transaction: Transaction) {
    try {
      setPreviewTransaction(await request<Transaction>(`/transactions/${transaction._id}`));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load invoice");
    }
  }

  function closeInvoiceForm() {
    setInvoiceFormKind(null);
    setEditingTransaction(null);
  }

  function closePartyForm() {
    setPartyFormType(null);
    setEditingParty(null);
  }

  async function handlePartySaved(savedParty: Party) {
    const wasEditing = Boolean(editingParty);
    const label = savedParty.type === "customer" ? "Customer" : "Supplier";
    setPartyFormType(null);
    setEditingParty(null);
    navigateToSection(savedParty.type === "customer" ? "customers" : "suppliers");
    await refresh();
    setNotice({
      text: wasEditing ? `${label} ${savedParty.name} updated.` : `${label} ${savedParty.name} saved.`,
    });
  }

  function handlePartyCreatedInSession(party: Party) {
    setParties((current) => (current.some((item) => item._id === party._id) ? current : [...current, party]));
  }

  async function handleInvoiceProcessCompleted({
    transaction,
    createdParty,
  }: {
    transaction: Transaction;
    createdParty: Party | null;
  }) {
    const wasEditing = Boolean(editingTransaction);
    const kindLabel = transaction.kind === "sale" ? "Sale" : "Purchase";
    const partyLabel = transaction.kind === "sale" ? "Customer" : "Supplier";
    setInvoiceFormKind(null);
    setEditingTransaction(null);
    setInvoiceFormNonce((value) => value + 1);
    await refresh();
    if (transaction.warnings?.length) {
      setError(transaction.warnings.join(" "));
    }
    const savedText = createdParty
      ? `${partyLabel} ${createdParty.name} created and ${kindLabel.toLowerCase()} ${transaction.invoiceNo} saved.`
      : wasEditing
        ? `${kindLabel} ${transaction.invoiceNo} updated.`
        : `${kindLabel} ${transaction.invoiceNo} saved.`;

    if (!wasEditing && transaction.invoiceType === "Credit" && can(user, "payments:create") && transaction.party) {
      const nextPaymentKind = transaction.kind === "sale" ? "receipt" : "payment";
      setPaymentPrefill({
        partyId: transaction.party,
        date: transaction.date.slice(0, 10),
        amount: transaction.amount,
        reference: transaction.invoiceType === "Credit"
          ? `Outstanding · Invoice No. ${transaction.invoiceNo}`
          : `Invoice No. ${transaction.invoiceNo}`,
        invoiceNo: transaction.invoiceNo,
        invoiceType: transaction.invoiceType,
      });
      navigateToSection("payments");
      setPaymentFormKind(nextPaymentKind);
      setNotice({
        text: `${savedText} Complete the ${nextPaymentKind === "receipt" ? "customer receipt" : "supplier payment"} below or click Skip Payment.`,
        transaction,
      });
      return;
    }

    setNotice({
      text: savedText,
      transaction,
    });
  }

  async function toggleProduct(product: Product) {
    try {
      await request(`/products/${product._id}`, { method: "PATCH", body: JSON.stringify({ active: !product.active }) });
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update product");
    }
  }

  async function toggleParty(party: Party) {
    try {
      await request(`/parties/${party._id}`, { method: "PATCH", body: JSON.stringify({ active: !party.active }) });
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update party");
    }
  }

  async function cancelTransaction(id: string) {
    if (!window.confirm("Cancel this transaction? Stock and party balances will be reversed.")) return;
    try {
      await request(`/transactions/${id}/cancel`, { method: "PATCH" });
      await refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not cancel transaction");
    }
  }

  return (
    <div className={`app-shell ${sidebarCollapsed ? "app-shell-collapsed" : ""}`}>
      <aside id="primary-sidebar" className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Egg size={23} strokeWidth={2.2} /></div>
          <div><strong>Billing</strong><small>FARM MANAGEMENT</small></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <nav className="side-nav-groups" aria-label="Primary navigation">
          {visibleNavGroups.map((group) => (
            <div className="nav-group" key={group.id}>
              <div className="nav-caption">{group.label}</div>
              <div className="side-nav">
                {group.items.map(({ label, icon: Icon, section: target }) => {
                  const count = navCounts[target];
                  return (
                    <Link
                      key={target}
                      href={sectionToPath(target)}
                      className={`nav-item ${effectiveSection === target ? "nav-active" : ""}`}
                      onClick={() => resetTransientForms()}
                      aria-label={label}
                      title={sidebarCollapsed ? label : undefined}
                    >
                      <Icon size={18} strokeWidth={1.8} />
                      <span>{label}</span>
                      {count !== undefined && <span className="nav-count">{count}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile-row">
            <button
              type="button"
              className="profile-trigger"
              onClick={() => setProfileOpen(true)}
              title="Account access & change password"
              aria-label="Open account access and change password"
            >
              <div className="profile-avatar">{initials(user.fullName?.trim() || user.username)}</div>
              <div className="profile-copy">
                <strong>{user.fullName?.trim() || user.username}</strong>
                <small>{roleLabel(user.role)}</small>
              </div>
              <KeyRound size={13} className="muted-icon" />
            </button>
            <button className="logout-button" onClick={signOut} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      {mobileNav && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close navigation menu"
          onClick={() => setMobileNav(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button desktop-sidebar-toggle"
              onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-controls="primary-sidebar"
              aria-expanded={!sidebarCollapsed}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
            <button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu" aria-controls="primary-sidebar" aria-expanded={mobileNav}><Menu size={20} /></button>
            <div className="breadcrumb">{activeGroup.breadcrumb} <ChevronRight size={14} /> <strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-actions">
            <div className="top-date"><Clock3 size={15} /> <span>{todayLabel}</span></div>
            <button
              type="button"
              className="top-avatar top-avatar-btn"
              onClick={() => setProfileOpen(true)}
              title="Account access & change password"
              aria-label="Open account access and change password"
            >
              {initials(user.fullName?.trim() || user.username)}
            </button>
          </div>
        </header>

        <div className="page-content">
          {notice && (
            <div className="success-bar">
              <span>{notice.text}</span>
              <div className="success-bar-actions">
                {notice.transaction && (
                  <button type="button" onClick={() => setPreviewTransaction(notice.transaction ?? null)}>
                    View invoice
                  </button>
                )}
                <button type="button" onClick={() => setNotice(null)}>
                  Dismiss
                </button>
              </div>
            </div>
          )}
          {error && <div className="alert-bar"><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
          {effectiveSection === "overview" && (
            <DashboardPage
              username={user.fullName?.trim() || user.username}
              canCreatePurchase={can(user, "purchases:create")}
              canCreateSale={can(user, "sales:create")}
              dashboard={dashboard}
              transactions={activeTransactions}
              products={products}
              todayISO={todayISO}
              onNavigate={openSection}
              onNew={(kind) => openInvoiceForm(kind)}
              loading={loading}
            />
          )}
          {effectiveSection === "products" && (() => {
            if (productFormOpen) {
              return (
                <ProductPageForm
                  key={`product-${editingProduct?._id ?? "new"}`}
                  editingProduct={editingProduct}
                  onBack={closeProductForm}
                  onSaved={handleProductSaved}
                />
              );
            }
            const viewingProduct = viewingProductId
              ? products.find((item) => item._id === viewingProductId) ?? null
              : null;
            if (viewingProduct) {
              return (
                <ProductViewPage
                  key={`product-view-${viewingProduct._id}`}
                  product={viewingProduct}
                  transactions={transactions}
                  canUpdate={can(user, "products:update")}
                  canDelete={can(user, "products:delete")}
                  onBack={() => setViewingProductId(null)}
                  onEdit={(product) => openProductForm(product)}
                  onToggle={toggleProduct}
                  onViewTransaction={viewTransaction}
                />
              );
            }
            return (
              <ProductsPage
                products={searchedProducts}
                search={search}
                setSearch={setSearch}
                canCreate={can(user, "products:create")}
                canUpdate={can(user, "products:update")}
                canDelete={can(user, "products:delete")}
                onAdd={() => openProductForm(null)}
                onView={(product) => openProductView(product)}
                onEdit={(product) => openProductForm(product)}
                onToggle={toggleProduct}
              />
            );
          })()}
          {(effectiveSection === "customers" || effectiveSection === "suppliers") && (() => {
            const activePartyType = effectiveSection === "customers" ? "customer" : "supplier";
            const prefix = activePartyType === "customer" ? "customers" : "suppliers";
            if (partyFormType === activePartyType) {
              return (
                <PartyPageForm
                  key={`${activePartyType}-${editingParty?._id ?? "new"}`}
                  partyType={activePartyType}
                  editingParty={editingParty}
                  onBack={closePartyForm}
                  onSaved={handlePartySaved}
                />
              );
            }
            const viewingParty = viewingPartyId
              ? parties.find((item) => item._id === viewingPartyId && item.type === activePartyType) ?? null
              : null;
            if (viewingParty) {
              return (
                <PartyViewPage
                  key={`${activePartyType}-view-${viewingParty._id}`}
                  party={viewingParty}
                  transactions={transactions}
                  canUpdate={can(user, `${prefix}:update`)}
                  canDelete={can(user, `${prefix}:delete`)}
                  onBack={() => setViewingPartyId(null)}
                  onEdit={(party) => openPartyForm(activePartyType, party)}
                  onToggle={toggleParty}
                  onViewTransaction={viewTransaction}
                />
              );
            }
            return (
              <PartiesPage
                key={activePartyType}
                partyType={activePartyType}
                parties={activePartyType === "customer" ? customers : suppliers}
                search={search}
                setSearch={setSearch}
                canCreate={can(user, `${prefix}:create`)}
                canUpdate={can(user, `${prefix}:update`)}
                canDelete={can(user, `${prefix}:delete`)}
                onAdd={() => openPartyForm(activePartyType, null)}
                onView={(party) => openPartyView(activePartyType, party)}
                onEdit={(party) => openPartyForm(activePartyType, party)}
                onToggle={toggleParty}
              />
            );
          })()}
          {(effectiveSection === "sales" || effectiveSection === "purchase") && (() => {
            const activeKind = effectiveSection === "sales" ? "sale" : "purchase";
            const prefix = activeKind === "sale" ? "sales" : "purchases";
            if (invoiceFormKind === activeKind) {
              return (
                <PartyInvoicePageForm
                  key={`${activeKind}-${invoiceFormNonce}-${editingTransaction?._id ?? "draft"}`}
                  kind={activeKind}
                  user={user}
                  products={products}
                  parties={activeKind === "sale" ? customers : suppliers}
                  transactions={transactions}
                  editingTransaction={editingTransaction}
                  onBack={closeInvoiceForm}
                  onPartyCreated={handlePartyCreatedInSession}
                  onCompleted={handleInvoiceProcessCompleted}
                />
              );
            }
            return (
              <PartyTransactionsPage
                key={activeKind}
                kind={activeKind}
                transactions={sectionTransactions}
                search={search}
                setSearch={setSearch}
                canCreate={can(user, `${prefix}:create`)}
                canEdit={can(user, `${prefix}:update`)}
                canCancel={can(user, `${prefix}:delete`)}
                onNewInvoice={() => openInvoiceForm(activeKind)}
                onCancelInvoice={cancelTransaction}
                onEditInvoice={editTransaction}
                onViewInvoice={viewTransaction}
              />
            );
          })()}
          {effectiveSection === "payments" &&
            (paymentFormKind ? (
              <PaymentPageForm
                key={`payment-${paymentFormKind}-${editingTransaction?._id ?? paymentPrefill?.invoiceNo ?? "new"}`}
                kind={paymentFormKind}
                parties={paymentFormKind === "receipt" ? customers : suppliers}
                editingTransaction={editingTransaction}
                prefill={paymentPrefill}
                onBack={closePaymentForm}
                onSaved={handlePaymentSaved}
              />
            ) : (
              <TransactionsPage
                transactions={sectionTransactions}
                search={search}
                setSearch={setSearch}
                canCreate={can(user, "payments:create")}
                canEdit={can(user, "payments:update")}
                canCancel={can(user, "payments:delete")}
                onNew={(kind) => openPaymentForm(kind, null)}
                onCancel={cancelTransaction}
                onEdit={editTransaction}
                onView={viewTransaction}
              />
            ))}
          {effectiveSection === "reports" && (
            <ReportsPage
              products={products}
              parties={parties}
              canExport={can(user, "reports:create")}
            />
          )}
          {effectiveSection === "users" &&
            (userFormOpen ? (
              <UserPageForm
                key={`user-${editingManagedUser?.id ?? "new"}`}
                editingUser={editingManagedUser}
                currentUser={user}
                roles={rolesCatalog}
                onBack={closeUserForm}
                onSaved={handleUserSaved}
              />
            ) : (
              <UsersPage
                currentUser={user}
                users={managedUsers}
                roles={rolesCatalog}
                loading={loading}
                onAdd={() => openUserForm(null)}
                onEdit={(target) => openUserForm(target)}
                onToggle={toggleManagedUser}
                onSaveRolePermissions={saveRolePermissions}
                onResetRolePolicy={resetRolePolicy}
              />
            ))}
          {effectiveSection === "settings" && (
            <SettingsPage
              user={user}
              onOpenUsers={() => openSection("users")}
            />
          )}
        </div>
      </main>
      {previewTransaction && <InvoicePreview transaction={previewTransaction} party={parties.find((party) => party._id === previewTransaction.party)} onClose={() => setPreviewTransaction(null)} />}
      {profileOpen && (
        <ProfilePasswordModal
          user={user}
          onClose={() => setProfileOpen(false)}
          onPasswordChanged={() => setNotice({ text: "Your password has been updated." })}
        />
      )}
    </div>
  );
}

function DashboardPage({ username, canCreatePurchase, canCreateSale, dashboard, transactions, products, todayISO, onNavigate, onNew, loading }: {
  username: string;
  canCreatePurchase: boolean;
  canCreateSale: boolean;
  dashboard: Dashboard | null;
  transactions: Transaction[];
  products: Product[];
  todayISO: string | null;
  onNavigate: (section: Section) => void;
  onNew: (kind: "purchase" | "sale") => void;
  loading: boolean;
}) {
  const bars = useMemo(() => {
    if (!todayISO) return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => ({ day, sales: 0, purchases: 0 }));
    const today = new Date(todayISO);
    const days = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(today);
      day.setDate(day.getDate() - (6 - index));
      const key = day.toDateString();
      const daily = transactions.filter((item) => new Date(item.date).toDateString() === key);
      return {
        day: new Intl.DateTimeFormat("en", { weekday: "short" }).format(day),
        sales: daily.filter((item) => item.kind === "sale").reduce((sum, item) => sum + item.amount, 0),
        purchases: daily.filter((item) => item.kind === "purchase").reduce((sum, item) => sum + item.amount, 0),
      };
    });
    return days;
  }, [todayISO, transactions]);
  const maxBar = Math.max(...bars.flatMap((bar) => [bar.sales, bar.purchases]), 1);
  const lowStock = [...products].filter((product) => product.stockWeight < 50).sort((a, b) => a.stockWeight - b.stockWeight).slice(0, 4);

  return (
    <>
      <div className="welcome-row">
        <div><div className="eyebrow"><span className="status-dot" /> FARM AT A GLANCE</div><h1>Good morning, {username}</h1><p>Here&apos;s what&apos;s happening on your farm today.</p></div>
        {(canCreatePurchase || canCreateSale) && (
          <div className="welcome-actions">
            {canCreatePurchase && <button className="button button-outline" onClick={() => onNew("purchase")}><Plus size={16} /> Add Purchase</button>}
            {canCreateSale && <button className="button button-primary" onClick={() => onNew("sale")}><Plus size={16} /> Add Sale</button>}
          </div>
        )}
      </div>
      <div className="stats-grid">
        <StatCard label="Today’s sales" value={money(dashboard?.todaySales ?? 0)} change="Sales recorded today" icon={ArrowUpRight} tone="green" />
        <StatCard label="Today’s purchases" value={money(dashboard?.todayPurchase ?? 0)} change="Purchases recorded today" icon={ArrowDownLeft} tone="blue" />
        <StatCard label="Customer outstanding" value={money(dashboard?.customerOutstanding ?? 0)} change="Receivables to collect" icon={CreditCard} tone="amber" />
        <StatCard label="Supplier outstanding" value={money(dashboard?.supplierOutstanding ?? 0)} change="Payables to settle" icon={Wallet} tone="rose" />
      </div>
      <div className="dashboard-grid">
        <section className="panel activity-panel">
          <div className="panel-heading"><div><h2>Farm activity</h2><p>Sales and purchases · last 7 days</p></div><button className="select-button">This week <ChevronDown size={14} /></button></div>
          <div className="chart-legend"><span><i className="legend-sales" /> Sales</span><span><i className="legend-purchases" /> Purchases</span></div>
          <div className="chart-area">
            <div className="chart-y-labels"><span>₹{Math.round(maxBar / 1000)}k</span><span>₹{Math.round(maxBar / 2000)}k</span><span>₹0</span></div>
            <div className="chart-body"><div className="chart-grid-lines"><i /><i /><i /></div><div className="bar-list">{bars.map((bar) => <div className="bar-group" key={bar.day}><div className="bars"><span className="bar bar-sales" style={{ height: `${Math.max(3, (bar.sales / maxBar) * 100)}%` }} /><span className="bar bar-purchases" style={{ height: `${Math.max(3, (bar.purchases / maxBar) * 100)}%` }} /></div><small>{bar.day}</small></div>)}</div></div>
          </div>
        </section>
        <section className="panel snapshot-panel">
          <div className="panel-heading"><div><h2>Stock snapshot</h2><p>Your current farm inventory</p></div><button className="icon-button" aria-label="Open stock" onClick={() => onNavigate("products")}><ArrowUpRight size={17} /></button></div>
          <div className="stock-total"><div className="stock-icon"><Boxes size={19} /></div><div><strong>{loading ? "—" : (dashboard?.stockWeight ?? 0).toLocaleString("en-IN")} <small>kg</small></strong><span>Available weight</span></div><div className="stock-sku">{dashboard?.productCount ?? 0} items</div></div>
          <div className="mini-stock-title">LOW STOCK <span>{lowStock.length}</span></div>
          {lowStock.length ? lowStock.map((product) => <div className="mini-stock-row" key={product._id}><div className="mini-product-icon"><Egg size={15} /></div><strong>{product.name}</strong><span className={product.stockWeight <= 0 ? "stock-danger" : ""}>{product.stockWeight.toLocaleString("en-IN")} kg</span></div>) : <div className="empty-mini">No low-stock products to show.</div>}
          <button className="text-button stock-link" onClick={() => onNavigate("products")}>View inventory <ArrowUpRight size={14} /></button>
        </section>
      </div>
      <section className="panel transactions-panel">
        <div className="panel-heading"><div><h2>Recent transactions</h2><p>A quick look at your latest activity</p></div><button className="text-button" onClick={() => onNavigate("reports")}>View all <ArrowUpRight size={14} /></button></div>
        <TransactionTable transactions={transactions.slice(0, 5)} />
      </section>
      <div className="bottom-hints"><div><div className="hint-icon hint-green"><ShoppingCart size={17} /></div><div><strong>Sales this month</strong><span>Keep an eye on your sales trend</span></div><button onClick={() => onNavigate("sales")}><ChevronRight size={17} /></button></div><div><div className="hint-icon hint-purple"><FileText size={17} /></div><div><strong>Monthly reports</strong><span>Review farm performance and ledgers</span></div><button onClick={() => onNavigate("reports")}><ChevronRight size={17} /></button></div></div>
    </>
  );
}

function StatCard({ label, value, change, icon: Icon, tone }: { label: string; value: string; change: string; icon: typeof ArrowUpRight; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18} /></div><span className="stat-label">{label}</span><strong className="stat-value">{value}</strong><span className="stat-change">{change}</span></div>;
}

function ProductsPage({ products, search, setSearch, canCreate, canUpdate, canDelete, onAdd, onView, onEdit, onToggle }: {
  products: Product[];
  search: string;
  setSearch: (value: string) => void;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onAdd: () => void;
  onView: (product: Product) => void;
  onEdit: (product: Product) => void;
  onToggle: (product: Product) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const filteredProducts = useMemo(
    () =>
      products.filter((product) => {
        if (statusFilter === "active" && !product.active) return false;
        if (statusFilter === "inactive" && product.active) return false;
        return true;
      }),
    [products, statusFilter],
  );
  const hasFilters = Boolean(search || statusFilter);

  return (
    <section className="ag-table-card">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <h1>Products</h1>
          <span className="ag-count-pill">{filteredProducts.length}</span>
        </div>
        <div className="ag-toolbar-actions">
          {canCreate && (
            <button className="button button-primary ag-primary-btn" onClick={onAdd}>
              <Plus size={15} /> Add Product
            </button>
          )}
        </div>
      </div>
      <div className="ag-filter-bar">
        <label className="ag-filter-field">
          <span>STATUS</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "" | "active" | "inactive")}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <div className="ag-filter-search-wrap">
          <SearchBox value={search} onChange={setSearch} placeholder="Search products by name or code..." />
        </div>
        {hasFilters && (
          <button
            type="button"
            className="ag-reset-btn"
            onClick={() => {
              setSearch("");
              setStatusFilter("");
            }}
          >
            Reset All
          </button>
        )}
      </div>
      <div className="responsive-table ag-grid-table record-directory-table">
        <table>
          <thead>
            <tr>
              <th>PRODUCT</th>
              <th>STATUS</th>
              <th>QTY</th>
              <th>WEIGHT</th>
              <th>CASES</th>
              <th>STOCK LEVEL</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {filteredProducts.map((product) => (
              <tr key={product._id}>
                <td>
                  <div className="cell-primary">
                    <div className="product-avatar"><Egg size={16} /></div>
                    <div><strong>{product.name}</strong><small>{product.code}</small></div>
                  </div>
                </td>
                <td><StatusPill active={product.active} /></td>
                <td>{product.stockQty.toLocaleString("en-IN")}</td>
                <td><strong>{product.stockWeight.toLocaleString("en-IN")} kg</strong></td>
                <td>{product.stockCases.toLocaleString("en-IN")}</td>
                <td>
                  <div className="stock-meter">
                    <span
                      style={{ width: `${Math.min(100, Math.max(4, product.stockWeight))}%` }}
                      className={product.stockWeight < 50 ? "meter-low" : ""}
                    />
                  </div>
                </td>
                <td className="action-cell">
                  <div className="record-action-buttons">
                    <button type="button" className="record-action-btn record-action-view" onClick={() => onView(product)}>
                      <Eye size={13} /> View
                    </button>
                    {canUpdate && (
                      <button type="button" className="record-action-btn record-action-edit" onClick={() => onEdit(product)}>
                        <Pencil size={13} /> Edit
                      </button>
                    )}
                    {(product.active ? canDelete : canUpdate) && (
                      <button
                        type="button"
                        className={`record-action-btn ${product.active ? "record-action-deactivate" : "record-action-activate"}`}
                        onClick={() => onToggle(product)}
                      >
                        {product.active ? <UserRoundX size={13} /> : <UserRoundCheck size={13} />}
                        {product.active ? "Deactivate" : "Activate"}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filteredProducts.length === 0 && <EmptyState title="No products found" text="Click Add Product to add a product and track purchases, sales, and stock." />}
    </section>
  );
}

function PartiesPage({
  partyType,
  parties,
  search,
  setSearch,
  canCreate,
  canUpdate,
  canDelete,
  onAdd,
  onView,
  onEdit,
  onToggle,
}: {
  partyType: "customer" | "supplier";
  parties: Party[];
  search: string;
  setSearch: (value: string) => void;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  onAdd: () => void;
  onView: (party: Party) => void;
  onEdit: (party: Party) => void;
  onToggle: (party: Party) => void;
}) {
  const isCustomer = partyType === "customer";
  const partyLabel = isCustomer ? "Customer" : "Supplier";
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");

  const filteredParties = useMemo(
    () =>
      parties.filter((party) => {
        if (search && !`${party.name} ${party.code} ${party.mobile} ${party.address}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        if (statusFilter === "active" && !party.active) return false;
        if (statusFilter === "inactive" && party.active) return false;
        return true;
      }),
    [parties, search, statusFilter],
  );

  const hasFilters = Boolean(search || statusFilter);

  return (
    <section className="ag-table-card">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <h1>{partyLabel}</h1>
          <span className="ag-count-pill">{filteredParties.length}</span>
        </div>
        <div className="ag-toolbar-actions">
          {canCreate && (
            <button className="button button-primary ag-primary-btn" onClick={onAdd}>
              <Plus size={15} /> Add {partyLabel}
            </button>
          )}
        </div>
      </div>

      <div className="ag-filter-bar">
        <label className="ag-filter-field">
          <span>STATUS</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as "" | "active" | "inactive")}
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <div className="ag-filter-search-wrap">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search name, code, mobile or address..."
          />
        </div>
        {hasFilters && (
          <button
            type="button"
            className="ag-reset-btn"
            onClick={() => {
              setSearch("");
              setStatusFilter("");
            }}
          >
            Reset All
          </button>
        )}
      </div>

      <div className="responsive-table ag-grid-table record-directory-table">
        <table>
          <thead>
            <tr>
              <th>{partyLabel.toUpperCase()}</th>
              <th>CONTACT</th>
              <th>ADDRESS</th>
              <th>OPENING BALANCE</th>
              <th>OUTSTANDING</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {filteredParties.map((party) => (
              <tr key={party._id}>
                <td>
                  <div className="cell-primary">
                    <div className={`party-avatar ${isCustomer ? "party-customer" : "party-supplier"}`}>
                      {initials(party.name)}
                    </div>
                    <div>
                      <strong>{party.name}</strong>
                      <small>{party.code}</small>
                    </div>
                  </div>
                </td>
                <td>{party.mobile || "—"}</td>
                <td>{party.address || "—"}</td>
                <td>
                  {money(party.openingBalance)} <span className="muted-text">{party.openingSide}</span>
                </td>
                <td>
                  <strong>{money(Math.abs(party.balance))}</strong>{" "}
                  <span className="muted-text">{party.balance >= 0 ? "Dr" : "Cr"}</span>
                </td>
                <td>
                  <StatusPill active={party.active} />
                </td>
                <td className="action-cell">
                  <div className="record-action-buttons">
                    <button type="button" className="record-action-btn record-action-view" onClick={() => onView(party)}>
                      <Eye size={13} /> View
                    </button>
                  {canUpdate && (
                    <button type="button" className="record-action-btn record-action-edit" onClick={() => onEdit(party)}>
                      <Pencil size={13} /> Edit
                    </button>
                  )}
                  {(party.active ? canDelete : canUpdate) && (
                    <button
                      type="button"
                      className={`record-action-btn ${party.active ? "record-action-deactivate" : "record-action-activate"}`}
                      onClick={() => onToggle(party)}
                    >
                      {party.active ? <UserRoundX size={13} /> : <UserRoundCheck size={13} />}
                      {party.active ? "Deactivate" : "Activate"}
                    </button>
                  )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredParties.length === 0 && (
          <EmptyState
            title={`No ${partyLabel.toLowerCase()} records found`}
            text={`Click Add ${partyLabel} to add a ${partyLabel.toLowerCase()} record.`}
          />
        )}
      </div>
    </section>
  );
}

function PartyTransactionsPage({
  kind,
  transactions,
  search,
  setSearch,
  canCreate,
  canEdit,
  canCancel,
  onNewInvoice,
  onCancelInvoice,
  onEditInvoice,
  onViewInvoice,
}: {
  kind: "sale" | "purchase";
  transactions: Transaction[];
  search: string;
  setSearch: (value: string) => void;
  canCreate: boolean;
  canEdit: boolean;
  canCancel: boolean;
  onNewInvoice: () => void;
  onCancelInvoice: (id: string) => void;
  onEditInvoice: (transaction: Transaction) => void;
  onViewInvoice: (transaction: Transaction) => void;
}) {
  const isSale = kind === "sale";
  const pageTitle = isSale ? "Sales" : "Purchases";
  const txLabel = isSale ? "Sale" : "Purchase";
  const partyLabel = isSale ? "Customer" : "Supplier";

  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState<"" | "Cash" | "Credit">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filteredInvoices = useMemo(
    () =>
      transactions.filter((item) => {
        if (search && !`${item.invoiceNo} ${item.partyName}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        if (invoiceTypeFilter && item.invoiceType !== invoiceTypeFilter) return false;
        const isoDate = item.date.slice(0, 10);
        if (fromDate && isoDate < fromDate) return false;
        if (toDate && isoDate > toDate) return false;
        return true;
      }),
    [fromDate, invoiceTypeFilter, search, toDate, transactions],
  );

  const hasFilters = Boolean(search || invoiceTypeFilter || fromDate || toDate);
  const resetFilters = () => {
    setSearch("");
    setInvoiceTypeFilter("");
    setFromDate("");
    setToDate("");
  };

  return (
    <section className="ag-table-card">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <h1>{pageTitle}</h1>
          <span className="ag-count-pill">{filteredInvoices.length}</span>
        </div>
        <div className="ag-toolbar-actions">
          {canCreate && (
            <button className="button button-primary ag-primary-btn" onClick={onNewInvoice}>
              <Plus size={15} /> Add {txLabel}
            </button>
          )}
        </div>
      </div>

      <div className="ag-filter-bar">
        <label className="ag-filter-field">
          <span>TYPE</span>
          <select
            value={invoiceTypeFilter}
            onChange={(event) => setInvoiceTypeFilter(event.target.value as "" | "Cash" | "Credit")}
          >
            <option value="">All Types</option>
            <option value="Cash">Cash</option>
            <option value="Credit">Credit</option>
          </select>
        </label>
        <label className="ag-filter-field">
          <span>FROM</span>
          <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label className="ag-filter-field">
          <span>TO</span>
          <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </label>
        <div className="ag-filter-search-wrap">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={`Search invoice no. or ${partyLabel.toLowerCase()}...`}
          />
        </div>
        {hasFilters && (
          <button type="button" className="ag-reset-btn" onClick={resetFilters}>
            Reset All
          </button>
        )}
      </div>

      <div className="ag-grid-table">
        <TransactionTable
          transactions={filteredInvoices}
          onCancel={onCancelInvoice}
          onEdit={onEditInvoice}
          onView={onViewInvoice}
          canEdit={canEdit}
          canCancel={canCancel}
          showActions
        />
      </div>
    </section>
  );
}

function TransactionsPage({ transactions, search, setSearch, canCreate, canEdit, canCancel, onNew, onCancel, onEdit, onView }: {
  transactions: Transaction[];
  search: string;
  setSearch: (value: string) => void;
  canCreate: boolean;
  canEdit: boolean;
  canCancel: boolean;
  onNew: (kind: "receipt" | "payment") => void;
  onCancel: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onView: (transaction: Transaction) => void;
}) {
  const [kindFilter, setKindFilter] = useState<"" | "receipt" | "payment">("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const filtered = useMemo(
    () =>
      transactions.filter((item) => {
        if (search && !`${item.invoiceNo} ${item.partyName}`.toLowerCase().includes(search.toLowerCase())) {
          return false;
        }
        if (kindFilter && item.kind !== kindFilter) return false;
        const isoDate = item.date.slice(0, 10);
        if (fromDate && isoDate < fromDate) return false;
        if (toDate && isoDate > toDate) return false;
        return true;
      }),
    [fromDate, kindFilter, search, toDate, transactions],
  );
  const hasFilters = Boolean(search || kindFilter || fromDate || toDate);

  return (
    <section className="ag-table-card">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <h1>Payments</h1>
          <span className="ag-count-pill">{filtered.length}</span>
        </div>
        <div className="ag-toolbar-actions">
          {canCreate && (
            <>
              <button className="button button-outline ag-secondary-btn" onClick={() => onNew("payment")}><Plus size={15} /> Add Supplier Payment</button>
              <button className="button button-primary ag-primary-btn" onClick={() => onNew("receipt")}>
                <Plus size={15} /> Add Customer Receipt
              </button>
            </>
          )}
        </div>
      </div>
      <div className="ag-filter-bar">
        <label className="ag-filter-field">
          <span>TYPE</span>
          <select
            value={kindFilter}
            onChange={(event) => setKindFilter(event.target.value as "" | "receipt" | "payment")}
          >
            <option value="">All Types</option>
            <option value="receipt">Customer Receipt</option>
            <option value="payment">Supplier Payment</option>
          </select>
        </label>
        <label className="ag-filter-field">
          <span>FROM</span>
          <input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} />
        </label>
        <label className="ag-filter-field">
          <span>TO</span>
          <input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} />
        </label>
        <div className="ag-filter-search-wrap">
          <SearchBox value={search} onChange={setSearch} placeholder="Search by receipt/payment no. or party..." />
        </div>
        {hasFilters && (
          <button
            type="button"
            className="ag-reset-btn"
            onClick={() => {
              setSearch("");
              setKindFilter("");
              setFromDate("");
              setToDate("");
            }}
          >
            Reset All
          </button>
        )}
      </div>
      <div className="ag-grid-table">
        <TransactionTable transactions={filtered} onCancel={onCancel} onEdit={onEdit} onView={onView} canEdit={canEdit} canCancel={canCancel} showActions />
      </div>
    </section>
  );
}

function isReportMoneyColumn(header: string) {
  return /balance|amount|sales|received|purchase|paid|debit|credit|outstanding/i.test(header);
}

function isReportNumericColumn(header: string) {
  return isReportMoneyColumn(header) || /qty|weight|cases/i.test(header);
}

function getReportColumnAlign(header: string): "left" | "right" | "center" {
  if (header === "Status") return "center";
  if (isReportNumericColumn(header)) return "right";
  return "left";
}

function formatReportValue(header: string, value: string | number | undefined): string {
  if (value === undefined || value === "") return "—";
  if (typeof value === "number") {
    if (isReportMoneyColumn(header)) return money(value);
    if (/weight/i.test(header)) return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
    return Number(value).toLocaleString("en-IN");
  }
  return String(value);
}

function ReportsPage({ products, parties, canExport }: { products: Product[]; parties: Party[]; canExport: boolean }) {
  const [report, setReport] = useState("stock");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [partyId, setPartyId] = useState("");
  const [productId, setProductId] = useState("");
  const [rows, setRows] = useState<Record<string, string | number>[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState(false);
  const [previewTransaction, setPreviewTransaction] = useState<Transaction | null>(null);
  const [settings, setSettings] = useState<FarmSettings>({
    companyName: "Poultry Farm",
    address: "",
    mobile: "",
    currency: "INR",
    weightUnit: "KG",
    gstMethod: "exclusive",
  });
  const [appliedMeta, setAppliedMeta] = useState<{
    report: string;
    title: string;
    filters: ReportPrintFilter[];
  } | null>(null);

  useEffect(() => {
    let active = true;
    void request<FarmSettings>("/settings")
      .then((loaded) => {
        if (active) setSettings(loaded);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const options = [
    ["stock", "Stock report"],
    ["customer-ledger", "Customer ledger"],
    ["supplier-ledger", "Supplier ledger"],
    ["customer-outstanding", "Customer outstanding"],
    ["supplier-outstanding", "Supplier outstanding"],
    ["sales-register", "Sales register"],
    ["purchase-register", "Purchase register"],
  ];
  const selectedParty = report.startsWith("customer") || report === "sales-register"
    ? parties.filter((party) => party.type === "customer")
    : parties.filter((party) => party.type === "supplier");

  const activeReportTitle = options.find(([value]) => value === report)?.[1] ?? "Report";

  async function generate() {
    setLoading(true);
    setError("");
    try {
      let output: Record<string, string | number>[] = [];
      if (report === "stock") {
        const query = new URLSearchParams();
        if (to) query.set("asOf", to);
        if (from) query.set("from", from);
        if (to) query.set("to", to);
        if (productId) query.set("productId", productId);
        const result = await request<Product[]>(`/reports/stock${query.size ? `?${query}` : ""}`);
        output = result.map((item) => {
          const movement = item as Product & {
            openingQty?: number; purchaseQty?: number; salesQty?: number; closingQty?: number;
            openingWeight?: number; purchaseWeight?: number; salesWeight?: number; closingWeight?: number;
            openingCases?: number; purchaseCases?: number; salesCases?: number; closingCases?: number;
          };
          return {
            Product: item.name,
            Code: item.code,
            ...(from ? {
              "Opening qty": movement.openingQty ?? 0,
              "Purchase qty": movement.purchaseQty ?? 0,
              "Sales qty": movement.salesQty ?? 0,
              "Closing qty": movement.closingQty ?? 0,
              "Opening weight (KG)": movement.openingWeight ?? 0,
              "Purchase weight (KG)": movement.purchaseWeight ?? 0,
              "Sales weight (KG)": movement.salesWeight ?? 0,
              "Closing weight (KG)": movement.closingWeight ?? 0,
              "Opening cases": movement.openingCases ?? 0,
              "Purchase cases": movement.purchaseCases ?? 0,
              "Sales cases": movement.salesCases ?? 0,
              "Closing cases": movement.closingCases ?? 0,
            } : {
              "Qty on hand": item.stockQty,
              "Weight on hand (KG)": item.stockWeight,
              "Cases on hand": item.stockCases,
            }),
            Status: item.active ? "Active" : "Inactive",
          };
        });
      } else if (report.endsWith("ledger")) {
        if (!partyId) throw new Error("Select a party for the ledger.");
        const query = new URLSearchParams();
        if (from) query.set("from", from);
        if (to) query.set("to", to);
        const ledger = await request<{ party: Party; openingBalance: number; closingBalance: number; entries: (Transaction & { debit: number; credit: number; balance: number })[] }>(
          `/reports/ledger/${partyId}${query.size ? `?${query}` : ""}`,
        );
        output = [
          {
            Date: from || "Opening",
            Reference: "Opening balance",
            Type: "",
            Debit: Math.max(0, ledger.openingBalance),
            Credit: Math.max(0, -ledger.openingBalance),
            Balance: ledger.openingBalance,
            __isSummary: 1,
          },
          ...ledger.entries.map((entry) => ({
            Date: new Date(entry.date).toLocaleDateString("en-IN"),
            Reference: entry.invoiceNo,
            Type: entry.kind,
            Debit: entry.debit,
            Credit: entry.credit,
            Balance: entry.balance,
            __transactionId: entry._id,
          })),
          {
            Date: to || "Closing",
            Reference: "Closing balance",
            Type: "",
            Debit: "",
            Credit: "",
            Balance: ledger.closingBalance,
            __isSummary: 1,
          } as unknown as Record<string, string | number>,
        ];
      } else if (report.endsWith("outstanding")) {
        const type = report.startsWith("customer") ? "customer" : "supplier";
        const query = new URLSearchParams();
        if (from) query.set("from", from);
        if (to) query.set("to", to);
        if (partyId) query.set("partyId", partyId);
        const result = await request<{ code: string; name: string; openingBalance: number; openingSide: "Dr" | "Cr"; totalSales: number; totalReceived: number; totalPurchase: number; totalPaid: number; closingBalance: number }[]>(
          `/reports/outstanding/${type}${query.size ? `?${query}` : ""}`,
        );
        output = result.map((item) => ({
          Code: item.code,
          Party: item.name,
          "Opening balance": item.openingBalance,
          "Opening side": item.openingSide,
          [type === "customer" ? "Total sales" : "Total purchase"]: type === "customer" ? item.totalSales : item.totalPurchase,
          [type === "customer" ? "Total received" : "Total paid"]: type === "customer" ? item.totalReceived : item.totalPaid,
          "Closing outstanding": item.closingBalance,
        }));
      } else {
        const kind = report === "sales-register" ? "sale" : "purchase";
        const query = new URLSearchParams({ kind });
        if (from) query.set("from", from);
        if (to) query.set("to", to);
        if (partyId) query.set("partyId", partyId);
        const result = await request<Transaction[]>(`/transactions?${query}`);
        output = result.map((item) => ({
          Date: new Date(item.date).toLocaleDateString("en-IN"),
          "Invoice No.": item.invoiceNo,
          Party: item.partyName,
          "Invoice type": item.invoiceType ?? "",
          "Total qty": item.lines?.reduce((sum, line) => sum + line.qty, 0) ?? 0,
          "Total weight (KG)": item.lines?.reduce((sum, line) => sum + line.weight, 0) ?? 0,
          "Total amount": item.amount,
          __transactionId: item._id,
        }));
      }

      const filters: ReportPrintFilter[] = [
        { label: "From", value: from || "Beginning" },
        { label: report === "stock" ? "As of / To" : "To", value: to || "Latest" },
      ];
      if (report === "stock") {
        const selectedProd = products.find((item) => item._id === productId);
        filters.push({ label: "Product", value: selectedProd ? `${selectedProd.name} (${selectedProd.code})` : "All products" });
      } else {
        const chosenParty = parties.find((item) => item._id === partyId);
        filters.push({
          label: report.startsWith("customer") || report === "sales-register" ? "Customer" : "Supplier",
          value: chosenParty ? `${chosenParty.name} (${chosenParty.code})` : "All parties",
        });
      }

      setRows(output);
      setAppliedMeta({ report, title: activeReportTitle, filters });
      setGenerated(true);
    } catch (reason) {
      setRows([]);
      setAppliedMeta(null);
      setGenerated(false);
      setError(reason instanceof Error ? reason.message : "Could not generate report");
    } finally {
      setLoading(false);
    }
  }

  const columns: ReportPrintColumn[] = useMemo(() => {
    if (!rows.length) return [];
    return Object.keys(rows[0])
      .filter((header) => !header.startsWith("__"))
      .map((header) => ({
        key: header,
        label: header,
        align: getReportColumnAlign(header),
      }));
  }, [rows]);

  const totalsRow: Record<string, string> | undefined = useMemo(() => {
    if (!rows.length || !columns.length) return undefined;
    if (appliedMeta?.report.endsWith("ledger")) return undefined;

    const totals: Record<string, string> = {};
    let hasNumericTotal = false;

    columns.forEach((col, index) => {
      if (index === 0) {
        totals[col.key] = "Total";
        return;
      }
      if (isReportNumericColumn(col.key) && col.key !== "Opening balance") {
        const sum = rows.reduce((acc, row) => {
          const val = row[col.key];
          return typeof val === "number" ? acc + val : acc;
        }, 0);
        totals[col.key] = formatReportValue(col.key, sum);
        hasNumericTotal = true;
      } else {
        totals[col.key] = "";
      }
    });

    return hasNumericTotal ? totals : undefined;
  }, [appliedMeta, columns, rows]);

  function handlePrint() {
    if (!generated || !rows.length || !columns.length) return;
    const printRows: ReportPrintRow[] = rows.map((row) => {
      const cells: Record<string, string> = {};
      for (const col of columns) {
        cells[col.key] = formatReportValue(col.key, row[col.key]);
      }
      return {
        cells,
        isSummary: row.__isSummary === 1,
      };
    });

    printReportDocument({
      title: appliedMeta?.title ?? activeReportTitle,
      company: settings,
      filters: appliedMeta?.filters ?? [],
      columns,
      rows: printRows,
      totals: totalsRow,
    });
  }

  function exportExcel() {
    if (!rows.length) return;
    const headers = Object.keys(rows[0]).filter((header) => !header.startsWith("__"));
    const escapeCell = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [headers, ...rows.map((row) => headers.map((header) => row[header]))]
      .map((line) => line.map(escapeCell).join(","))
      .join("\r\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `featherledger-${report}-${to || new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const emptyReportCopy: Record<string, { title: string; text: string }> = {
    stock: {
      title: "No stock records found",
      text: "No products matched the selected filters. Add a product or clear the product filter.",
    },
    "customer-ledger": {
      title: "No customer ledger records found",
      text: "No ledger entries matched this customer and date range.",
    },
    "supplier-ledger": {
      title: "No supplier ledger records found",
      text: "No ledger entries matched this supplier and date range.",
    },
    "customer-outstanding": {
      title: "No customer outstanding records found",
      text: "There are no customer records matching the selected filters yet.",
    },
    "supplier-outstanding": {
      title: "No supplier outstanding records found",
      text: "There are no supplier records matching the selected filters yet.",
    },
    "sales-register": {
      title: "No sales records found",
      text: "No sales invoices matched the selected date range or customer filter.",
    },
    "purchase-register": {
      title: "No purchase records found",
      text: "No purchase invoices matched the selected date range or supplier filter.",
    },
  };
  const emptyReport = emptyReportCopy[report] ?? {
    title: "No matching records found",
    text: "Try widening the date range or removing a filter.",
  };

  return <>
    <div className="welcome-row report-welcome">
      <div>
        <div className="eyebrow">INSIGHTS &amp; RECORDS</div>
        <h1>Reports</h1>
        <p>Run filtered stock, ledger, outstanding, and transaction reports.</p>
      </div>
    </div>

    <section className="panel report-filter-panel report-filter-card">
      <div className="form-grid report-filter-grid">
        <Field label="Report">
          <select value={report} onChange={(event) => { setReport(event.target.value); setPartyId(""); setProductId(""); setError(""); setRows([]); setAppliedMeta(null); setGenerated(false); }}>
            <optgroup label="Stock & ledgers">{options.slice(0, 3).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup>
            <optgroup label="Outstanding">{options.slice(3, 5).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup>
            <optgroup label="Registers">{options.slice(5).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup>
          </select>
        </Field>
        <Field label="From date (optional)"><input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setError(""); }} /></Field>
        <Field label={report === "stock" ? "As of / to date" : "To date"}><input type="date" value={to} onChange={(event) => { setTo(event.target.value); setError(""); }} /></Field>
        {report === "stock" && <Field label="Product filter"><select value={productId} onChange={(event) => { setProductId(event.target.value); setError(""); }}><option value="">All products</option>{products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}</select></Field>}
        {(report.includes("ledger") || report.includes("outstanding") || report.includes("register")) && <Field label="Party filter"><select value={partyId} onChange={(event) => { setPartyId(event.target.value); setError(""); }}><option value="">{report.includes("ledger") ? "Select a party" : "All parties"}</option>{selectedParty.map((party) => <option value={party._id} key={party._id}>{party.name}</option>)}</select></Field>}
        <div className="report-run"><button className="button button-primary" onClick={() => void generate()} disabled={loading}>{loading ? "Preparing…" : "Generate report"}</button></div>
      </div>
      {error && <div className="modal-error">{error}</div>}
    </section>

    <section className="ag-table-card report-result-card">
      <div className="ag-toolbar-head report-result-head">
        <div className="report-result-title-group">
          <div className="ag-toolbar-left">
            <h2>{appliedMeta?.title ?? activeReportTitle}</h2>
            <span className="ag-count-pill">
              {generated ? `${rows.length} ${rows.length === 1 ? "row" : "rows"}` : "Ready"}
            </span>
          </div>
          {generated && appliedMeta && (
            <div className="report-meta-chips">
              {appliedMeta.filters.map((filterItem) => (
                <span key={filterItem.label} className="report-meta-chip">
                  <strong>{filterItem.label}:</strong> {filterItem.value}
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="ag-toolbar-actions">
          <button
            type="button"
            className="button button-outline ag-secondary-btn"
            onClick={handlePrint}
            disabled={!generated || rows.length === 0}
          >
            <Printer size={14} /> Print
          </button>
          {canExport && (
            <button
              type="button"
              className="button button-outline ag-secondary-btn"
              onClick={exportExcel}
              disabled={!generated || rows.length === 0}
            >
              <Download size={14} /> Excel CSV
            </button>
          )}
        </div>
      </div>

      {!generated ? (
        <EmptyState
          title="No report generated yet"
          text="Choose your report type and optional date or party filters above, then click Generate report."
        />
      ) : rows.length > 0 ? (
        <div className="responsive-table ag-grid-table report-table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((col) => (
                  <th
                    key={col.key}
                    className={
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                          ? "text-center"
                          : undefined
                    }
                  >
                    {col.label.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={index} className={row.__isSummary === 1 ? "report-summary-row" : undefined}>
                  {columns.map((col) => {
                    const value = row[col.key];
                    const alignClass =
                      col.align === "right"
                        ? "text-right num-cell"
                        : col.align === "center"
                          ? "text-center"
                          : undefined;
                    return (
                      <td key={col.key} className={alignClass}>
                        {(col.key === "Reference" || col.key === "Invoice No.") && row.__transactionId ? (
                          <button
                            type="button"
                            className="text-button"
                            onClick={() =>
                              void request<Transaction>(`/transactions/${row.__transactionId}`)
                                .then(setPreviewTransaction)
                                .catch((reason) =>
                                  setError(reason instanceof Error ? reason.message : "Could not load transaction"),
                                )
                            }
                          >
                            {value}
                          </button>
                        ) : col.key === "Status" ? (
                          <StatusPill active={value === "Active"} />
                        ) : (
                          formatReportValue(col.key, value)
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
            {totalsRow && (
              <tfoot>
                <tr className="report-totals-row">
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={
                        col.align === "right"
                          ? "text-right num-cell"
                          : col.align === "center"
                            ? "text-center"
                            : undefined
                      }
                    >
                      {totalsRow[col.key] ?? ""}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <EmptyState title={emptyReport.title} text={emptyReport.text} />
      )}
    </section>
    {previewTransaction && <InvoicePreview transaction={previewTransaction} party={parties.find((party) => party._id === previewTransaction.party)} onClose={() => setPreviewTransaction(null)} />}
  </>;
}

function LoginPage({ onSignIn, error }: { onSignIn: (username: string, password: string) => Promise<void>; error: string }) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setFormError("");
    try {
      await onSignIn(String(form.get("username") ?? ""), String(form.get("password") ?? ""));
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Sign-in failed");
    } finally {
      setSubmitting(false);
    }
  }
  return <main className="login-screen"><form className="login-card" onSubmit={submit} {...sequentialFormProps}><div className="brand-mark login-mark"><Egg size={25} /></div><div className="eyebrow">POULTRY FARM MANAGEMENT</div><h1>Welcome back</h1><p>Sign in to manage your farm workspace.</p><Field label="Username"><input name="username" required autoComplete="username" autoFocus /></Field><Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>{(formError || error) && <div className="modal-error">{formError || error}</div>}<button type="submit" className="button button-primary login-submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button><small>Initial admin credentials are configured in <code>backend/.env</code>.</small></form></main>;
}

function SettingsPage({ user, onOpenUsers }: { user: User; onOpenUsers: () => void }) {
  const [settings, setSettings] = useState<FarmSettings>({ companyName: "", address: "", mobile: "", currency: "INR", weightUnit: "KG", gstMethod: "exclusive" });
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const canReadSettings = can(user, "settings:read");
  const canUpdateSettings = can(user, "settings:update");
  const canRestoreSettings = can(user, "settings:create");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void request<FarmSettings>("/settings")
        .then((loaded) => {
          setSettings(loaded);
          setSettingsLoaded(true);
        })
        .catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load settings"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rawMobile = form.get("mobile");
    const normalizedMobile = normalizeMobileNumber(typeof rawMobile === "string" ? rawMobile : "");
    const mobileError = validateMobileNumber(normalizedMobile);
    if (mobileError) {
      setMessage("");
      setError(mobileError);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await request<FarmSettings>("/settings", {
        method: "PATCH",
        body: JSON.stringify({
          companyName: form.get("companyName"),
          address: form.get("address"),
          mobile: normalizedMobile,
          gstMethod: form.get("gstMethod"),
        }),
      });
      setSettings(saved);
      setMessage("Company settings saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save company settings");
    } finally {
      setBusy(false);
    }
  }

  async function downloadBackup() {
    setBusy(true);
    setError("");
    try {
      const backup = await request<Record<string, unknown>>("/backup");
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `featherledger-backup-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage("Backup downloaded.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create backup");
    } finally {
      setBusy(false);
    }
  }

  async function restoreBackup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("backup");
    if (!(file instanceof File) || file.size === 0) return;
    if (!window.confirm("Restore this backup? Current products, parties, transactions and settings will be replaced.")) return;
    setBusy(true);
    setError("");
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      const result = await request<{ products: number; parties: number; transactions: number }>("/restore", { method: "POST", body: JSON.stringify(parsed) });
      setMessage(`Backup restored: ${result.products} products, ${result.parties} parties, ${result.transactions} transactions.`);
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not restore backup");
    } finally {
      setBusy(false);
    }
  }

  return <><PageHeading eyebrow="FARM CONFIGURATION" title="Settings & backup" subtitle="Configure invoice details and farm data backups." button={canReadSettings ? "Download backup" : ""} onAdd={() => void downloadBackup()} />{message && <div className="success-bar">{message}<button onClick={() => setMessage("")}>Dismiss</button></div>}{error && <div className="alert-bar">{error}</div>}
    <div className="settings-grid"><section className="panel settings-card"><div className="panel-heading"><div><h2>Company details</h2><p>Printed at the top of A6 sales invoices.</p></div></div><form key={`${settings.companyName}-${settings.address}-${settings.mobile}`} onSubmit={saveCompany} className="settings-form" {...sequentialFormProps}><Field label="Business name"><input name="companyName" defaultValue={settings.companyName} required /></Field><Field label="Business mobile"><MobileInput name="mobile" defaultValue={settings.mobile} /></Field><Field label="Business address"><textarea name="address" defaultValue={settings.address} rows={3} /></Field><div className="form-grid"><Field label="Currency"><input value="INR (₹)" readOnly tabIndex={-1} /></Field><Field label="Weight unit"><input value="KG" readOnly tabIndex={-1} /></Field></div><Field label="Sales GST calculation"><select name="gstMethod" value={settings.gstMethod} onChange={(event) => setSettings((current) => ({ ...current, gstMethod: event.target.value as FarmSettings["gstMethod"] }))}><option value="exclusive">Exclusive — add GST to the rate</option><option value="inclusive">Inclusive — GST is included in the rate</option></select></Field><small>Applies to new sales invoices. Existing invoices retain their saved GST method.</small><button type="submit" className="button button-primary" disabled={busy || !canUpdateSettings || !settingsLoaded}>Save settings</button>{!canUpdateSettings && <small>Update permission is required to change farm settings.</small>}</form></section>
      <section className="panel settings-card"><div className="panel-heading"><div><h2>Backup & restore</h2><p>Download a full JSON snapshot or restore a previous backup.</p></div></div><div className="backup-card"><div className="backup-symbol"><Download size={18} /></div><div><strong>Farm data backup</strong><p>Includes products, parties, transactions and company settings.</p></div></div><div className="settings-actions"><button className="button button-outline" disabled={busy || !canReadSettings} onClick={() => void downloadBackup()}>Download JSON backup</button><form onSubmit={restoreBackup} className="restore-form" {...sequentialFormProps}><Field label="Restore from backup file"><input name="backup" type="file" accept=".json,application/json" required /></Field><button type="submit" className="button button-primary" disabled={busy || !canRestoreSettings}>Restore backup</button></form></div>{(!canReadSettings || !canRestoreSettings) && <small>Backup download requires Read access; restore requires Create access.</small>}</section>
      {can(user, "users:read") && (
        <section className="panel settings-card users-card">
          <div className="panel-heading">
            <div>
              <h2>Staff access &amp; RBAC</h2>
              <p>Manage user accounts, assign roles, reset passwords, and review the permission matrix.</p>
            </div>
            <button type="button" className="button button-outline" onClick={onOpenUsers}>
              <Shield size={14} /> Open Users &amp; Roles
            </button>
          </div>
        </section>
      )}
    </div>
  </>;
}

function InvoicePreview({ transaction, party, onClose }: { transaction: Transaction; party?: Party; onClose: () => void }) {
  const [settings, setSettings] = useState<FarmSettings>({ companyName: "Poultry Farm", address: "", mobile: "", currency: "INR", weightUnit: "KG", gstMethod: "exclusive" });
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void request<FarmSettings>("/settings").then(setSettings).catch((reason) => setLoadError(reason instanceof Error ? reason.message : "Could not load invoice settings"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    document.body.classList.add("invoice-print-active");
    const pageStyle = document.createElement("style");
    pageStyle.id = "invoice-a6-page-rule";
    pageStyle.textContent = "@media print { @page { size: 105mm 148mm; margin: 5mm; } }";
    document.head.appendChild(pageStyle);
    return () => {
      document.body.classList.remove("invoice-print-active");
      pageStyle.remove();
    };
  }, []);
  const lines = transaction.lines ?? [];
  const gstTotal = lines.reduce((sum, line) => sum + line.gstAmount, 0);
  const title = transaction.kind === "sale" ? "Sales invoice" : transaction.kind === "purchase" ? "Purchase invoice" : transaction.kind === "receipt" ? "Customer receipt" : "Supplier payment";
  const documentNumberLabel = transaction.kind === "receipt" ? "Receipt no." : transaction.kind === "payment" ? "Payment no." : "Invoice no.";
  const counterpartyLabel = transaction.kind === "purchase" || transaction.kind === "payment" ? "Supplier" : "Customer";
  return <div className="modal-backdrop invoice-backdrop"><div className="invoice-preview-shell"><div className="invoice-toolbar"><strong>{title} · A6 preview</strong><div><button className="button button-outline" onClick={onClose}>Close</button>{transaction.kind === "sale" && <button className="button button-primary" onClick={() => window.print()}><FileText size={14} /> Print A6</button>}</div></div>{loadError && <div className="modal-error">{loadError}</div>}<article className="invoice-print"><header><h2>{settings.companyName}</h2><p>{settings.address}</p><p>{settings.mobile}</p><div className="invoice-title">{title.toUpperCase()}</div></header><div className="invoice-meta"><div><strong>{documentNumberLabel}</strong><span>{transaction.invoiceNo}</span></div><div><strong>Date</strong><span>{new Date(transaction.date).toLocaleDateString("en-IN")}</span></div><div><strong>Payment</strong><span>{transaction.invoiceType ?? (transaction.kind === "receipt" ? "Receipt" : "Payment")}</span></div></div><div className="invoice-party"><div className="invoice-party-heading">{counterpartyLabel} details</div><div className="invoice-party-grid"><div><strong>Name &amp; Code</strong><b>{party?.name?.trim() || transaction.partyName?.trim() || "—"}</b><span>Code: {party?.code || "—"}</span></div><div><strong>Contact</strong><span>Phone: {party?.mobile?.trim() || "—"}</span>{party?.email?.trim() && <span>Email: {party.email.trim()}</span>}</div><div><strong>Address</strong><span>{party?.address?.trim() || "—"}</span></div></div></div>{(transaction.kind === "receipt" || transaction.kind === "payment") && <div className="invoice-payment-details"><div className="invoice-party-heading">Payment details</div><div className="invoice-payment-grid"><div><strong>Payment mode</strong><span>{transaction.paymentMode?.trim() || "—"}</span></div><div><strong>Reason / Reference</strong><span>{transaction.reference?.trim() || "Outstanding"}</span></div></div></div>}{lines.length > 0 && <table><thead><tr><th>Product</th><th>Qty</th><th>Weight</th><th>Rate{transaction.kind === "sale" && transaction.gstMethod === "inclusive" ? " (incl. GST)" : ""}</th><th>GST</th><th>Case</th><th>Taxable amount</th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${line.product}-${index}`}><td>{line.productName}</td><td>{line.qty}</td><td>{line.weight.toFixed(2)}</td><td>{money(line.rate)}</td><td>{line.gst}%</td><td>{line.cases}</td><td>{money(line.amount)}</td></tr>)}</tbody></table>}<div className="invoice-totals">{lines.length > 0 && <><div><span>Taxable amount</span><strong>{money(lines.reduce((sum, line) => sum + line.amount, 0))}</strong></div><div><span>GST</span><strong>{money(gstTotal)}</strong></div><div><span>Freight charges</span><strong>{money(transaction.freight ?? 0)}</strong></div><div><span>Other charges</span><strong>{money(transaction.otherCharges ?? 0)}</strong></div></>}<div className="invoice-net"><span>{lines.length ? "Net total" : "Amount"}</span><strong>{money(transaction.amount)}</strong></div></div><footer>{transaction.kind !== "receipt" && transaction.kind !== "payment" && transaction.paymentMode ? `Payment mode: ${transaction.paymentMode}. ` : ""}{transaction.kind !== "receipt" && transaction.kind !== "payment" && transaction.reference ? `Reference: ${transaction.reference}. ` : ""}Thank you for your business.</footer></article></div></div>;
}

function PageHeading({ eyebrow, title, subtitle, button, onAdd }: { eyebrow: string; title: string; subtitle: string; button: string; onAdd: () => void }) {
  return <div className="welcome-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{button && <button className="button button-primary" onClick={onAdd}><Plus size={16} /> {button}</button>}</div>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="search-box"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />{value && <button type="button" onClick={() => onChange("")} aria-label="Clear search"><X size={14} /></button>}</label>;
}

function TransactionTable({ transactions, onCancel, onEdit, onView, canEdit = false, canCancel = false, showActions = false }: {
  transactions: Transaction[];
  onCancel?: (id: string) => void;
  onEdit?: (transaction: Transaction) => void;
  onView?: (transaction: Transaction) => void;
  canEdit?: boolean;
  canCancel?: boolean;
  showActions?: boolean;
}) {
  const hasCancelled = transactions.some((item) => item.cancelled);
  return (
    <div className="responsive-table ag-grid-table transaction-record-table">
      <table>
        <thead>
          <tr>
            <th>TRANSACTION</th>
            <th>PARTY</th>
            <th>TYPE</th>
            <th>DATE</th>
            <th>AMOUNT</th>
            {hasCancelled && <th>STATUS</th>}
            {showActions && <th>ACTIONS</th>}
          </tr>
        </thead>
        <tbody>
          {transactions.map((item) => {
            const incoming = item.kind === "sale" || item.kind === "receipt";
            const label =
              item.kind === "purchase"
                ? "Purchase"
                : item.kind === "sale"
                  ? "Sale"
                  : item.kind === "receipt"
                    ? "Receipt"
                    : "Payment";
            return (
              <tr key={item._id}>
                <td>
                  <div className="cell-primary">
                    <div className={`transaction-icon ${incoming ? "txn-green" : "txn-blue"}`}>
                      {incoming ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </div>
                    <div><strong>{item.invoiceNo}</strong><small>{label}</small></div>
                  </div>
                </td>
                <td>{item.partyName || "—"}</td>
                <td>
                  <span className={`type-pill ${item.invoiceType === "Credit" ? "type-credit" : ""}`}>
                    {item.invoiceType ?? (item.kind === "receipt" || item.kind === "payment" ? "Payment" : "Cash")}
                  </span>
                </td>
                <td>
                  {new Intl.DateTimeFormat("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  }).format(new Date(item.date))}
                </td>
                <td className="amount-cell">{money(item.amount)}</td>
                {hasCancelled && (
                  <td>
                    {item.cancelled ? (
                      <span className="status-pill status-inactive">Cancelled</span>
                    ) : (
                      <span className="status-pill status-active">Posted</span>
                    )}
                  </td>
                )}
                {showActions && (
                  <td className="action-cell">
                    <div className="record-action-buttons">
                      <button
                        type="button"
                        className="record-action-btn record-action-view"
                        onClick={() => onView?.(item)}
                      >
                        <Eye size={13} /> View
                      </button>
                      {!item.cancelled && canEdit && (
                        <button
                          type="button"
                          className="record-action-btn record-action-edit"
                          onClick={() => onEdit?.(item)}
                        >
                          <Pencil size={13} /> Edit
                        </button>
                      )}
                      {!item.cancelled && canCancel && (
                        <button
                          type="button"
                          className="record-action-btn record-action-cancel"
                          onClick={() => onCancel?.(item._id)}
                        >
                          <Ban size={13} /> Cancel
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {transactions.length === 0 && (
        <EmptyState title="No transactions found" text="Your saved transactions will appear here." />
      )}
    </div>
  );
}

function StatusPill({ active }: { active: boolean }) {
  return <span className={`status-pill ${active ? "status-active" : "status-inactive"}`}><i />{active ? "Active" : "Inactive"}</span>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><FileText size={20} /></div><strong>{title}</strong><p>{text}</p></div>;
}

function Field({ label, children, full = false }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <label className={`field ${full ? "field-full" : ""}`}><span>{label}</span>{children}</label>;
}
