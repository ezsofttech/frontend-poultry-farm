"use client";

import { ArrowLeft, ClipboardCheck, Wallet } from "lucide-react";
import { FormEvent, useState } from "react";
import { money, Party, request } from "@/lib/farm";
import { sequentialFormProps } from "@/lib/formNavigation";
import { normalizeMobileNumber, validateMobileNumber } from "@/lib/mobile";
import { MobileInput } from "@/components/MobileInput";
import { NumericInput } from "@/components/NumericInput";

type PartyPageFormProps = {
  partyType: "customer" | "supplier";
  editingParty: Party | null;
  onBack: () => void;
  onSaved: (party: Party) => void | Promise<void>;
};

export function PartyPageForm({ partyType, editingParty, onBack, onSaved }: PartyPageFormProps) {
  const isCustomer = partyType === "customer";
  const label = isCustomer ? "Customer" : "Supplier";

  const [name, setName] = useState(editingParty?.name ?? "");
  const [mobile, setMobile] = useState(editingParty?.mobile ?? "");
  const [address, setAddress] = useState(editingParty?.address ?? "");
  const [openingBalance, setOpeningBalance] = useState<number>(editingParty?.openingBalance ?? 0);
  const openingSide = editingParty?.openingSide ?? (isCustomer ? "Dr" : "Cr");
  const openingSideLabel =
    openingSide === "Dr"
      ? isCustomer ? "Dr — Customer owes farm" : "Dr — Advance paid to supplier"
      : isCustomer ? "Cr — Customer advance / credit" : "Cr — Farm owes supplier";
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const editing = Boolean(editingParty);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError(`${label} name is required.`);
      return;
    }
    const normalizedMobile = normalizeMobileNumber(mobile);
    const mobileError = validateMobileNumber(normalizedMobile);
    if (mobileError) {
      setError(mobileError);
      return;
    }
    if (Number(openingBalance) < 0) {
      setError("Opening balance cannot be negative.");
      return;
    }

    setSaving(true);
    try {
      const saved = await request<Party>(editingParty ? `/parties/${editingParty._id}` : "/parties", {
        method: editingParty ? "PATCH" : "POST",
        body: JSON.stringify({
          ...(editingParty ? {} : { type: partyType }),
          name: name.trim(),
          mobile: normalizedMobile,
          address: address.trim(),
          openingBalance: Number(openingBalance) || 0,
          openingSide,
        }),
      });
      await onSaved(saved);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not save ${partyType}`);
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
            <h1>{editing ? `Edit ${label} · ${editingParty?.name}` : `New ${label}`}</h1>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Wallet size={12} />
            {editing && editingParty ? (
              <span>
                {label} Outstanding:{" "}
                <strong>
                  {money(Math.abs(editingParty.balance))} {editingParty.balance >= 0 ? "Dr" : "Cr"}
                </strong>
              </span>
            ) : (
              <span>
                Opening Outstanding:{" "}
                <strong>
                  {money(Number(openingBalance) || 0)} {openingSide}
                </strong>
              </span>
            )}
          </span>
        </div>
      </div>

      <div className="full-form-body">
        <div className="customer-form-sections">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">1. Contact &amp; Identity</span>
                <p className="form-section-sub">
                  Basic {partyType} name, mobile number, and billing address.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field">
                <span>{label} Name *</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={`Enter ${partyType} name`}
                  required
                  autoFocus
                />
              </label>
              <label className="field">
                <span>Mobile Number</span>
                <MobileInput
                  value={mobile}
                  onValueChange={setMobile}
                />
              </label>
              <label className="field field-full">
                <span>Billing Address</span>
                <input
                  value={address}
                  onChange={(event) => setAddress(event.target.value)}
                  placeholder="Street, city, state"
                />
              </label>
            </div>
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">2. Opening Ledger Balance</span>
                <p className="form-section-sub">
                  Enter any balance carried over from before using this system.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field">
                <span>Opening Balance</span>
                <NumericInput
                  value={openingBalance}
                  placeholder="0.00"
                  onValueChange={(val) => setOpeningBalance(val)}
                />
              </label>
              <label className="field">
                <span>Balance Side</span>
                <select value={openingSide} disabled>
                  <option value={openingSide}>{openingSideLabel}</option>
                </select>
              </label>
            </div>

            <div className="balance-preview-strip">
              <span>Opening balance preview</span>
              <strong>
                {money(Number(openingBalance) || 0)} {openingSide}{" "}
                <small>
                  (
                  {isCustomer
                    ? openingSide === "Dr"
                      ? "Customer owes farm"
                      : "Advance / payable"
                    : openingSide === "Cr"
                      ? "Farm owes supplier"
                      : "Advance paid to supplier"}
                  )
                </small>
              </strong>
            </div>
          </section>
        </div>

        {error && <div className="modal-error">{error}</div>}
      </div>

      <footer className="drawer-footer full-sale-footer">
        <div className="drawer-calc-footer">
          <div className="drawer-calc-metrics">
            <span>
              <small>{label}:</small> <strong>{name.trim() || "—"}</strong>
            </span>
            <span className="drawer-grand-total">
              <small>Opening:</small>{" "}
              <strong>
                {money(Number(openingBalance) || 0)} {openingSide}
              </strong>
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button type="button" className="button button-outline" onClick={onBack} disabled={saving} tabIndex={-1}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <ClipboardCheck size={14} />
              {saving ? "Saving..." : editing ? "Save Changes" : `Save ${label}`}
            </button>
          </div>
        </div>
      </footer>
    </form>
  );
}
