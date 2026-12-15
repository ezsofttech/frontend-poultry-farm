"use client";

import { ArrowLeft, ClipboardCheck, Egg } from "lucide-react";
import { FormEvent, useState } from "react";
import { Product, request } from "@/lib/farm";
import { sequentialFormProps } from "@/lib/formNavigation";

type ProductPageFormProps = {
  editingProduct: Product | null;
  onBack: () => void;
  onSaved: (product: Product) => void | Promise<void>;
};

export function ProductPageForm({ editingProduct, onBack, onSaved }: ProductPageFormProps) {
  const [name, setName] = useState(editingProduct?.name ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const editing = Boolean(editingProduct);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }

    setSaving(true);
    try {
      const saved = await request<Product>(
        editingProduct ? `/products/${editingProduct._id}` : "/products",
        {
          method: editingProduct ? "PATCH" : "POST",
          body: JSON.stringify({ name: name.trim() }),
        },
      );
      await onSaved(saved);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className={`ag-table-card full-sale-form ${editing ? "form-shell-medium" : "form-shell-narrow"}`}
      onSubmit={handleSubmit}
      {...sequentialFormProps}
    >
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack} tabIndex={-1}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>{editing ? `Edit Product · ${editingProduct?.name}` : "New Product"}</h1>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Egg size={12} />
            <span>{editing ? `Code: ${editingProduct?.code}` : "Product Master"}</span>
          </span>
        </div>
      </div>

      <div className="full-form-body">
        <div className={editing ? "customer-form-sections" : ""}>
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">Product Details</span>
                <p className="form-section-sub">
                  Product name used across purchases, sales invoices, and stock reports.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field field-full">
                <span>Product Name *</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="e.g. Broiler chicken"
                  required
                  autoFocus
                />
              </label>
            </div>

            {!editingProduct && (
              <div className="balance-preview-strip balance-preview-strip-muted">
                <span>Stock tracking units</span>
                <strong>Qty · Weight (KG) · Cases</strong>
              </div>
            )}
          </section>

          {editingProduct && (
            <section className="form-card-section">
              <div className="drawer-section-bar">
                <div>
                  <span className="drawer-section-kicker">Current Stock Snapshot</span>
                  <p className="form-section-sub">Live quantities updated from purchases and sales.</p>
                </div>
              </div>

              <div className="balance-preview-strip">
                <span>Quantity on hand</span>
                <strong>{editingProduct.stockQty.toLocaleString("en-IN")}</strong>
              </div>
              <div className="balance-preview-strip">
                <span>Weight on hand</span>
                <strong>{editingProduct.stockWeight.toLocaleString("en-IN")} kg</strong>
              </div>
              <div className="balance-preview-strip">
                <span>Cases on hand</span>
                <strong>{editingProduct.stockCases.toLocaleString("en-IN")}</strong>
              </div>
            </section>
          )}
        </div>

        {error && <div className="modal-error">{error}</div>}
      </div>

      <footer className="drawer-footer full-sale-footer">
        <div className="drawer-calc-footer">
          <div className="drawer-calc-metrics">
            <span>
              <small>Product:</small> <strong>{name.trim() || "—"}</strong>
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button type="button" className="button button-outline" onClick={onBack} disabled={saving} tabIndex={-1}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <ClipboardCheck size={14} />
              {saving ? "Saving..." : editing ? "Save Changes" : "Save Product"}
            </button>
          </div>
        </div>
      </footer>
    </form>
  );
}
