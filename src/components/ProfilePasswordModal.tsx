"use client";

import { KeyRound, Shield, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { SidebarCrudMatrix } from "@/components/SidebarCrudMatrix";
import {
  getRoleDefinition,
  isAdminRole,
  request,
  TOTAL_PERMISSIONS_COUNT,
  User,
} from "@/lib/farm";
import { sequentialFormProps } from "@/lib/formNavigation";

type ProfilePasswordModalProps = {
  user: User;
  onClose: () => void;
  onPasswordChanged: () => void;
};

export function ProfilePasswordModal({
  user,
  onClose,
  onPasswordChanged,
}: ProfilePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const roleDef = getRoleDefinition(user.role);
  const effectivePermissions = Array.isArray(user.permissions)
    ? user.permissions
    : roleDef.permissions;
  const isCustom = !isAdminRole(user.role) && user.permissionMode === "custom";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (newPassword.length < 10) {
      setError("New password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSaving(true);
    try {
      await request<{ ok: boolean }>("/auth/me/password", {
        method: "PATCH",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onPasswordChanged();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
      <div className="entry-modal profile-modal">
        <div className="modal-heading">
          <div>
            <div className="eyebrow">ACCOUNT &amp; ACCESS</div>
            <h2 id="profile-modal-title">
              {user.fullName?.trim() || user.username} (@{user.username})
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close profile dialog"
          >
            <X size={18} />
          </button>
        </div>

        <div className="profile-role-banner">
          <div className="profile-role-banner-top">
            <div className="role-cell-stack">
              <span className={`role-pill role-${user.role}`}>
                <Shield size={11} />
                {roleDef.label}
              </span>
              {isCustom && <span className="custom-access-badge">Custom access</span>}
            </div>
            <span className="ag-count-pill">
              {effectivePermissions.length} / {TOTAL_PERMISSIONS_COUNT} actions
            </span>
          </div>
          <p>{roleDef.summary}</p>
        </div>

        <div className="profile-matrix-wrap">
          <SidebarCrudMatrix permissions={effectivePermissions} readOnly />
        </div>

        <form onSubmit={handleSubmit} className="profile-password-form" {...sequentialFormProps}>
          <div className="modal-section-label">
            <strong>
              <KeyRound size={13} style={{ display: "inline", marginRight: 6, verticalAlign: "-2px" }} />
              Change your password
            </strong>
            <span>Minimum 10 characters</span>
          </div>

          <div className="form-grid">
            <label className="field field-full">
              <span>Current Password *</span>
              <input
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
                autoFocus
                autoComplete="current-password"
              />
            </label>
            <label className="field">
              <span>New Password *</span>
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                minLength={10}
                autoComplete="new-password"
              />
            </label>
            <label className="field">
              <span>Confirm New Password *</span>
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                minLength={10}
                autoComplete="new-password"
              />
            </label>
          </div>

          {error && <div className="modal-error">{error}</div>}

          <div className="modal-footer">
            <button type="button" className="button button-outline" onClick={onClose} disabled={saving} tabIndex={-1}>
              Close
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
