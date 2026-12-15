"use client";

import { ArrowLeft, ClipboardCheck, Lock, RotateCcw, Shield, SlidersHorizontal } from "lucide-react";
import { FormEvent, useMemo, useState } from "react";
import { SidebarCrudMatrix } from "@/components/SidebarCrudMatrix";
import {
  getModulePermissions,
  getRoleDefinition,
  isAdminRole,
  ManagedUser,
  Permission,
  request,
  Role,
  ROLE_CATALOG,
  RoleDefinition,
  roleLabel,
  SIDEBAR_ACCESS_MODULES,
  SidebarAccessModule,
  TOTAL_PERMISSIONS_COUNT,
  User,
} from "@/lib/farm";
import { sequentialFormProps } from "@/lib/formNavigation";

type UserPageFormProps = {
  editingUser: ManagedUser | null;
  currentUser: User;
  roles: RoleDefinition[];
  onBack: () => void;
  onSaved: (user: ManagedUser) => void | Promise<void>;
};

const ALL_SIDEBAR_PERMISSIONS: Permission[] = SIDEBAR_ACCESS_MODULES.flatMap(getModulePermissions);

export function UserPageForm({
  editingUser,
  currentUser,
  roles,
  onBack,
  onSaved,
}: UserPageFormProps) {
  const editing = Boolean(editingUser);
  const isSelf = Boolean(editingUser && editingUser.id === currentUser.id);
  const availableRoles = roles.length > 0 ? roles : ROLE_CATALOG;

  const initialRole: Role = editingUser?.role ?? "operator";
  const initialMode: "role" | "custom" =
    !isAdminRole(initialRole) && editingUser?.permissionMode === "custom" ? "custom" : "role";
  const initialRolePerms = getRoleDefinition(initialRole, availableRoles).permissions;

  const [username, setUsername] = useState(editingUser?.username ?? "");
  const [fullName, setFullName] = useState(editingUser?.fullName ?? "");
  const [role, setRole] = useState<Role>(initialRole);
  const [permissionMode, setPermissionMode] = useState<"role" | "custom">(initialMode);
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>(
    initialMode === "custom"
      ? (editingUser?.customPermissions ?? editingUser?.permissions ?? initialRolePerms)
      : initialRolePerms,
  );
  const [active, setActive] = useState<boolean>(editingUser?.active ?? true);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const selectedRoleDef = useMemo(
    () => getRoleDefinition(role, availableRoles),
    [availableRoles, role],
  );
  const roleLocked = isAdminRole(role);
  const effectivePermissions = roleLocked
    ? selectedRoleDef.permissions
    : permissionMode === "custom"
      ? selectedPermissions
      : selectedRoleDef.permissions;

  function handleRoleChange(nextRole: Role) {
    setRole(nextRole);
    const nextDef = getRoleDefinition(nextRole, availableRoles);
    if (isAdminRole(nextRole)) {
      setPermissionMode("role");
      setSelectedPermissions(nextDef.permissions);
    } else if (permissionMode === "role") {
      setSelectedPermissions(nextDef.permissions);
    }
  }

  function handleModeChange(nextMode: "role" | "custom") {
    if (roleLocked) return;
    setPermissionMode(nextMode);
    if (nextMode === "role") {
      setSelectedPermissions(selectedRoleDef.permissions);
    } else if (selectedPermissions.length === 0) {
      setSelectedPermissions(selectedRoleDef.permissions);
    }
  }

  function togglePermission(permission: Permission) {
    if (roleLocked) return;
    const base = permissionMode === "custom" ? selectedPermissions : selectedRoleDef.permissions;
    const exists = base.includes(permission);
    const next = exists ? base.filter((item) => item !== permission) : [...base, permission];
    setPermissionMode("custom");
    setSelectedPermissions(next);
  }

  function toggleModuleAll(mod: SidebarAccessModule, enable: boolean) {
    if (roleLocked) return;
    const base = new Set(
      permissionMode === "custom" ? selectedPermissions : selectedRoleDef.permissions,
    );
    for (const perm of getModulePermissions(mod)) {
      if (enable) {
        base.add(perm);
      } else {
        base.delete(perm);
      }
    }
    setPermissionMode("custom");
    setSelectedPermissions(Array.from(base));
  }

  function selectAllPermissions() {
    if (roleLocked) return;
    setPermissionMode("custom");
    setSelectedPermissions([...ALL_SIDEBAR_PERMISSIONS]);
  }

  function clearAllPermissions() {
    if (roleLocked) return;
    setPermissionMode("custom");
    setSelectedPermissions([]);
  }

  function resetToRoleDefaults() {
    setPermissionMode("role");
    setSelectedPermissions(selectedRoleDef.permissions);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedUsername = username.trim().toLowerCase();
    if (!editing) {
      if (normalizedUsername.length < 3 || /\s/.test(normalizedUsername)) {
        setError("Username must be at least 3 characters with no spaces.");
        return;
      }
      if (password.length < 10) {
        setError("Password must be at least 10 characters.");
        return;
      }
    } else if (password && password.length < 10) {
      setError("New password must be at least 10 characters.");
      return;
    }

    setSaving(true);
    try {
      const effectiveMode = roleLocked ? "role" : permissionMode;
      const payload = editingUser
        ? {
            fullName: fullName.trim(),
            ...(isSelf ? {} : { role, active }),
            permissionMode: effectiveMode,
            ...(effectiveMode === "custom" ? { customPermissions: selectedPermissions } : {}),
            ...(password ? { password } : {}),
          }
        : {
            username: normalizedUsername,
            fullName: fullName.trim(),
            role,
            permissionMode: effectiveMode,
            ...(effectiveMode === "custom" ? { customPermissions: selectedPermissions } : {}),
            active,
            password,
          };

      const saved = await request<ManagedUser>(
        editingUser ? `/auth/users/${editingUser.id}` : "/auth/users",
        {
          method: editingUser ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      await onSaved(saved);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save user");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="ag-table-card full-sale-form form-shell-wide" onSubmit={handleSubmit} {...sequentialFormProps}>
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <button type="button" className="button button-outline button-small" onClick={onBack} tabIndex={-1}>
            <ArrowLeft size={14} /> Back
          </button>
          <div>
            <h1>{editing ? `Edit User · @${editingUser?.username}` : "New Staff User"}</h1>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          <span className="session-pill">
            <Shield size={12} />
            <span>
              {roleLabel(role)}
              {!roleLocked && permissionMode === "custom" ? " · Custom access" : ""}
            </span>
          </span>
        </div>
      </div>

      <div className="full-form-body">
        <div className="customer-form-sections user-crud-sections">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">1. Account &amp; Role</span>
                <p className="form-section-sub">
                  Set identity, choose an industry role, and manage login credentials.
                </p>
              </div>
            </div>

            <div className="form-grid-2">
              <label className="field">
                <span>Username *</span>
                <input
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="e.g. rahul.farm"
                  required
                  minLength={3}
                  disabled={editing}
                  autoFocus={!editing}
                />
              </label>

              <label className="field">
                <span>Full Name</span>
                <input
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  autoFocus={editing}
                />
              </label>

              <label className="field">
                <span>Role *</span>
                <select
                  value={role}
                  onChange={(event) => handleRoleChange(event.target.value as Role)}
                  disabled={isSelf}
                >
                  {availableRoles.map((item) => (
                    <option key={item.role} value={item.role}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Account Status</span>
                <select
                  value={active ? "active" : "inactive"}
                  onChange={(event) => setActive(event.target.value === "active")}
                  disabled={isSelf}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>

              <label className="field field-full">
                <span>{editing ? "Reset Password (leave blank to keep current)" : "Temporary Password *"}</span>
                <input
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={editing ? "Enter at least 10 characters to reset" : "Minimum 10 characters"}
                  required={!editing}
                  minLength={password ? 10 : undefined}
                  autoComplete="new-password"
                />
              </label>
            </div>

            {isSelf && (
              <div className="rbac-self-note">
                Your own role and active status cannot be changed here to prevent accidental lockout.
              </div>
            )}
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">2. Sidebar Menu Access (CRUD)</span>
                <p className="form-section-sub">{selectedRoleDef.summary}</p>
              </div>
              <span className="ag-count-pill">
                {effectivePermissions.length} / {TOTAL_PERMISSIONS_COUNT}
              </span>
            </div>

            {roleLocked ? (
              <div className="rbac-self-note">
                <Lock size={12} style={{ display: "inline", marginRight: 6, verticalAlign: "-1px" }} />
                Administrator roles always keep Create, Read, Update, Delete access across all menus.
              </div>
            ) : (
              <div className="rbac-access-toolbar">
                <div className="inline-mode-switch" role="group" aria-label="Permission mode">
                  <button
                    type="button"
                    className={`mode-tab ${permissionMode === "role" ? "mode-tab-active" : ""}`}
                    onClick={() => handleModeChange("role")}
                    tabIndex={-1}
                  >
                    <Shield size={12} /> Role Default
                  </button>
                  <button
                    type="button"
                    className={`mode-tab ${permissionMode === "custom" ? "mode-tab-active" : ""}`}
                    onClick={() => handleModeChange("custom")}
                    tabIndex={-1}
                  >
                    <SlidersHorizontal size={12} /> Custom Access
                  </button>
                </div>
                <div className="rbac-access-quick-actions">
                  <button type="button" className="table-action" onClick={selectAllPermissions} tabIndex={-1}>
                    Grant all
                  </button>
                  <button type="button" className="table-action" onClick={clearAllPermissions} tabIndex={-1}>
                    Clear all
                  </button>
                  {permissionMode === "custom" && (
                    <button type="button" className="table-action" onClick={resetToRoleDefaults} tabIndex={-1}>
                      <RotateCcw size={11} style={{ display: "inline", marginRight: 3 }} />
                      Reset to {selectedRoleDef.label}
                    </button>
                  )}
                </div>
              </div>
            )}

            <SidebarCrudMatrix
              permissions={effectivePermissions}
              readOnly={roleLocked}
              onTogglePermission={togglePermission}
              onToggleModuleAll={toggleModuleAll}
            />
          </section>
        </div>

        {error && <div className="modal-error">{error}</div>}
      </div>

      <footer className="drawer-footer full-sale-footer">
        <div className="drawer-calc-footer">
          <div className="drawer-calc-metrics">
            <span>
              <small>Account:</small> <strong>{username.trim() ? `@${username.trim().toLowerCase()}` : "—"}</strong>
            </span>
            <span>
              <small>Assigned Role:</small> <strong>{selectedRoleDef.label}</strong>
            </span>
            <span>
              <small>Access Mode:</small>{" "}
              <strong>{roleLocked ? "Full Admin" : permissionMode === "custom" ? "Custom" : "Role Template"}</strong>
            </span>
          </div>
          <div className="drawer-footer-actions">
            <button type="button" className="button button-outline" onClick={onBack} disabled={saving} tabIndex={-1}>
              Cancel
            </button>
            <button type="submit" className="button button-primary" disabled={saving}>
              <ClipboardCheck size={14} />
              {saving ? "Saving..." : editing ? "Save Changes" : "Create User"}
            </button>
          </div>
        </div>
      </footer>
    </form>
  );
}
