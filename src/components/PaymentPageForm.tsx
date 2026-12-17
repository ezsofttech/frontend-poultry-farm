"use client";

import { ArrowLeft, ClipboardCheck, Wallet } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { money, Party, request, Transaction } from "@/lib/farm";
import { sequentialFormProps } from "@/lib/formNavigation";
import { NumericInput } from "@/components/NumericInput";

export type PaymentPrefill = {
  partyId: string;
  date: string;
  amount: number;
  reference: string;
  invoiceNo?: string;
  invoiceType?: "Cash" | "Credit";
};

type PaymentPageFormProps = {
  kind: "receipt" | "payment";
  parties: Party[];
  editingTransaction: Transaction | null;
  prefill?: PaymentPrefill | null;
  onBack: () => void;
  onSaved: (transaction: Transaction) => void | Promise<void>;
};

export function PaymentPageForm({
  kind,
  parties,
  editingTransaction,
  prefill = null,
  onBack,
  onSaved,
}: PaymentPageFormProps) {
  const isReceipt = kind === "receipt";
  const partyLabel = isReceipt ? "Customer" : "Supplier";
  const editing = Boolean(editingTransaction);
  const cashInvoiceMinimum = !editing && prefill?.invoiceType === "Cash" ? prefill.amount : 0;

  const [date, setDate] = useState(
    editingTransaction?.date.slice(0, 10) ??
      prefill?.date ??
      new Date().toISOString().slice(0, 10),
  );
  const [partyId, setPartyId] = useState(editingTransaction?.party ?? prefill?.partyId ?? "");
  const [amount, setAmount] = useState<string>(
    editingTransaction?.amount !== undefined
      ? String(editingTransaction.amount)
      : prefill?.amount !== undefined
        ? String(prefill.amount)
        : "",
  );
  const [paymentMode, setPaymentMode] = useState(editingTransaction?.paymentMode || "Cash");
  const [reference, setReference] = useState(
    editingTransaction?.reference || prefill?.reference || "Outstanding",
  );
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : `pay-${Date.now()}`,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const partyOptions = useMemo(
    () => parties.filter((party) => party.active || party._id === editingTransaction?.party),
    [editingTransaction?.party, parties],
  );

  const selectedParty = useMemo(
    () => partyOptions.find((party) => party._id === partyId) ?? null,
    [partyId, partyOptions],
  );
  const selectedPartyOutstanding = selectedParty
    ? Math.max(0, isReceipt ? selectedParty.balance : -selectedParty.balance)
    : 0;
  const selectedPartyAdvance = selectedParty
    ? Math.max(0, isReceipt ? -selectedParty.balance : selectedParty.balance)
    : 0;

  const totalTypeOutstanding = useMemo(
    () =>
      parties.reduce(
        (sum, party) => sum + Math.max(0, isReceipt ? party.balance : -party.balance),
        0,
      ),
    [isReceipt, parties],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!date) {
      setError("Date is required.");
      return;
    }
    if (!partyId) {
      setError(`Select a ${partyLabel.toLowerCase()}.`);
      return;
    }
    const numericAmount = Number(amount || 0);
    if (numericAmount <= 0) {
      setError("Amount must be greater than zero.");
      return;
    }
    if (cashInvoiceMinimum > 0 && numericAmount < cashInvoiceMinimum) {
      setError(`Amount cannot be less than the cash invoice amount of ${money(cashInvoiceMinimum)}.`);
      return;
    }

    setSaving(true);
    try {
      const saved = await request<Transaction>(
        editingTransaction ? `/transactions/${editingTransaction._id}` : "/transactions",
        {
          method: editingTransaction ? "PATCH" : "POST",
          body: JSON.stringify({
            kind,
            date,
            party: partyId,
            amount: numericAmount,
            paymentMode,
            reference: reference.trim(),
            invoiceType: editingTransaction?.invoiceType ?? prefill?.invoiceType,
            ...(!editingTransaction ? { idempotencyKey } : {}),
          }),
        },
      );
      await onSaved(saved);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save payment");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="ag-table-card full-sale-form form-shell-medium" onSubmit={handleSubmit} {...sequentialFormProps}>
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack} tabIndex={-1}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>
              {editing
                ? `Edit ${isReceipt ? "Customer Receipt" : "Supplier Payment"} · ${editingTransaction?.invoiceNo}`
                : isReceipt
                  ? "New Customer Receipt"
                  : "New Supplier Payment"}
            </h1>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          {!editing && prefill?.invoiceNo && (
            <span className="session-pill">
              <span>
                {prefill.invoiceType === "Credit" ? "Outstanding · Invoice no.:" : "Invoice no.:"}{" "}
                <strong>{prefill.invoiceNo}</strong>
                {prefill.invoiceType ? ` · ${prefill.invoiceType}` : ""}
              </span>
            </span>
          )}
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
            ) : (
              <span>
                Total {partyLabel} Outstanding: <strong>{money(totalTypeOutstanding)}</strong>
              </span>
            )}
          </span>
        </div>
      </div>

      <div className="full-form-body">
        <div className="customer-form-sections payment-form-sections">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">1. {partyLabel} &amp; Date</span>
                <p className="form-section-sub">
                  Select the {partyLabel.toLowerCase()}, entry date, and payment mode.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field field-full">
                <span>{partyLabel} *</span>
                <select value={partyId} onChange={(event) => setPartyId(event.target.value)} required autoFocus>
                  <option value="" disabled>
                    — Select {partyLabel.toLowerCase()} —
                  </option>
                  {partyOptions.map((party) => (
                    <option value={party._id} key={party._id}>
                      {party.name} ({party.code})
                      {party.mobile ? ` · ${party.mobile}` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Date *</span>
                <input
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>Payment Mode</span>
                <select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="Bank transfer">Bank transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </label>
            </div>

            {selectedParty ? (
              <div className="balance-preview-strip">
                <span>Current outstanding</span>
                <strong>{money(selectedPartyOutstanding)}</strong>
                {selectedPartyAdvance > 0 && (
                  <small>Advance / credit: {money(selectedPartyAdvance)}</small>
                )}
              </div>
            ) : (
              <div className="balance-preview-strip balance-preview-strip-muted">
                <span>Current outstanding</span>
                <strong>Select a {partyLabel.toLowerCase()} to view</strong>
              </div>
            )}
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">2. Amount &amp; Reference</span>
                <p className="form-section-sub">
                  Enter the {isReceipt ? "received" : "paid"} amount and optional reference or remarks.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field">
                <span>Amount (₹) *</span>
                <NumericInput
                  value={amount}
                  onValueChange={(_, raw) => setAmount(raw)}
                  placeholder="0.00"
                  required
                />
                {cashInvoiceMinimum > 0 && (
                  <small>Minimum for this cash invoice: {money(cashInvoiceMinimum)}</small>
                )}
              </label>
              <label className="field">
                <span>Reference / Remarks</span>
                <input
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="UPI ref, cheque no., or notes"
                />
              </label>
            </div>

            <div className="balance-preview-strip">
              <span>{isReceipt ? "Receipt total" : "Payment total"}</span>
              <strong>{money(Number(amount) || 0)}</strong>
            </div>
          </section>
        </div>

        {error && <div className="modal-error">{error}</div>}
      </div>

      <footer className="drawer-footer full-sale-footer">
        <div className="drawer-calc-footer">
          <div className="drawer-calc-metrics">
            <span>
              <small>{partyLabel}:</small> <strong>{selectedParty?.name ?? "—"}</strong>
            </span>
            <span>
              <small>Mode:</small> <strong>{paymentMode}</strong>
            </span>
            <span className="drawer-grand-total">
              <small>Amount:</small> <strong>{money(Number(amount) || 0)}</strong>
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button type="button" className="button button-outline" onClick={onBack} disabled={saving} tabIndex={-1}>
              {!editing && prefill ? "Skip Payment" : "Cancel"}
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <ClipboardCheck size={14} />
              {saving ? "Saving..." : editing ? "Save Changes" : isReceipt ? "Save Receipt" : "Save Payment"}
            </button>
          </div>
        </div>
      </footer>
    </form>
  );
}
