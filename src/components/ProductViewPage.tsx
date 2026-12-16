"use client";

import { ArrowDownLeft, ArrowLeft, ArrowUpRight, Egg, Eye, FileText, Pencil } from "lucide-react";
import { useMemo } from "react";
import { money, Product, Transaction } from "@/lib/farm";

type ProductViewPageProps = {
  product: Product;
  transactions: Transaction[];
  canUpdate: boolean;
  canDelete: boolean;
  onBack: () => void;
  onEdit: (product: Product) => void;
  onToggle: (product: Product) => void;
  onViewTransaction: (transaction: Transaction) => void;
};

type ProductMovementRow = {
  transaction: Transaction;
  qty: number;
  weight: number;
  cases: number;
  rate: number;
  amount: number;
};

export function ProductViewPage({
  product,
  transactions,
  canUpdate,
  canDelete,
  onBack,
  onEdit,
  onToggle,
  onViewTransaction,
}: ProductViewPageProps) {
  const canToggleStatus = product.active ? canDelete : canUpdate;
  const lowStock = product.stockWeight < 50;

  const { rows, totals } = useMemo(() => {
    const matched: ProductMovementRow[] = [];
    const summary = {
      purchaseQty: 0,
      purchaseWeight: 0,
      purchaseCases: 0,
      purchaseAmount: 0,
      salesQty: 0,
      salesWeight: 0,
      salesCases: 0,
      salesAmount: 0,
    };

    for (const txn of transactions) {
      if (txn.kind !== "purchase" && txn.kind !== "sale") continue;
      const lines = (txn.lines ?? []).filter((line) => line.product === product._id);
      if (lines.length === 0) continue;

      const qty = lines.reduce((sum, line) => sum + line.qty, 0);
      const weight = lines.reduce((sum, line) => sum + line.weight, 0);
      const cases = lines.reduce((sum, line) => sum + line.cases, 0);
      const amount = lines.reduce((sum, line) => sum + line.amount + line.gstAmount, 0);
      const avgRate = weight > 0 ? lines.reduce((sum, line) => sum + line.amount, 0) / weight : lines[0].rate;

      matched.push({
        transaction: txn,
        qty,
        weight,
        cases,
        rate: avgRate,
        amount,
      });

      if (!txn.cancelled) {
        if (txn.kind === "purchase") {
          summary.purchaseQty += qty;
          summary.purchaseWeight += weight;
          summary.purchaseCases += cases;
          summary.purchaseAmount += amount;
        } else {
          summary.salesQty += qty;
          summary.salesWeight += weight;
          summary.salesCases += cases;
          summary.salesAmount += amount;
        }
      }
    }

    return { rows: matched, totals: summary };
  }, [product._id, transactions]);

  return (
    <div className="ag-table-card full-sale-form form-shell-medium">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>{product.name}</h1>
          </div>
          <span className={`status-pill ${product.active ? "status-active" : "status-inactive"}`}>
            <i />
            {product.active ? "Active" : "Inactive"}
          </span>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Egg size={12} />
            <span>
              Code: <strong>{product.code}</strong>
            </span>
          </span>
          {canUpdate && (
            <button type="button" className="button button-primary button-small" onClick={() => onEdit(product)}>
              <Pencil size={13} /> Edit Product
            </button>
          )}
          {canToggleStatus && (
            <button type="button" className="button button-outline button-small" onClick={() => onToggle(product)}>
              {product.active ? "Deactivate" : "Activate"}
            </button>
          )}
        </div>
      </div>

      <div className="full-form-body">
        <div className="customer-form-sections">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">Product Details</span>
                <p className="form-section-sub">Master record details and stock status.</p>
              </div>
            </div>

            <div className="detail-kv-grid">
              <div className="detail-kv-item">
                <span>Product Name</span>
                <strong>{product.name}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Product Code</span>
                <strong>{product.code}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Status</span>
                <strong>{product.active ? "Active" : "Inactive"}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Stock Health</span>
                <strong className={lowStock ? "detail-warn-text" : "detail-ok-text"}>
                  {lowStock ? "Low stock (< 50 kg)" : "Healthy stock"}
                </strong>
              </div>
            </div>

            <div className="balance-preview-strip balance-preview-strip-muted">
              <span>Stock level meter</span>
              <div className="stock-meter">
                <span
                  style={{ width: `${Math.min(100, Math.max(4, product.stockWeight))}%` }}
                  className={lowStock ? "meter-low" : ""}
                />
              </div>
            </div>
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">Current Stock Snapshot</span>
                <p className="form-section-sub">Live quantities updated from purchases and sales.</p>
              </div>
            </div>

            <div className="balance-preview-strip">
              <span>Quantity on hand</span>
              <strong>{product.stockQty.toLocaleString("en-IN")}</strong>
            </div>
            <div className="balance-preview-strip">
              <span>Weight on hand</span>
              <strong>{product.stockWeight.toLocaleString("en-IN")} kg</strong>
            </div>
            <div className="balance-preview-strip">
              <span>Cases on hand</span>
              <strong>{product.stockCases.toLocaleString("en-IN")}</strong>
            </div>
          </section>
        </div>

        <section className="form-card-section">
          <div className="drawer-section-bar">
            <div>
              <span className="drawer-section-kicker">Movement Summary &amp; History</span>
              <p className="form-section-sub">
                Posted purchases and sales recorded for {product.name}.
              </p>
            </div>
            <span className="ag-count-pill">{rows.length}</span>
          </div>

          <div className="detail-summary-grid">
            <div className="balance-preview-strip">
              <span>Total Purchased</span>
              <strong>
                {totals.purchaseQty.toLocaleString("en-IN")} qty · {totals.purchaseWeight.toFixed(2)} kg ·{" "}
                {money(totals.purchaseAmount)}
              </strong>
            </div>
            <div className="balance-preview-strip">
              <span>Total Sold</span>
              <strong>
                {totals.salesQty.toLocaleString("en-IN")} qty · {totals.salesWeight.toFixed(2)} kg ·{" "}
                {money(totals.salesAmount)}
              </strong>
            </div>
          </div>

          {rows.length > 0 ? (
            <div className="responsive-table ag-grid-table">
              <table>
                <thead>
                  <tr>
                    <th>INVOICE</th>
                    <th>PARTY</th>
                    <th>DATE</th>
                    <th>QTY</th>
                    <th>WEIGHT</th>
                    <th>CASES</th>
                    <th>RATE</th>
                    <th>AMOUNT</th>
                    <th>STATUS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ transaction, qty, weight, cases, rate, amount }) => {
                    const isSale = transaction.kind === "sale";
                    return (
                      <tr key={transaction._id}>
                        <td>
                          <div className="cell-primary">
                            <div className={`transaction-icon ${isSale ? "txn-green" : "txn-blue"}`}>
                              {isSale ? <ArrowDownLeft size={15} /> : <ArrowUpRight size={15} />}
                            </div>
                            <div>
                              <strong>{transaction.invoiceNo}</strong>
                              <small>{isSale ? "Sale" : "Purchase"}</small>
                            </div>
                          </div>
                        </td>
                        <td>{transaction.partyName || "—"}</td>
                        <td>
                          {new Intl.DateTimeFormat("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }).format(new Date(transaction.date))}
                        </td>
                        <td>{qty.toLocaleString("en-IN")}</td>
                        <td>{weight.toFixed(2)} kg</td>
                        <td>{cases.toLocaleString("en-IN")}</td>
                        <td>{money(rate)}</td>
                        <td className="amount-cell">{money(amount)}</td>
                        <td>
                          {transaction.cancelled ? (
                            <span className="status-pill status-inactive">Cancelled</span>
                          ) : (
                            <span className="status-pill status-active">Posted</span>
                          )}
                        </td>
                        <td className="action-cell">
                          <button
                            type="button"
                            className="record-action-btn record-action-view"
                            onClick={() => onViewTransaction(transaction)}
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
              <strong>No product movements found</strong>
              <p>Purchases and sales invoices including this product will appear here.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
