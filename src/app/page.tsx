"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  CreditCard,
  Download,
  Egg,
  FileBarChart,
  FileText,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings2,
  ShoppingBasket,
  ShoppingCart,
  Sprout,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";
const money = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value || 0);

type Product = {
  _id: string;
  code: string;
  name: string;
  active: boolean;
  stockQty: number;
  stockWeight: number;
  stockCases: number;
};
type Party = {
  _id: string;
  code: string;
  type: "customer" | "supplier";
  name: string;
  mobile: string;
  address: string;
  openingBalance: number;
  openingSide: "Dr" | "Cr";
  balance: number;
  active: boolean;
};
type Transaction = {
  _id: string;
  kind: "purchase" | "sale" | "receipt" | "payment";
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
type TransactionLine = {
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
type FarmSettings = {
  companyName: string;
  address: string;
  mobile: string;
  currency: string;
  weightUnit: string;
  gstMethod: string;
};
type Dashboard = {
  todayPurchase: number;
  todaySales: number;
  customerOutstanding: number;
  supplierOutstanding: number;
  productCount: number;
  stockWeight: number;
  recentTransactions: Transaction[];
};
type User = { id: string; username: string; role: "admin" | "operator" };
type Section =
  | "overview"
  | "products"
  | "customers"
  | "suppliers"
  | "purchase"
  | "sales"
  | "payments"
  | "reports"
  | "settings";

const navigation: { label: string; icon: typeof LayoutDashboard; section: Section }[] = [
  { label: "Overview", icon: LayoutDashboard, section: "overview" },
  { label: "Products & stock", icon: Boxes, section: "products" },
  { label: "Customers", icon: Users, section: "customers" },
  { label: "Suppliers", icon: Sprout, section: "suppliers" },
  { label: "Purchases", icon: ShoppingBasket, section: "purchase" },
  { label: "Sales", icon: ShoppingCart, section: "sales" },
  { label: "Payments", icon: Wallet, section: "payments" },
  { label: "Reports", icon: FileBarChart, section: "reports" },
  { label: "Settings & backup", icon: Settings2, section: "settings" },
];

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? window.localStorage.getItem("featherledger-token") : null;
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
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

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function Home() {
  const [section, setSection] = useState<Section>("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [parties, setParties] = useState<Party[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [sessionReady, setSessionReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [todayLabel, setTodayLabel] = useState("");
  const [todayISO, setTodayISO] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"purchase" | "sale" | "receipt" | "payment" | "product" | "customer" | "supplier" | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingParty, setEditingParty] = useState<Party | null>(null);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [previewTransaction, setPreviewTransaction] = useState<Transaction | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [summary, stock, people, activity] = await Promise.all([
        request<Dashboard>("/dashboard"),
        request<Product[]>("/products"),
        request<Party[]>("/parties"),
        request<Transaction[]>("/transactions?includeCancelled=true"),
      ]);
      setDashboard(summary);
      setProducts(stock);
      setParties(people);
      setTransactions(activity);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not load farm data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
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
          void refresh();
        })
        .catch(() => {
          setUser(null);
          setSessionReady(true);
          setLoading(false);
        });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  useEffect(() => {
    const expire = () => {
      setUser(null);
      setError("Your session expired. Please sign in again.");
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
    await refresh();
  }

  function signOut() {
    window.localStorage.removeItem("featherledger-token");
    window.localStorage.removeItem("featherledger-user");
    setUser(null);
  }

  const customers = parties.filter((party) => party.type === "customer");
  const suppliers = parties.filter((party) => party.type === "supplier");
  const activeTransactions = transactions.filter((transaction) => !transaction.cancelled);
  const pageTitle = navigation.find((item) => item.section === section)?.label ?? "Overview";
  const searchedProducts = products.filter((item) => `${item.name} ${item.code}`.toLowerCase().includes(search.toLowerCase()));
  const sectionTransactions = useMemo(() => {
    if (section === "purchase") return transactions.filter((item) => item.kind === "purchase");
    if (section === "sales") return transactions.filter((item) => item.kind === "sale");
    if (section === "payments") return transactions.filter((item) => item.kind === "receipt" || item.kind === "payment");
    return transactions;
  }, [section, transactions]);

  if (!sessionReady) return <div className="loading-screen"><div className="brand-mark"><Egg size={23} /></div><strong>FeatherLedger</strong><span>Checking your session…</span></div>;
  if (!user) return <LoginPage onSignIn={signIn} error={error} />;

  function openSection(next: Section) {
    setSection(next);
    setSearch("");
    setMobileNav(false);
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get("name")?.toString().trim();
    if (!name) return;
    await request(editingProduct ? `/products/${editingProduct._id}` : "/products", {
      method: editingProduct ? "PATCH" : "POST",
      body: JSON.stringify({ name }),
    });
    setModal(null);
    setEditingProduct(null);
    await refresh();
  }

  async function saveParty(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const type = editingParty?.type ?? (modal === "customer" ? "customer" : "supplier");
    const payload = {
      ...(editingParty ? {} : { type }),
        name: form.get("name"),
        mobile: form.get("mobile"),
        address: form.get("address"),
        openingBalance: Number(form.get("openingBalance") || 0),
        openingSide: form.get("openingSide"),
    };
    await request(editingParty ? `/parties/${editingParty._id}` : "/parties", {
      method: editingParty ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
    setModal(null);
    setEditingParty(null);
    await refresh();
  }

  async function saveTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const kind = modal;
    if (!kind || kind === "product" || kind === "customer" || kind === "supplier") return;
    const partyId = form.get("party")?.toString();
    const payload: Record<string, unknown> = {
      kind,
      date: form.get("date"),
      party: partyId,
      ...(!editingTransaction ? { idempotencyKey: crypto.randomUUID() } : {}),
    };
    if (kind === "purchase" || kind === "sale") {
      const rowIds = String(form.get("rowIndices") ?? "0").split(",").filter(Boolean);
      const lines = rowIds.map((rowId) => {
        const get = (field: string) => form.get(`${field}-${rowId}`);
        return {
          product: get("product"),
          qty: Number(get("qty") || 0),
          weight: Number(get("weight") || 0),
          rate: Number(get("rate") || 0),
          gst: Number(get("gst") || 0),
          cases: Number(get("cases") || 0),
        };
      });
      payload.invoiceType = form.get("invoiceType");
      payload.lines = lines;
      payload.freight = Number(form.get("freight") || 0);
      payload.otherCharges = Number(form.get("otherCharges") || 0);
      if (kind === "purchase") payload.invoiceNo = form.get("invoiceNo");
    } else {
      payload.amount = Number(form.get("amount") || 0);
      payload.paymentMode = form.get("paymentMode");
      payload.reference = form.get("reference");
    }
    const saved = await request<{ warnings?: string[] }>(
      editingTransaction ? `/transactions/${editingTransaction._id}` : "/transactions",
      { method: editingTransaction ? "PATCH" : "POST", body: JSON.stringify(payload) },
    );
    setModal(null);
    setEditingTransaction(null);
    await refresh();
    if (saved.warnings?.length) setError(saved.warnings.join(" "));
  }

  async function editTransaction(transaction: Transaction) {
    try {
      const full = await request<Transaction>(`/transactions/${transaction._id}`);
      setEditingTransaction(full);
      setModal(full.kind);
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

  function closeEntryModal() {
    setModal(null);
    setEditingProduct(null);
    setEditingParty(null);
    setEditingTransaction(null);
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
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Egg size={23} strokeWidth={2.2} /></div>
          <div><strong>Feather<span>Ledger</span></strong><small>FARM MANAGEMENT</small></div>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="farm-switcher">
          <div className="farm-avatar"><Sprout size={18} /></div>
          <div className="farm-switcher-copy"><strong>Greenfield Poultry</strong><small>Farm workspace</small></div>
          <ChevronDown size={16} className="muted-icon" />
        </div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="side-nav">
          {navigation.map(({ label, icon: Icon, section: target }) => (
            <button key={target} className={`nav-item ${section === target ? "nav-active" : ""}`} onClick={() => openSection(target)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {target === "products" && <span className="nav-count">{products.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-icon"><CircleHelp size={18} /></div><strong>Need a hand?</strong><p>Get help managing your farm.</p><button>Visit help center <ArrowUpRight size={14} /></button></div>
          <div className="profile-row"><div className="profile-avatar">{initials(user.username)}</div><div className="profile-copy"><strong>{user.username}</strong><small>{user.role === "admin" ? "Farm owner" : "Operator"}</small></div><button className="logout-button" onClick={signOut}>Sign out</button></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20} /></button><div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{pageTitle}</strong></div></div>
          <div className="topbar-actions"><div className="top-date"><Clock3 size={15} /> <span>{todayLabel}</span></div><div className="top-avatar">{initials(user.username)}</div></div>
        </header>

        <div className="page-content">
          {error && <div className="alert-bar"><span>{error}</span><button onClick={() => setError("")}>Dismiss</button></div>}
          {section === "overview" && <DashboardPage dashboard={dashboard} transactions={activeTransactions} products={products} todayISO={todayISO} onNavigate={openSection} onNew={(kind) => setModal(kind)} loading={loading} />}
          {section === "products" && <ProductsPage products={searchedProducts} search={search} setSearch={setSearch} onAdd={() => { setEditingProduct(null); setModal("product"); }} onEdit={(product) => { setEditingProduct(product); setModal("product"); }} onToggle={toggleProduct} />}
          {(section === "customers" || section === "suppliers") && <PartiesPage type={section === "customers" ? "customer" : "supplier"} parties={section === "customers" ? customers : suppliers} search={search} setSearch={setSearch} onAdd={() => { setEditingParty(null); setModal(section === "customers" ? "customer" : "supplier"); }} onEdit={(party) => { setEditingParty(party); setModal(party.type); }} onToggle={toggleParty} />}
          {(section === "purchase" || section === "sales" || section === "payments") && <TransactionsPage section={section} transactions={sectionTransactions} search={search} setSearch={setSearch} onNew={(kind) => { setEditingTransaction(null); setModal(kind); }} onCancel={cancelTransaction} onEdit={editTransaction} onView={viewTransaction} />}
          {section === "reports" && <ReportsPage products={products} parties={parties} />}
          {section === "settings" && <SettingsPage user={user} />}
        </div>
      </main>
      {modal && <EntryModal key={`${modal}-${editingProduct?._id ?? editingParty?._id ?? editingTransaction?._id ?? "new"}`} kind={modal} products={products} customers={customers} suppliers={suppliers} editingProduct={editingProduct} editingParty={editingParty} editingTransaction={editingTransaction} onClose={closeEntryModal} onSave={modal === "product" ? saveProduct : modal === "customer" || modal === "supplier" ? saveParty : saveTransaction} />}
      {previewTransaction && <InvoicePreview transaction={previewTransaction} party={parties.find((party) => party._id === previewTransaction.party)} onClose={() => setPreviewTransaction(null)} />}
    </div>
  );
}

function DashboardPage({ dashboard, transactions, products, todayISO, onNavigate, onNew, loading }: {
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
        <div><div className="eyebrow"><span className="status-dot" /> FARM AT A GLANCE</div><h1>Good morning, Admin <span className="wave">✦</span></h1><p>Here&apos;s what&apos;s happening on your farm today.</p></div>
        <div className="welcome-actions"><button className="button button-outline" onClick={() => onNew("purchase")}><Plus size={16} /> New purchase</button><button className="button button-primary" onClick={() => onNew("sale")}><Plus size={16} /> Create sale</button></div>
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

function ProductsPage({ products, search, setSearch, onAdd, onEdit, onToggle }: {
  products: Product[];
  search: string;
  setSearch: (value: string) => void;
  onAdd: () => void;
  onEdit: (product: Product) => void;
  onToggle: (product: Product) => void;
}) {
  return <><PageHeading eyebrow="INVENTORY" title="Products & stock" subtitle="Manage your products and keep an eye on available stock." button="Add product" onAdd={onAdd} /><section className="panel table-panel"><div className="table-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search products..." /><span className="result-count">{products.length} products</span></div><div className="responsive-table"><table><thead><tr><th>PRODUCT</th><th>STATUS</th><th>QTY</th><th>WEIGHT</th><th>CASES</th><th>STOCK LEVEL</th><th /></tr></thead><tbody>{products.map((product) => <tr key={product._id}><td><div className="cell-primary"><div className="product-avatar"><Egg size={16} /></div><div><strong>{product.name}</strong><small>{product.code}</small></div></div></td><td><StatusPill active={product.active} /></td><td>{product.stockQty.toLocaleString("en-IN")}</td><td><strong>{product.stockWeight.toLocaleString("en-IN")} kg</strong></td><td>{product.stockCases.toLocaleString("en-IN")}</td><td><div className="stock-meter"><span style={{ width: `${Math.min(100, Math.max(4, product.stockWeight))}%` }} className={product.stockWeight < 50 ? "meter-low" : ""} /></div></td><td><button className="table-action" onClick={() => onEdit(product)}>Edit</button><button className="table-action" onClick={() => onToggle(product)}>{product.active ? "Deactivate" : "Activate"}</button></td></tr>)}</tbody></table></div>{products.length === 0 && <EmptyState title="No products yet" text="Add a product to start tracking purchases, sales, and stock." />}</section></>;
}

function PartiesPage({ type, parties, search, setSearch, onAdd, onEdit, onToggle }: {
  type: "customer" | "supplier";
  parties: Party[];
  search: string;
  setSearch: (value: string) => void;
  onAdd: () => void;
  onEdit: (party: Party) => void;
  onToggle: (party: Party) => void;
}) {
  const filtered = parties.filter((party) => `${party.name} ${party.code} ${party.mobile}`.toLowerCase().includes(search.toLowerCase()));
  const customer = type === "customer";
  return <><PageHeading eyebrow={customer ? "RELATIONSHIPS" : "SUPPLIERS"} title={customer ? "Customers" : "Suppliers"} subtitle={customer ? "Keep customer details and receivables in one place." : "Manage your suppliers, purchase history, and payables."} button={customer ? "Add customer" : "Add supplier"} onAdd={onAdd} /><section className="panel table-panel"><div className="table-toolbar"><SearchBox value={search} onChange={setSearch} placeholder={`Search ${customer ? "customers" : "suppliers"}...`} /><span className="result-count">{filtered.length} {customer ? "customers" : "suppliers"}</span></div><div className="responsive-table"><table><thead><tr><th>NAME</th><th>CONTACT</th><th>OPENING BALANCE</th><th>OUTSTANDING</th><th>STATUS</th><th /></tr></thead><tbody>{filtered.map((party) => <tr key={party._id}><td><div className="cell-primary"><div className={`party-avatar ${customer ? "party-customer" : "party-supplier"}`}>{initials(party.name)}</div><div><strong>{party.name}</strong><small>{party.code}</small></div></div></td><td>{party.mobile || "—"}</td><td>{money(party.openingBalance)} <span className="muted-text">{party.openingSide}</span></td><td><strong>{money(Math.abs(party.balance))}</strong> <span className="muted-text">{party.balance >= 0 ? "Dr" : "Cr"}</span></td><td><StatusPill active={party.active} /></td><td><button className="table-action" onClick={() => onEdit(party)}>Edit</button><button className="table-action" onClick={() => onToggle(party)}>{party.active ? "Deactivate" : "Activate"}</button></td></tr>)}</tbody></table></div>{filtered.length === 0 && <EmptyState title={`No ${customer ? "customers" : "suppliers"} yet`} text="Add a party to record transactions and track balances." />}</section></>;
}

function TransactionsPage({ section, transactions, search, setSearch, onNew, onCancel, onEdit, onView }: {
  section: "purchase" | "sales" | "payments";
  transactions: Transaction[];
  search: string;
  setSearch: (value: string) => void;
  onNew: (kind: "purchase" | "sale" | "receipt" | "payment") => void;
  onCancel: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onView: (transaction: Transaction) => void;
}) {
  const purchase = section === "purchase";
  const sales = section === "sales";
  const title = purchase ? "Purchases" : sales ? "Sales" : "Payments";
  const filtered = transactions.filter((item) => `${item.invoiceNo} ${item.partyName}`.toLowerCase().includes(search.toLowerCase()));
  return <><div className="welcome-row"><div><div className="eyebrow">{purchase ? "PURCHASING" : sales ? "SALES" : "CASH & BANK"}</div><h1>{title}</h1><p>{purchase ? "Record supplier purchases and update your stock." : sales ? "Create sales invoices and follow every customer order." : "Record customer receipts and supplier payments."}</p></div><div className="welcome-actions">{section === "payments" && <button className="button button-outline" onClick={() => onNew("payment")}><Plus size={16} /> Supplier payment</button>}<button className="button button-primary" onClick={() => onNew(purchase ? "purchase" : sales ? "sale" : "receipt")}><Plus size={16} /> {purchase ? "New purchase" : sales ? "Create sale" : "Customer receipt"}</button></div></div><section className="panel table-panel"><div className="table-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search by invoice or party..." /><span className="result-count">{filtered.length} records</span></div><TransactionTable transactions={filtered} onCancel={onCancel} onEdit={onEdit} onView={onView} showActions /></section></>;
}

function ReportsPage({ products, parties }: { products: Product[]; parties: Party[] }) {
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
          { Date: from || "Opening", Reference: "Opening balance", Debit: Math.max(0, ledger.openingBalance), Credit: Math.max(0, -ledger.openingBalance), Balance: ledger.openingBalance },
          ...ledger.entries.map((entry) => ({
            Date: new Date(entry.date).toLocaleDateString("en-IN"),
            Reference: entry.invoiceNo,
            Type: entry.kind,
            Debit: entry.debit,
            Credit: entry.credit,
            Balance: entry.balance,
            __transactionId: entry._id,
          })),
          { Date: to || "Closing", Reference: "Closing balance", Debit: "", Credit: "", Balance: ledger.closingBalance } as unknown as Record<string, string | number>,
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
      setRows(output);
      setGenerated(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not generate report");
    } finally {
      setLoading(false);
    }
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

  return <><div className="welcome-row report-welcome"><div><div className="eyebrow">INSIGHTS & RECORDS</div><h1>Reports</h1><p>Run filtered stock, ledger, outstanding, and transaction reports.</p></div></div>
    <section className="panel report-filter-panel"><div className="form-grid report-filter-grid">
      <Field label="Report"><select value={report} onChange={(event) => { setReport(event.target.value); setPartyId(""); setProductId(""); setGenerated(false); }}><optgroup label="Stock & ledgers">{options.slice(0, 3).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup><optgroup label="Outstanding">{options.slice(3, 5).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup><optgroup label="Registers">{options.slice(5).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</optgroup></select></Field>
      <Field label="From date (optional)"><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
      <Field label={report === "stock" ? "As of / to date" : "To date"}><input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></Field>
      {report === "stock" && <Field label="Product filter"><select value={productId} onChange={(event) => setProductId(event.target.value)}><option value="">All products</option>{products.map((product) => <option key={product._id} value={product._id}>{product.name}</option>)}</select></Field>}
      {(report.includes("ledger") || report.includes("outstanding") || report.includes("register")) && <Field label="Party filter"><select value={partyId} onChange={(event) => setPartyId(event.target.value)}><option value="">{report.includes("ledger") ? "Select a party" : "All parties"}</option>{selectedParty.map((party) => <option value={party._id} key={party._id}>{party.name}</option>)}</select></Field>}
      <div className="report-run"><button className="button button-primary" onClick={() => void generate()} disabled={loading}>{loading ? "Preparing…" : "Generate report"}</button></div>
    </div>{error && <div className="modal-error">{error}</div>}</section>
    <section className="panel table-panel report-result-panel"><div className="panel-heading"><div><h2>{options.find(([value]) => value === report)?.[1]}</h2><p>{generated ? `${rows.length} rows` : "Choose filters and generate your report."}</p></div><div className="welcome-actions"><button className="button button-outline button-small" onClick={() => window.print()} disabled={!generated}><FileText size={14} /> Print</button><button className="button button-outline button-small" onClick={exportExcel} disabled={!generated || rows.length === 0}><Download size={14} /> Excel CSV</button></div></div>
      {generated && rows.length > 0 ? <div className="responsive-table"><table><thead><tr>{Object.keys(rows[0]).filter((header) => !header.startsWith("__")).map((header) => <th key={header}>{header.toUpperCase()}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index}>{Object.entries(row).filter(([header]) => !header.startsWith("__")).map(([header, value]) => <td key={header}>{(header === "Reference" || header === "Invoice No.") && row.__transactionId ? <button className="text-button" onClick={() => void request<Transaction>(`/transactions/${row.__transactionId}`).then(setPreviewTransaction).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load transaction"))}>{value}</button> : typeof value === "number" && /balance|amount|sales|received|purchase|paid|debit|credit|outstanding/i.test(header) ? money(value) : value}</td>)}</tr>)}</tbody></table></div> : generated ? <EmptyState title="No matching records" text="Try widening the date range or removing a filter." /> : null}
    </section>{previewTransaction && <InvoicePreview transaction={previewTransaction} party={parties.find((party) => party._id === previewTransaction.party)} onClose={() => setPreviewTransaction(null)} />}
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
  return <main className="login-screen"><form className="login-card" onSubmit={submit}><div className="brand-mark login-mark"><Egg size={25} /></div><div className="eyebrow">POULTRY FARM MANAGEMENT</div><h1>Welcome back</h1><p>Sign in to manage your farm workspace.</p><Field label="Username"><input name="username" required autoComplete="username" autoFocus /></Field><Field label="Password"><input name="password" type="password" required autoComplete="current-password" /></Field>{(formError || error) && <div className="modal-error">{formError || error}</div>}<button className="button button-primary login-submit" disabled={submitting}>{submitting ? "Signing in…" : "Sign in"}</button><small>Initial admin credentials are configured in <code>backend/.env</code>.</small></form></main>;
}

function SettingsPage({ user }: { user: User }) {
  const [settings, setSettings] = useState<FarmSettings>({ companyName: "", address: "", mobile: "", currency: "INR", weightUnit: "KG", gstMethod: "exclusive" });
  const [users, setUsers] = useState<(User & { active: boolean })[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void request<FarmSettings>("/settings").then(setSettings).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load settings"));
      if (user.role === "admin") void request<(User & { active: boolean })[]>("/auth/users").then(setUsers).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not load users"));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [user.role]);

  async function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const saved = await request<FarmSettings>("/settings", {
        method: "PATCH",
        body: JSON.stringify({ companyName: form.get("companyName"), address: form.get("address"), mobile: form.get("mobile") }),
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

  async function addUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    try {
      await request("/auth/users", { method: "POST", body: JSON.stringify({ username: form.get("username"), password: form.get("password"), role: form.get("role") }) });
      setUsers(await request<(User & { active: boolean })[]>("/auth/users"));
      formElement.reset();
      setMessage("User created.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create user");
    }
  }

  async function toggleUser(item: User & { active: boolean }) {
    try {
      await request(`/auth/users/${item.id}`, { method: "PATCH", body: JSON.stringify({ active: !item.active }) });
      setUsers(await request<(User & { active: boolean })[]>("/auth/users"));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update user");
    }
  }

  return <><PageHeading eyebrow="FARM CONFIGURATION" title="Settings & backup" subtitle="Configure invoice details, access, and farm data backups." button="Download backup" onAdd={() => void downloadBackup()} />{message && <div className="success-bar">{message}<button onClick={() => setMessage("")}>Dismiss</button></div>}{error && <div className="alert-bar">{error}</div>}
    <div className="settings-grid"><section className="panel settings-card"><div className="panel-heading"><div><h2>Company details</h2><p>Printed at the top of A6 sales invoices.</p></div></div><form key={`${settings.companyName}-${settings.address}-${settings.mobile}`} onSubmit={saveCompany} className="settings-form"><Field label="Business name"><input name="companyName" defaultValue={settings.companyName} required /></Field><Field label="Business mobile"><input name="mobile" defaultValue={settings.mobile} /></Field><Field label="Business address"><textarea name="address" defaultValue={settings.address} rows={3} /></Field><div className="form-grid"><Field label="Currency"><input value="INR (₹)" readOnly /></Field><Field label="Weight unit"><input value="KG" readOnly /></Field></div><button className="button button-primary" disabled={busy || user.role !== "admin"}>Save company details</button>{user.role !== "admin" && <small>Only administrators can change farm settings.</small>}</form></section>
      <section className="panel settings-card"><div className="panel-heading"><div><h2>Backup & restore</h2><p>Download a full JSON snapshot or restore a previous backup.</p></div></div><div className="backup-card"><div className="backup-symbol"><Download size={18} /></div><div><strong>Farm data backup</strong><p>Includes products, parties, transactions and company settings.</p></div></div><div className="settings-actions"><button className="button button-outline" disabled={busy || user.role !== "admin"} onClick={() => void downloadBackup()}>Download JSON backup</button><form onSubmit={restoreBackup} className="restore-form"><Field label="Restore from backup file"><input name="backup" type="file" accept=".json,application/json" required /></Field><button className="button button-primary" disabled={busy || user.role !== "admin"}>Restore backup</button></form></div>{user.role !== "admin" && <small>Backup and restore require administrator access.</small>}</section>
      <section className="panel settings-card users-card"><div className="panel-heading"><div><h2>User access</h2><p>Role-based access for farm staff.</p></div></div>{user.role === "admin" ? <><form className="add-user-form" onSubmit={addUser}><Field label="Username"><input name="username" required minLength={3} /></Field><Field label="Temporary password"><input name="password" type="password" required minLength={10} /></Field><Field label="Role"><select name="role"><option value="operator">Operator</option><option value="admin">Admin</option></select></Field><button className="button button-primary">Add user</button></form><div className="user-list">{users.map((item) => <div className="user-row" key={item.id}><div className="party-avatar">{initials(item.username)}</div><div><strong>{item.username}</strong><small>{item.role}</small></div><StatusPill active={item.active} /><button className="table-action" disabled={item.id === user.id} onClick={() => void toggleUser(item)}>{item.id === user.id ? "You" : item.active ? "Deactivate" : "Activate"}</button></div>)}</div></> : <p className="muted-text">Administrator access is required to manage users.</p>}</section>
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
  const lines = transaction.lines ?? [];
  const gstTotal = lines.reduce((sum, line) => sum + line.gstAmount, 0);
  const title = transaction.kind === "sale" ? "Sales invoice" : transaction.kind === "purchase" ? "Purchase invoice" : transaction.kind === "receipt" ? "Customer receipt" : "Supplier payment";
  const counterpartyLabel = transaction.kind === "purchase" || transaction.kind === "payment" ? "Supplier" : "Customer";
  return <div className="modal-backdrop invoice-backdrop"><div className="invoice-preview-shell"><div className="invoice-toolbar"><strong>{title} · A6 preview</strong><div><button className="button button-outline" onClick={onClose}>Close</button>{transaction.kind === "sale" && <button className="button button-primary" onClick={() => window.print()}><FileText size={14} /> Print A6</button>}</div></div>{loadError && <div className="modal-error">{loadError}</div>}<article className="invoice-print"><header><h2>{settings.companyName}</h2><p>{settings.address}</p><p>{settings.mobile}</p><div className="invoice-title">{title.toUpperCase()}</div></header><div className="invoice-meta"><div><strong>Invoice no.</strong><span>{transaction.invoiceNo}</span></div><div><strong>Date</strong><span>{new Date(transaction.date).toLocaleDateString("en-IN")}</span></div><div><strong>Payment</strong><span>{transaction.invoiceType ?? (transaction.kind === "receipt" ? "Receipt" : "Payment")}</span></div></div><div className="invoice-party"><strong>{counterpartyLabel}</strong><b>{party?.name ?? transaction.partyName ?? "—"}</b><span>{party?.address ?? ""}</span><span>{party?.mobile ?? ""}</span></div>{lines.length > 0 && <table><thead><tr><th>Product</th><th>Qty</th><th>Weight</th><th>Rate</th><th>GST</th><th>Case</th><th>Amount</th></tr></thead><tbody>{lines.map((line, index) => <tr key={`${line.product}-${index}`}><td>{line.productName}</td><td>{line.qty}</td><td>{line.weight.toFixed(2)}</td><td>{money(line.rate)}</td><td>{line.gst}%</td><td>{line.cases}</td><td>{money(line.amount)}</td></tr>)}</tbody></table>}<div className="invoice-totals">{lines.length > 0 && <><div><span>Taxable amount</span><strong>{money(lines.reduce((sum, line) => sum + line.amount, 0))}</strong></div><div><span>GST</span><strong>{money(gstTotal)}</strong></div><div><span>Freight charges</span><strong>{money(transaction.freight ?? 0)}</strong></div><div><span>Other charges</span><strong>{money(transaction.otherCharges ?? 0)}</strong></div></>}<div className="invoice-net"><span>{lines.length ? "Net total" : "Amount"}</span><strong>{money(transaction.amount)}</strong></div></div><footer>{transaction.paymentMode ? `Payment mode: ${transaction.paymentMode}. ` : ""}{transaction.reference ? `Reference: ${transaction.reference}. ` : ""}Thank you for your business.</footer></article></div></div>;
}

function PageHeading({ eyebrow, title, subtitle, button, onAdd }: { eyebrow: string; title: string; subtitle: string; button: string; onAdd: () => void }) {
  return <div className="welcome-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div><button className="button button-primary" onClick={onAdd}><Plus size={16} /> {button}</button></div>;
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return <label className="search-box"><Search size={16} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />{value && <button type="button" onClick={() => onChange("")} aria-label="Clear search"><X size={14} /></button>}</label>;
}

function TransactionTable({ transactions, onCancel, onEdit, onView, showActions = false }: {
  transactions: Transaction[];
  onCancel?: (id: string) => void;
  onEdit?: (transaction: Transaction) => void;
  onView?: (transaction: Transaction) => void;
  showActions?: boolean;
}) {
  const hasCancelled = transactions.some((item) => item.cancelled);
  return <div className="responsive-table"><table><thead><tr><th>TRANSACTION</th><th>PARTY</th><th>TYPE</th><th>DATE</th><th>AMOUNT</th>{hasCancelled && <th>STATUS</th>}{showActions && <th />}</tr></thead><tbody>{transactions.map((item) => {
    const incoming = item.kind === "sale" || item.kind === "receipt";
    const label = item.kind === "purchase" ? "Purchase" : item.kind === "sale" ? "Sale" : item.kind === "receipt" ? "Receipt" : "Payment";
    return <tr key={item._id}><td><div className="cell-primary"><div className={`transaction-icon ${incoming ? "txn-green" : "txn-blue"}`}>{incoming ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}</div><div><strong>{item.invoiceNo}</strong><small>{label}</small></div></div></td><td>{item.partyName || "—"}</td><td><span className={`type-pill ${item.invoiceType === "Credit" ? "type-credit" : ""}`}>{item.invoiceType ?? (item.kind === "receipt" || item.kind === "payment" ? "Payment" : "Cash")}</span></td><td>{new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(item.date))}</td><td className="amount-cell">{money(item.amount)}</td>{hasCancelled && <td>{item.cancelled ? <span className="status-pill status-inactive">Cancelled</span> : <span className="status-pill status-active">Posted</span>}</td>}{showActions && <td className="action-cell"><button className="table-action" onClick={() => onView?.(item)}>View</button>{!item.cancelled && <><button className="table-action" onClick={() => onEdit?.(item)}>Edit</button><button className="table-action danger-action" onClick={() => onCancel?.(item._id)}>Cancel</button></>}</td>}</tr>;
  })}</tbody></table>{transactions.length === 0 && <EmptyState title="No transactions found" text="Your saved transactions will appear here." />}</div>;
}

function StatusPill({ active }: { active: boolean }) {
  return <span className={`status-pill ${active ? "status-active" : "status-inactive"}`}><i />{active ? "Active" : "Inactive"}</span>;
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return <div className="empty-state"><div className="empty-icon"><FileText size={20} /></div><strong>{title}</strong><p>{text}</p></div>;
}

function EntryModal({ kind, products, customers, suppliers, editingProduct, editingParty, editingTransaction, onClose, onSave }: {
  kind: "purchase" | "sale" | "receipt" | "payment" | "product" | "customer" | "supplier";
  products: Product[];
  customers: Party[];
  suppliers: Party[];
  editingProduct: Product | null;
  editingParty: Party | null;
  editingTransaction: Transaction | null;
  onClose: () => void;
  onSave: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
}) {
  const [rows, setRows] = useState(() => editingTransaction?.lines?.map((_, index) => index) ?? [0]);
  const productEntry = kind === "product";
  const partyEntry = kind === "customer" || kind === "supplier";
  const invoice = kind === "purchase" || kind === "sale";
  const editing = Boolean(editingProduct || editingParty || editingTransaction);
  const heading = productEntry ? `${editing ? "Edit" : "Add"} product` : partyEntry ? `${editing ? "Edit" : "Add"} ${kind}` : kind === "purchase" ? `${editing ? "Edit" : "New"} purchase` : kind === "sale" ? `${editing ? "Edit" : "Create"} sale` : kind === "receipt" ? `${editing ? "Edit" : "Record"} customer receipt` : `${editing ? "Edit" : "Record"} supplier payment`;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSaveError("");
    try {
      await onSave(event);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : "Could not save this entry");
    } finally {
      setSaving(false);
    }
  }
  const partyOptions = (kind === "sale" || kind === "receipt" ? customers : suppliers)
    .filter((party) => party.active || party._id === editingTransaction?.party);

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><form className={`entry-modal ${invoice ? "invoice-modal" : ""}`} onSubmit={submit}><div className="modal-heading"><div><div className="eyebrow">{productEntry ? "PRODUCT MASTER" : partyEntry ? "PARTY MASTER" : "FARM TRANSACTION"}</div><h2>{heading}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    {productEntry && <div className="form-grid"><Field label="Product name"><input name="name" required placeholder="e.g. Broiler chicken" defaultValue={editingProduct?.name ?? ""} autoFocus /></Field></div>}
    {partyEntry && <div className="form-grid"><Field label="Name"><input name="name" required placeholder={`Enter ${kind} name`} defaultValue={editingParty?.name ?? ""} autoFocus /></Field><Field label="Mobile number"><input name="mobile" placeholder="+91 00000 00000" defaultValue={editingParty?.mobile ?? ""} /></Field><Field label="Address" full><input name="address" placeholder="Street, city, state" defaultValue={editingParty?.address ?? ""} /></Field><Field label="Opening balance"><input name="openingBalance" type="number" min="0" step="0.01" defaultValue={editingParty?.openingBalance ?? 0} /></Field><Field label="Balance side"><select name="openingSide" defaultValue={editingParty?.openingSide ?? (kind === "customer" ? "Dr" : "Cr")}><option value="Dr">Dr — Receivable</option><option value="Cr">Cr — Payable</option></select></Field></div>}
    {invoice && <>
      <div className="form-grid"><Field label="Date"><input name="date" type="date" defaultValue={editingTransaction?.date.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} required /></Field><Field label={kind === "purchase" ? "Supplier" : "Customer"}><select name="party" required defaultValue={editingTransaction?.party ?? ""}><option value="" disabled>Select {kind === "purchase" ? "supplier" : "customer"}</option>{partyOptions.map((party) => <option value={party._id} key={party._id}>{party.name}</option>)}</select></Field><Field label="Invoice type"><select name="invoiceType" defaultValue={editingTransaction?.invoiceType ?? "Cash"}><option>Cash</option><option>Credit</option></select></Field>{kind === "purchase" && <Field label="Supplier invoice no."><input name="invoiceNo" required placeholder="Enter invoice number" defaultValue={editingTransaction?.invoiceNo ?? ""} /></Field>}</div>
      <div className="modal-section-label"><strong>Items</strong><span>Amount is calculated using weight × rate</span></div>
      {rows.map((row, index) => {
        const line = editingTransaction?.lines?.[index];
        return <div className="item-input-row" key={row}><Field label="Product"><select name={`product-${index}`} required defaultValue={line?.product ?? ""}><option value="" disabled>Select product</option>{products.filter((product) => product.active || product._id === line?.product).map((product) => <option value={product._id} key={product._id}>{product.name}{product.active ? "" : " (Inactive)"}</option>)}</select></Field><Field label="Qty"><input name={`qty-${index}`} type="number" min="0" step="1" defaultValue={line?.qty ?? 1} required /></Field><Field label="Weight (kg)"><input name={`weight-${index}`} type="number" min="0.01" step="0.01" defaultValue={line?.weight ?? 1} required /></Field><Field label="Rate / kg"><input name={`rate-${index}`} type="number" min="0" step="0.01" defaultValue={line?.rate ?? 0} required /></Field><Field label="GST %"><input name={`gst-${index}`} type="number" min="0" step="0.01" defaultValue={line?.gst ?? 0} /></Field><Field label="Cases"><input name={`cases-${index}`} type="number" min="0" step="1" defaultValue={line?.cases ?? 0} /></Field>{rows.length > 1 && <button type="button" className="remove-row" onClick={() => setRows((current) => current.filter((value) => value !== row))} aria-label="Remove item"><X size={16} /></button>}</div>;
      })}
      <input type="hidden" name="rowIndices" value={rows.join(",")} /><button type="button" className="add-line-button" onClick={() => setRows((current) => [...current, Math.max(...current) + 1])}><Plus size={14} /> Add another item</button>
      <div className="form-grid charges-grid"><Field label="Freight charges"><input name="freight" type="number" min="0" step="0.01" defaultValue={editingTransaction?.freight ?? 0} /></Field><Field label="Other charges"><input name="otherCharges" type="number" min="0" step="0.01" defaultValue={editingTransaction?.otherCharges ?? 0} /></Field></div>
    </>}
    {!invoice && !productEntry && !partyEntry && <div className="form-grid"><Field label="Date"><input name="date" type="date" defaultValue={editingTransaction?.date.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} required /></Field><Field label={kind === "receipt" ? "Customer" : "Supplier"}><select name="party" required defaultValue={editingTransaction?.party ?? ""}><option value="" disabled>Select {kind === "receipt" ? "customer" : "supplier"}</option>{partyOptions.map((party) => <option value={party._id} key={party._id}>{party.name}</option>)}</select></Field><Field label="Amount"><input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00" defaultValue={editingTransaction?.amount ?? ""} /></Field><Field label="Payment mode"><select name="paymentMode" defaultValue={editingTransaction?.paymentMode || "Cash"}><option>Cash</option><option>Bank transfer</option><option>UPI</option><option>Cheque</option></select></Field><Field label="Reference / remarks" full><input name="reference" placeholder="Optional reference" defaultValue={editingTransaction?.reference ?? ""} /></Field></div>}
    {saveError && <div className="modal-error">{saveError}</div>}<div className="modal-footer"><button type="button" className="button button-outline" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary" disabled={saving}>{saving ? "Saving..." : editing ? "Save changes" : productEntry ? "Save product" : partyEntry ? `Save ${kind}` : invoice ? "Save invoice" : "Save payment"}</button></div>
  </form></div>;
}

function Field({ label, children, full = false }: { label: string; children: React.ReactNode; full?: boolean }) {
  return <label className={`field ${full ? "field-full" : ""}`}><span>{label}</span>{children}</label>;
}
