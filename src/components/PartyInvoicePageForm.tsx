"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ClipboardCheck,
  Plus,
  RotateCcw,
  Trash2,
  UserCheck,
  UserPlus,
  Wallet,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  can,
  clearInvoiceSessionDraft,
  createEmptyInvoiceDraft,
  createEmptyInvoiceLine,
  FarmSettings,
  hasMeaningfulInvoiceDraft,
  initials,
  InvoiceLineDraft,
  loadInvoiceSessionDraft,
  money,
  Party,
  PartyInvoiceDraft,
  Product,
  request,
  saveInvoiceSessionDraft,
  Transaction,
  User,
} from "@/lib/farm";
import { getSequentialFormControls, sequentialFormProps } from "@/lib/formNavigation";
import { normalizeMobileNumber, validateMobileNumber } from "@/lib/mobile";
import { MobileInput } from "@/components/MobileInput";
import { NumericInput } from "@/components/NumericInput";

type PartyInvoicePageFormProps = {
  kind: "sale" | "purchase";
  user: User;
  products: Product[];
  parties: Party[];
  transactions: Transaction[];
  editingTransaction: Transaction | null;
  onBack: () => void;
  onPartyCreated: (party: Party) => void;
  onCompleted: (result: { transaction: Transaction; createdParty: Party | null }) => void | Promise<void>;
};

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function getDefaultPartyMode(
  kind: "sale" | "purchase",
  parties: Party[],
  canCreateParty: boolean,
): "existing" | "new" {
  if (!canCreateParty) return "existing";
  if (kind === "sale") return "new";
  return parties.filter((party) => party.active).length === 0 ? "new" : "existing";
}

function buildInitialDraft(
  kind: "sale" | "purchase",
  userId: string,
  parties: Party[],
  canCreateParty: boolean,
  editingTransaction: Transaction | null,
): PartyInvoiceDraft {
  if (editingTransaction) {
    return {
      version: 3,
      sessionId: `edit-${editingTransaction._id}`,
      idempotencyKey: "",
      partyMode: "existing",
      selectedPartyId: editingTransaction.party ?? "",
      createdParty: null,
      newParty: {
        name: "",
        mobile: "",
        address: "",
        openingBalance: 0,
        openingSide: kind === "sale" ? "Dr" : "Cr",
      },
      invoiceNo: editingTransaction.invoiceNo ?? "",
      date: editingTransaction.date.slice(0, 10),
      invoiceType: editingTransaction.invoiceType ?? "Cash",
      freight: editingTransaction.freight ?? 0,
      otherCharges: editingTransaction.otherCharges ?? 0,
      lines: editingTransaction.lines?.length
        ? editingTransaction.lines.map((line, index) => ({
            key: index,
            product: line.product,
            qty: line.qty,
            weight: line.weight,
            rate: line.rate,
            gst: line.gst,
            cases: line.cases,
          }))
        : [createEmptyInvoiceLine(0, kind === "sale" ? 18 : 0)],
      updatedAt: new Date().toISOString(),
    };
  }

  const saved = loadInvoiceSessionDraft(kind, userId);
  if (saved && hasMeaningfulInvoiceDraft(saved)) {
    return saved;
  }

  const defaultMode = getDefaultPartyMode(kind, parties, canCreateParty);
  return createEmptyInvoiceDraft(kind, defaultMode);
}

export function PartyInvoicePageForm({
  kind,
  user,
  products,
  parties,
  transactions,
  editingTransaction,
  onBack,
  onPartyCreated,
  onCompleted,
}: PartyInvoicePageFormProps) {
  const isSale = kind === "sale";
  const partyType = isSale ? "customer" : "supplier";
  const partyLabel = isSale ? "Customer" : "Supplier";
  const txLabel = isSale ? "Sale" : "Purchase";

  const canCreateParty = can(user, isSale ? "customers:create" : "suppliers:create");

  const [draft, setDraft] = useState<PartyInvoiceDraft>(() => {
    const initial = buildInitialDraft(kind, user.id, parties, canCreateParty, editingTransaction);
    if (!canCreateParty && initial.partyMode === "new") {
      initial.partyMode = "existing";
    }
    return initial;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [gstMethod, setGstMethod] = useState<"exclusive" | "inclusive">(
    editingTransaction?.kind === "sale" ? editingTransaction.gstMethod ?? "exclusive" : "exclusive",
  );
  const [gstMethodReady, setGstMethodReady] = useState(!isSale || Boolean(editingTransaction));
  const formRef = useRef<HTMLFormElement>(null);
  const pendingFocusLineKeyRef = useRef<number | null>(null);

  const editing = Boolean(editingTransaction);

  useEffect(() => {
    if (!isSale || editingTransaction) return;
    let active = true;
    void request<FarmSettings>("/settings")
      .then((settings) => {
        if (!active) return;
        if (settings.gstMethod !== "exclusive" && settings.gstMethod !== "inclusive") {
          throw new Error("Sales GST method setting is invalid.");
        }
        setGstMethod(settings.gstMethod);
        setGstMethodReady(true);
      })
      .catch((reason) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load sales GST settings");
      });
    return () => {
      active = false;
    };
  }, [editingTransaction, isSale]);

  useEffect(() => {
    if (pendingFocusLineKeyRef.current === null) return;
    const key = pendingFocusLineKeyRef.current;
    pendingFocusLineKeyRef.current = null;
    const select = formRef.current?.querySelector<HTMLSelectElement>(
      `tr[data-line-key="${key}"] select`,
    );
    select?.focus();
  }, [draft.lines.length]);

  useEffect(() => {
    if (editing) return;
    if (hasMeaningfulInvoiceDraft(draft)) {
      saveInvoiceSessionDraft(kind, user.id, { ...draft, updatedAt: new Date().toISOString() });
    } else {
      clearInvoiceSessionDraft(kind, user.id);
    }
  }, [draft, editing, kind, user.id]);

  const selectableParties = useMemo(
    () =>
      parties.filter(
        (party) =>
          party.active ||
          party._id === editingTransaction?.party ||
          party._id === draft.createdParty?._id ||
          party._id === draft.selectedPartyId,
      ),
    [draft.createdParty?._id, draft.selectedPartyId, editingTransaction?.party, parties],
  );

  const selectedParty = useMemo(() => {
    if (draft.createdParty) return draft.createdParty;
    if (draft.partyMode === "existing" && draft.selectedPartyId) {
      return selectableParties.find((party) => party._id === draft.selectedPartyId) ?? null;
    }
    return null;
  }, [draft.createdParty, draft.partyMode, draft.selectedPartyId, selectableParties]);
  const selectedPartyOutstanding = selectedParty
    ? Math.max(0, isSale ? selectedParty.balance : -selectedParty.balance)
    : 0;
  const selectedPartyAdvance = selectedParty
    ? Math.max(0, isSale ? -selectedParty.balance : selectedParty.balance)
    : 0;

  const totalTypeOutstanding = useMemo(
    () =>
      parties.reduce(
        (sum, party) => sum + Math.max(0, isSale ? party.balance : -party.balance),
        0,
      ),
    [isSale, parties],
  );

  const totals = useMemo(() => {
    let taxable = 0;
    let gst = 0;
    for (const line of draft.lines) {
      const amount = roundMoney((Number(line.weight) || 0) * (Number(line.rate) || 0));
      const gstRate = Number(line.gst) || 0;
      const isInclusiveSale = isSale && gstMethod === "inclusive";
      const taxableAmount = isInclusiveSale
        ? roundMoney(amount / (1 + gstRate / 100))
        : amount;
      const gstAmount = isInclusiveSale
        ? roundMoney(amount - taxableAmount)
        : roundMoney((amount * gstRate) / 100);
      taxable += taxableAmount;
      gst += gstAmount;
    }
    const freight = Number(draft.freight) || 0;
    const otherCharges = Number(draft.otherCharges) || 0;
    return {
      taxable: roundMoney(taxable),
      gst: roundMoney(gst),
      freight: roundMoney(freight),
      otherCharges: roundMoney(otherCharges),
      net: roundMoney(taxable + gst + freight + otherCharges),
    };
  }, [draft.freight, draft.lines, draft.otherCharges, gstMethod, isSale]);

  const stockErrors = useMemo(() => {
    if (!isSale) return [];
    const grouped = new Map<string, { qty: number; weight: number; cases: number }>();
    for (const line of draft.lines) {
      if (!line.product) continue;
      const current = grouped.get(line.product) ?? { qty: 0, weight: 0, cases: 0 };
      current.qty += Number(line.qty) || 0;
      current.weight += Number(line.weight) || 0;
      current.cases += Number(line.cases) || 0;
      grouped.set(line.product, current);
    }

    const previouslySold = new Map<string, { qty: number; weight: number; cases: number }>();
    if (editingTransaction?.kind === "sale") {
      for (const line of editingTransaction.lines ?? []) {
        const current = previouslySold.get(line.product) ?? { qty: 0, weight: 0, cases: 0 };
        current.qty += line.qty;
        current.weight += line.weight;
        current.cases += line.cases;
        previouslySold.set(line.product, current);
      }
    }

    const errors: Array<{
      productId: string;
      name: string;
      qtyMessage: string | null;
      weightMessage: string | null;
      messages: string[];
    }> = [];
    for (const [productId, needed] of grouped.entries()) {
      const product = products.find((item) => item._id === productId);
      if (!product) continue;
      const previous = previouslySold.get(productId) ?? { qty: 0, weight: 0, cases: 0 };
      const availableQty = product.stockQty + previous.qty;
      const availableWeight = product.stockWeight + previous.weight;
      const availableCases = product.stockCases + previous.cases;
      const qtyMessage = needed.qty > availableQty
        ? `Insufficient stock: ${availableQty} qty available, ${needed.qty} entered.`
        : null;
      const weightMessage = needed.weight > availableWeight
        ? `Insufficient stock: ${availableWeight.toFixed(2)} kg available, ${needed.weight.toFixed(2)} kg entered.`
        : null;
      const messages = [
        qtyMessage && `${product.name}: ${qtyMessage}`,
        weightMessage && `${product.name}: ${weightMessage}`,
        needed.cases > availableCases &&
          `${product.name}: Insufficient stock: ${availableCases} cases available, ${needed.cases} entered.`,
      ].filter((message): message is string => Boolean(message));
      if (messages.length > 0) {
        errors.push({ productId, name: product.name, qtyMessage, weightMessage, messages });
      }
    }
    return errors;
  }, [draft.lines, editingTransaction, isSale, products]);

  function updateLine(key: number, patch: Partial<InvoiceLineDraft>) {
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.key === key ? { ...line, ...patch } : line)),
    }));
  }

  function getLastPurchaseRate(productId: string) {
    const purchases = transactions
      .filter((transaction) => transaction.kind === "purchase" && !transaction.cancelled)
      .sort((left, right) => right.date.localeCompare(left.date));
    for (const transaction of purchases) {
      const line = transaction.lines?.find((item) => item.product === productId);
      if (line && line.rate > 0) return line.rate;
    }
    return 0;
  }

  function addLine() {
    setDraft((current) => {
      const nextKey = current.lines.length ? Math.max(...current.lines.map((item) => item.key)) + 1 : 0;
      pendingFocusLineKeyRef.current = nextKey;
      return { ...current, lines: [...current.lines, createEmptyInvoiceLine(nextKey, isSale ? 18 : 0)] };
    });
  }

  function focusFirstHeaderField() {
    window.requestAnimationFrame(() => {
      const form = formRef.current;
      if (!form) return;
      const header = form.querySelector(".drawer-form-header");
      if (!header) return;
      const firstControl = getSequentialFormControls(form).find((el) => header.contains(el));
      firstControl?.focus();
    });
  }

  function removeLine(key: number) {
    setDraft((current) => ({
      ...current,
      lines: current.lines.length > 1 ? current.lines.filter((line) => line.key !== key) : current.lines,
    }));
  }

  function resetDraft() {
    const defaultMode = getDefaultPartyMode(kind, parties, canCreateParty);
    clearInvoiceSessionDraft(kind, user.id);
    setDraft(createEmptyInvoiceDraft(kind, defaultMode));
    setError("");
  }

  function validateForm(): string | null {
    if (!draft.createdParty) {
      if (draft.partyMode === "existing" && !draft.selectedPartyId) {
        return `Select an existing ${partyType} or switch to New ${partyLabel} in the header.`;
      }
      if (draft.partyMode === "new" && !draft.newParty.name.trim()) {
        return `Enter the ${partyType}'s name in the header.`;
      }
      if (draft.partyMode === "new") {
        const mobileError = validateMobileNumber(draft.newParty.mobile);
        if (mobileError) return mobileError;
      }
      if (draft.partyMode === "new" && Number(draft.newParty.openingBalance) < 0) {
        return "Opening balance cannot be negative.";
      }
    }
    if (!isSale && !draft.invoiceNo.trim()) {
      return "Enter the supplier invoice number.";
    }
    if (!draft.date) return "Select an invoice date.";
    if (draft.lines.length === 0) return "Add at least one product row.";
    for (let index = 0; index < draft.lines.length; index++) {
      const line = draft.lines[index];
      if (!line.product) return `Select a product for row ${index + 1}.`;
      if ((Number(line.weight) || 0) <= 0) return `Weight must be greater than zero on row ${index + 1}.`;
      if (
        (Number(line.qty) || 0) < 0 ||
        (Number(line.rate) || 0) < 0 ||
        (Number(line.gst) || 0) < 0 ||
        (Number(line.cases) || 0) < 0
      ) {
        return `Negative values are not allowed on row ${index + 1}.`;
      }
    }
    if (stockErrors.length > 0) return stockErrors[0].messages[0];
    if ((Number(draft.freight) || 0) < 0 || (Number(draft.otherCharges) || 0) < 0) {
      return "Charges cannot be negative.";
    }
    if (totals.net <= 0) return "Grand total must be greater than zero.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    let newlyCreatedParty: Party | null = draft.createdParty;

    try {
      let targetPartyId = draft.selectedPartyId;

      if (!editing && draft.partyMode === "new" && !newlyCreatedParty) {
        const created = await request<Party>("/parties", {
          method: "POST",
          body: JSON.stringify({
            type: partyType,
            name: draft.newParty.name.trim(),
            mobile: normalizeMobileNumber(draft.newParty.mobile),
            address: draft.newParty.address.trim(),
            openingBalance: Number(draft.newParty.openingBalance) || 0,
            openingSide: draft.newParty.openingSide,
          }),
        });
        newlyCreatedParty = created;
        targetPartyId = created._id;
        setDraft((current) => ({
          ...current,
          createdParty: created,
          selectedPartyId: created._id,
        }));
        onPartyCreated(created);
      } else if (newlyCreatedParty) {
        targetPartyId = newlyCreatedParty._id;
      }

      const payload: Record<string, unknown> = {
        kind,
        date: draft.date,
        party: targetPartyId,
        invoiceType: draft.invoiceType,
        freight: Number(draft.freight) || 0,
        otherCharges: Number(draft.otherCharges) || 0,
        ...(isSale ? { gstMethod } : {}),
        ...(isSale ? {} : { invoiceNo: draft.invoiceNo.trim() }),
        lines: draft.lines.map((line) => ({
          product: line.product,
          qty: Number(line.qty) || 0,
          weight: Number(line.weight) || 0,
          rate: Number(line.rate) || 0,
          gst: Number(line.gst) || 0,
          cases: Number(line.cases) || 0,
        })),
        ...(!editing ? { idempotencyKey: draft.idempotencyKey } : {}),
      };

      const saved = await request<Transaction>(
        editingTransaction ? `/transactions/${editingTransaction._id}` : "/transactions",
        {
          method: editingTransaction ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );

      if (!editing) {
        clearInvoiceSessionDraft(kind, user.id);
      }

      await onCompleted({
        transaction: saved,
        createdParty: newlyCreatedParty,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not save ${partyType} and ${kind}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      ref={formRef}
      className="ag-table-card full-sale-form form-shell-wide"
      onSubmit={handleSubmit}
      {...sequentialFormProps}
    >
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack} tabIndex={-1}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>
              {editing
                ? `Edit ${txLabel} · ${editingTransaction?.invoiceNo}`
                : `New ${partyLabel} & ${txLabel}`}
            </h1>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Wallet size={12} />
            {selectedParty ? (
              <span>
                {partyLabel} Outstanding:{" "}
                <strong>{money(selectedPartyOutstanding)}</strong>
                {selectedPartyAdvance > 0 && (
                  <small> · Advance / credit: {money(selectedPartyAdvance)}</small>
                )}
              </span>
            ) : !editing && draft.partyMode === "new" ? (
              <span>
                Opening Outstanding:{" "}
                <strong>
                  {money(Number(draft.newParty.openingBalance) || 0)} {draft.newParty.openingSide}
                </strong>
              </span>
            ) : (
              <span>
                Total {partyLabel} Outstanding: <strong>{money(totalTypeOutstanding)}</strong>
              </span>
            )}
          </span>
          {!editing && hasMeaningfulInvoiceDraft(draft) && (
            <button type="button" className="button button-outline button-small" onClick={resetDraft} tabIndex={-1}>
              <RotateCcw size={12} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* ── HEADER: PARTY DETAILS & INVOICE META ─────────────────────────── */}
      <section className="drawer-form-header">
        <div className="drawer-section-bar">
          <span className="drawer-section-kicker">1. {partyLabel} &amp; Invoice Header</span>
          {!editing && !draft.createdParty && canCreateParty && (
            <div className="inline-mode-switch" role="group" aria-label={`${partyLabel} mode`}>
              <button
                type="button"
                className={`mode-tab ${draft.partyMode === "existing" ? "mode-tab-active" : ""}`}
                tabIndex={-1}
                onClick={() => {
                  setError("");
                  setDraft((current) => ({ ...current, partyMode: "existing" }));
                  focusFirstHeaderField();
                }}
              >
                <UserCheck size={13} /> Existing {partyLabel}
              </button>
              <button
                type="button"
                className={`mode-tab ${draft.partyMode === "new" ? "mode-tab-active" : ""}`}
                tabIndex={-1}
                onClick={() => {
                  setError("");
                  setDraft((current) => ({ ...current, partyMode: "new" }));
                  focusFirstHeaderField();
                }}
              >
                <UserPlus size={13} /> New {partyLabel}
              </button>
            </div>
          )}
        </div>

        {draft.createdParty ? (
          <div className="sale-header-grid">
            <div className={`session-created-card ${isSale ? "field-full" : "field-span-2"}`}>
              <div className="customer-summary-left">
                <div className={`party-avatar ${isSale ? "party-customer" : "party-supplier"}`}>
                  {initials(draft.createdParty.name)}
                </div>
                <div>
                  <strong>{draft.createdParty.name}</strong>
                  <small>
                    {draft.createdParty.code} · Created in this session
                    {draft.createdParty.mobile ? ` · ${draft.createdParty.mobile}` : ""}
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="button button-outline button-small"
                tabIndex={-1}
                onClick={() =>
                  setDraft((current) => ({
                    ...current,
                    createdParty: null,
                    partyMode: "existing",
                    selectedPartyId: "",
                  }))
                }
              >
                Switch {partyLabel}
              </button>
            </div>
            {!isSale && (
              <>
                <label className="field">
                  <span>Supplier Invoice No. *</span>
                  <input
                    value={draft.invoiceNo}
                    onChange={(event) => setDraft((current) => ({ ...current, invoiceNo: event.target.value }))}
                    placeholder="Enter invoice number"
                    required
                    autoFocus
                  />
                </label>
                <label className="field">
                  <span>Invoice Date *</span>
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                    required
                  />
                </label>
              </>
            )}
          </div>
        ) : draft.partyMode === "existing" ? (
          <div className="sale-header-grid">
            <label className={isSale ? "field field-span-2" : "field"}>
              <span>{partyLabel} *</span>
              <select
                value={draft.selectedPartyId}
                onChange={(event) =>
                  setDraft((current) => ({ ...current, selectedPartyId: event.target.value }))
                }
                required
                autoFocus
              >
                <option value="" disabled>
                  — Select {partyType} —
                </option>
                {selectableParties.map((party) => (
                  <option value={party._id} key={party._id}>
                    {party.name} ({party.code})
                    {party.mobile ? ` · ${party.mobile}` : ""}
                  </option>
                ))}
              </select>
            </label>
            {!isSale && (
              <label className="field">
                <span>Supplier Invoice No. *</span>
                <input
                  value={draft.invoiceNo}
                  onChange={(event) => setDraft((current) => ({ ...current, invoiceNo: event.target.value }))}
                  placeholder="Enter invoice number"
                  required
                />
              </label>
            )}
            <label className="field">
              <span>Invoice Date *</span>
              <input
                type="date"
                value={draft.date}
                onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Invoice Type</span>
              <select
                value={draft.invoiceType}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    invoiceType: event.target.value as "Cash" | "Credit",
                  }))
                }
              >
                <option value="Cash">Cash</option>
                <option value="Credit">Credit</option>
              </select>
            </label>
            {selectedParty && (
              <div className="customer-inline-meta field-full">
                <span>
                  Code: <strong>{selectedParty.code}</strong>
                </span>
                <span>
                  Mobile: <strong>{selectedParty.mobile || "—"}</strong>
                </span>
                <span>
                  Address: <strong>{selectedParty.address || "—"}</strong>
                </span>
                <span>
                  Balance:{" "}
                  <strong>
                    {money(Math.abs(selectedParty.balance))} {selectedParty.balance >= 0 ? "Dr" : "Cr"}
                  </strong>
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="sale-header-grid">
            <label className="field">
              <span>{partyLabel} Name *</span>
              <input
                value={draft.newParty.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    newParty: { ...current.newParty, name: event.target.value },
                  }))
                }
                placeholder={`Enter ${partyType} name`}
                required
                autoFocus
              />
            </label>
            <label className="field">
              <span>Mobile Number</span>
              <MobileInput
                value={draft.newParty.mobile}
                onValueChange={(nextMobile) =>
                  setDraft((current) => ({
                    ...current,
                    newParty: { ...current.newParty, mobile: nextMobile },
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Invoice Date *</span>
              <input
                type="date"
                value={draft.date}
                onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))}
                required
              />
            </label>
            <label className="field">
              <span>Invoice Type</span>
              <select
                value={draft.invoiceType}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    invoiceType: event.target.value as "Cash" | "Credit",
                  }))
                }
              >
                <option value="Cash">Cash</option>
                <option value="Credit">Credit</option>
              </select>
            </label>
            {!isSale && (
              <label className="field">
                <span>Supplier Invoice No. *</span>
                <input
                  value={draft.invoiceNo}
                  onChange={(event) => setDraft((current) => ({ ...current, invoiceNo: event.target.value }))}
                  placeholder="Enter invoice number"
                  required
                />
              </label>
            )}
            <label className={isSale ? "field field-span-2" : "field"}>
              <span>Address</span>
              <input
                value={draft.newParty.address}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    newParty: { ...current.newParty, address: event.target.value },
                  }))
                }
                placeholder="Street, city, state"
              />
            </label>
            <label className="field">
              <span>Opening Balance</span>
              <NumericInput
                value={draft.newParty.openingBalance}
                placeholder="0.00"
                onValueChange={(openingBalance) =>
                  setDraft((current) => ({
                    ...current,
                    newParty: {
                      ...current.newParty,
                      openingBalance,
                    },
                  }))
                }
              />
            </label>
            <label className="field">
              <span>Balance Side</span>
              <select
                value={draft.newParty.openingSide}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    newParty: {
                      ...current.newParty,
                      openingSide: event.target.value as "Dr" | "Cr",
                    },
                  }))
                }
              >
                <option value="Dr">Dr — Receivable</option>
                <option value="Cr">Cr — Payable</option>
              </select>
            </label>
          </div>
        )}
      </section>

      {/* ── BODY: PRODUCT ITEMS TABLE ────────────────────────────────────── */}
      <section className="drawer-items-card">
        <div className="drawer-items-header">
          <span className="drawer-section-kicker">
            2. Product Details ({draft.lines.length} {draft.lines.length === 1 ? "item" : "items"})
          </span>
          {isSale && (
            <label className="gst-method-toggle">
              <input
                type="checkbox"
                checked={gstMethod === "inclusive"}
                disabled={!gstMethodReady}
                onChange={(event) => setGstMethod(event.currentTarget.checked ? "inclusive" : "exclusive")}
              />
              <span>
                <strong>Rate includes GST</strong>
                <small>Checked: GST is included in each rate. Unchecked: GST is added to each rate.</small>
              </span>
            </label>
          )}
          <button type="button" className="drawer-add-item-btn" onClick={addLine} tabIndex={-1}>
            <Plus size={13} /> Add Item
          </button>
        </div>

        <div className="drawer-items-scroll">
          <table className="drawer-items-table">
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>QTY</th>
                <th>WEIGHT (KG)</th>
                <th>RATE / KG{isSale && gstMethod === "inclusive" ? " (incl. GST)" : ""}</th>
                <th>GST %</th>
                <th>CASES</th>
                <th className="text-right">AMOUNT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {draft.lines.map((line) => {
                const lineAmount = roundMoney((Number(line.weight) || 0) * (Number(line.rate) || 0));
                const stockError = stockErrors.find((item) => item.productId === line.product);
                const firstLineForProduct = draft.lines.find((item) => item.product === line.product)?.key === line.key;
                return (
                  <tr key={line.key} data-line-key={line.key}>
                    <td>
                      <select
                        value={line.product}
                        onChange={(event) => {
                          const productId = event.target.value;
                          updateLine(line.key, isSale
                            ? { product: productId, rate: getLastPurchaseRate(productId) }
                            : { product: productId, rate: 0 });
                        }}
                        required
                      >
                        <option value="" disabled>
                          Select product
                        </option>
                        {products
                          .filter((product) => product.active || product._id === line.product)
                          .map((product) => (
                            <option value={product._id} key={product._id}>
                              {product.name} ({product.stockWeight.toLocaleString("en-IN")} kg)
                              {product.active ? "" : " (Inactive)"}
                            </option>
                          ))}
                      </select>
                    </td>
                    <td>
                      <NumericInput
                        allowDecimal={false}
                        value={line.qty}
                        placeholder="0"
                        aria-invalid={Boolean(stockError?.qtyMessage)}
                        onValueChange={(qty) => updateLine(line.key, { qty })}
                      />
                      {firstLineForProduct && stockError?.qtyMessage && (
                        <small className="stock-field-error">{stockError.qtyMessage}</small>
                      )}
                    </td>
                    <td>
                      <NumericInput
                        value={line.weight}
                        placeholder="0.00"
                        aria-invalid={Boolean(stockError?.weightMessage)}
                        onValueChange={(weight) => updateLine(line.key, { weight })}
                        required
                      />
                      {firstLineForProduct && stockError?.weightMessage && (
                        <small className="stock-field-error">{stockError.weightMessage}</small>
                      )}
                    </td>
                    <td>
                      <NumericInput
                        value={line.rate}
                        placeholder="0.00"
                        onValueChange={(rate) => updateLine(line.key, { rate })}
                      />
                    </td>
                    <td>
                      <NumericInput
                        value={line.gst}
                        placeholder="0"
                        onValueChange={(gst) => updateLine(line.key, { gst })}
                      />
                    </td>
                    <td>
                      <NumericInput
                        allowDecimal={false}
                        value={line.cases}
                        placeholder="0"
                        onValueChange={(cases) => updateLine(line.key, { cases })}
                      />
                    </td>
                    <td className="amount-cell text-right">{money(lineAmount)}</td>
                    <td className="text-center">
                      {draft.lines.length > 1 && (
                        <button
                          type="button"
                          className="drawer-row-delete"
                          onClick={() => removeLine(line.key)}
                          aria-label="Remove item"
                          tabIndex={-1}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ── CHARGES & WARNINGS ───────────────────────────────────────────── */}
      <section className="drawer-charges-bar">
        <div className="drawer-charges-inputs">
          <label className="field">
            <span>Freight Charges</span>
            <NumericInput
              value={draft.freight}
              placeholder="0.00"
              onValueChange={(freight) => setDraft((current) => ({ ...current, freight }))}
            />
          </label>
          <label className="field">
            <span>Other Charges</span>
            <NumericInput
              value={draft.otherCharges}
              placeholder="0.00"
              onValueChange={(otherCharges) =>
                setDraft((current) => ({ ...current, otherCharges }))
              }
            />
          </label>
        </div>
        {stockErrors.length > 0 && (
          <div className="stock-warning-box">
            <AlertTriangle size={15} />
            <div>
              {stockErrors.flatMap((item) => item.messages).map((message) => (
                <div key={message}>{message}</div>
              ))}
            </div>
          </div>
        )}
        {error && <div className="modal-error">{error}</div>}
      </section>

      {/* ── FOOTER: CALCULATION & ACTIONS ────────────────────────────────── */}
      <footer className="drawer-footer full-sale-footer">
        <div className="drawer-calc-footer">
          <div className="drawer-calc-metrics">
            <span>
              <small>Taxable subtotal</small> <strong>{money(totals.taxable)}</strong>
            </span>
            <span>
              <small>GST</small> <strong>{money(totals.gst)}</strong>
            </span>
            <span>
              <small>Charges</small> <strong>{money(totals.freight + totals.otherCharges)}</strong>
            </span>
            <span className="drawer-grand-total">
              <small>Grand Total</small> <strong>{money(totals.net)}</strong>
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button type="button" className="button button-outline" onClick={onBack} disabled={saving} tabIndex={-1}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={saving || !gstMethodReady || stockErrors.length > 0}>
              <ClipboardCheck size={14} />
              {saving
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : draft.partyMode === "new" && !draft.createdParty
                    ? `Create ${partyLabel} & Save ${txLabel}`
                    : `Save ${txLabel} Invoice`}
            </button>
          </div>
        </div>
      </footer>
    </form>
  );
}
