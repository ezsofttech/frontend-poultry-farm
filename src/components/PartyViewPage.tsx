"use client";

import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Eye, FileText, Pencil, Wallet } from "lucide-react";
import { useMemo } from "react";
import { money, Party, Transaction } from "@/lib/farm";

type PartyViewPageProps = {
  party: Party;
  transactions: Transaction[];
  canUpdate: boolean;
  canDelete: boolean;
  onBack: () => void;
  onEdit: (party: Party) => void;
  onToggle: (party: Party) => void;
  onViewTransaction: (transaction: Transaction) => void;
};

export function PartyViewPage({
  party,
  transactions,
  canUpdate,
  canDelete,
  onBack,
  onEdit,
  onToggle,
  onViewTransaction,
}: PartyViewPageProps) {
  const isCustomer = party.type === "customer";
  const label = isCustomer ? "Customer" : "Supplier";
  const canToggleStatus = party.active ? canDelete : canUpdate;

  const { partyTransactions, totals } = useMemo(() => {
    const matched = transactions.filter((txn) => txn.party === party._id);
    const active = matched.filter((txn) => !txn.cancelled);
    const totalSalesOrPurchases = active
      .filter((txn) => txn.kind === (isCustomer ? "sale" : "purchase"))
      .reduce((sum, txn) => sum + txn.amount, 0);
    const totalReceiptsOrPayments = active
      .filter((txn) => txn.kind === (isCustomer ? "receipt" : "payment"))
      .reduce((sum, txn) => sum + txn.amount, 0);

    return {
      partyTransactions: matched,
      totals: {
        invoiceTotal: totalSalesOrPurchases,
        settlementTotal: totalReceiptsOrPayments,
      },
    };
  }, [isCustomer, party._id, transactions]);

  const openingExplanation = isCustomer
    ? party.openingSide === "Dr"
      ? "Customer owes farm"
      : "Advance / payable"
    : party.openingSide === "Cr"
      ? "Farm owes supplier"
      : "Advance paid to supplier";

  const outstandingSide = party.balance >= 0 ? "Dr" : "Cr";
  const outstandingExplanation =
    party.balance === 0
      ? "Settled"
      : isCustomer
        ? party.balance > 0
          ? "Receivable from customer"
          : "Advance / credit balance"
        : party.balance < 0
          ? "Payable to supplier"
          : "Advance with supplier";

  return (
    <div className="ag-table-card full-sale-form form-shell-medium">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>{party.name}</h1>
          </div>
          <span className={`status-pill ${party.active ? "status-active" : "status-inactive"}`}>
            <i />
            {party.active ? "Active" : "Inactive"}
          </span>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Wallet size={12} />
            <span>
              {label} Code: <strong>{party.code}</strong>
            </span>
          </span>
          {canUpdate && (
            <button type="button" className="button button-primary button-small" onClick={() => onEdit(party)}>
              <Pencil size={13} /> Edit {label}
            </button>
          )}
          {canToggleStatus && (
            <button type="button" className="button button-outline button-small" onClick={() => onToggle(party)}>
              {party.active ? "Deactivate" : "Activate"}
            </button>
          )}
        </div>
      </div>

      <div className="full-form-body">
        <div className="customer-form-sections">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">1. Contact &amp; Identity</span>
                <p className="form-section-sub">
                  Basic {party.type} details, contact number, and billing address.
                </p>
              </div>
            </div>

            <div className="detail-kv-grid">
              <div className="detail-kv-item">
                <span>{label} Name</span>
                <strong>{party.name}</strong>
              </div>
              <div className="detail-kv-item">
                <span>{label} Code</span>
                <strong>{party.code}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Mobile Number</span>
                <strong>{party.mobile || "—"}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Status</span>
                <strong>{party.active ? "Active" : "Inactive"}</strong>
              </div>
              <div className="detail-kv-item detail-kv-full">
                <span>Billing Address</span>
                <strong>{party.address || "—"}</strong>
              </div>
            </div>
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">2. Balance &amp; Account Summary</span>
                <p className="form-section-sub">
                  Opening balance, posted volume, and current outstanding.
                </p>
              </div>
            </div>

            <div className="balance-preview-strip balance-preview-strip-muted">
              <span>Opening balance</span>
              <strong>
                {money(party.openingBalance)} {party.openingSide} <small>({openingExplanation})</small>
              </strong>
            </div>

            <div className="balance-preview-strip">
              <span>Current outstanding</span>
              <strong>
                {money(Math.abs(party.balance))} {outstandingSide} <small>({outstandingExplanation})</small>
              </strong>
            </div>

            <div className="detail-summary-grid">
              <div className="balance-preview-strip balance-preview-strip-muted">
                <span>{isCustomer ? "Total Sales" : "Total Purchases"}</span>
                <strong>{money(totals.invoiceTotal)}</strong>
              </div>
              <div className="balance-preview-strip balance-preview-strip-muted">
                <span>{isCustomer ? "Total Received" : "Total Paid"}</span>
                <strong>{money(totals.settlementTotal)}</strong>
              </div>
            </div>
          </section>
        </div>

        <section className="form-card-section">
          <div className="drawer-section-bar">
            <div>
              <span className="drawer-section-kicker">3. Transaction History</span>
              <p className="form-section-sub">
                Invoices and payment entries recorded for {party.name}.
              </p>
            </div>
            <span className="ag-count-pill">{partyTransactions.length}</span>
          </div>

          {partyTransactions.length > 0 ? (
            <div className="responsive-table ag-grid-table">
              <table>
                <thead>
                  <tr>
                    <th>TRANSACTION</th>
                    <th>TYPE</th>
                    <th>DATE</th>
                    <th>PAYMENT / REF</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {partyTransactions.map((item) => {
                    const incoming = item.kind === "sale" || item.kind === "receipt";
                    const kindLabel =
                      item.kind === "purchase"
                        ? "Purchase"
                        : item.kind === "sale"
                          ? "Sale"
                          : item.kind === "receipt"
                            ? "Receipt"
                            : "Payment";
                    const typeLabel =
                      item.invoiceType ?? (item.kind === "receipt" || item.kind === "payment" ? "Payment" : "Cash");
                    return (
                      <tr key={item._id}>
                        <td>
                          <div className="cell-primary">
                            <div className={`transaction-icon ${incoming ? "txn-green" : "txn-blue"}`}>
                              {incoming ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                            </div>
                            <div>
                              <strong>{item.invoiceNo}</strong>
                              <small>{kindLabel}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`type-pill ${item.invoiceType === "Credit" ? "type-credit" : ""}`}>
                            {typeLabel}
                          </span>
                        </td>
                        <td>
                          {new Intl.DateTimeFormat("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(item.date))}
                        </td>
                        <td>{[item.paymentMode, item.reference].filter(Boolean).join(" · ") || "—"}</td>
                        <td className="amount-cell">{money(item.amount)}</td>
                        <td>
                          {item.cancelled ? (
                            <span className="status-pill status-inactive">Cancelled</span>
                          ) : (
                            <span className="status-pill status-active">Posted</span>
                          )}
                        </td>
                        <td className="action-cell">
                          <button
                            type="button"
                            className="record-action-btn record-action-view"
                            onClick={() => onViewTransaction(item)}
                          >
                            <Eye size={13} /> View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">
                <FileText size={20} />
              </div>
              <strong>No transactions found</strong>
              <p>Invoices and payment records for this {party.type} will appear here.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
