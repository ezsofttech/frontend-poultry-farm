"use client";

import {
  ArrowLeft,
  Eye,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Shield,
  UserRoundCheck,
  UserRoundX,
  Users,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { SidebarCrudMatrix } from "@/components/SidebarCrudMatrix";
import {
  can,
  getModulePermissions,
  getRoleDefinition,
  initials,
  isAdminRole,
  ManagedUser,
  Permission,
  Role,
  ROLE_CATALOG,
  RoleDefinition,
  roleLabel,
  SIDEBAR_ACCESS_MODULES,
  SidebarAccessModule,
  TOTAL_PERMISSIONS_COUNT,
  User,
} from "@/lib/farm";

type UsersPageProps = {
  currentUser: User;
  users: ManagedUser[];
  roles: RoleDefinition[];
  loading: boolean;
  onAdd: () => void;
  onEdit: (user: ManagedUser) => void;
  onToggle: (user: ManagedUser) => void;
  onSaveRolePermissions: (role: Role, permissions: Permission[]) => Promise<void>;
  onResetRolePolicy: (role: Role) => Promise<void>;
};

const ALL_SIDEBAR_PERMISSIONS: Permission[] = SIDEBAR_ACCESS_MODULES.flatMap(getModulePermissions);

export function UsersPage({
  currentUser,
  users,
  roles,
  loading,
  onAdd,
  onEdit,
  onToggle,
  onSaveRolePermissions,
  onResetRolePolicy,
}: UsersPageProps) {
  const [tab, setTab] = useState<"directory" | "matrix">("directory");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [selectedRole, setSelectedRole] = useState<Role>("manager");
  const [updatingRole, setUpdatingRole] = useState(false);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);

  const canCreateUsers = can(currentUser, "users:create");
  const canUpdateUsers = can(currentUser, "users:update");
  const canDeleteUsers = can(currentUser, "users:delete");

  const roleDefs = roles.length > 0 ? roles : ROLE_CATALOG;
  const viewingUser = users.find((item) => item.id === viewingUserId) ?? null;
  const activeRoleDef = useMemo(
    () => getRoleDefinition(selectedRole, roleDefs),
    [roleDefs, selectedRole],
  );
  const roleLocked = Boolean(activeRoleDef.locked || isAdminRole(activeRoleDef.role));

  const filteredUsers = useMemo(
    () =>
      users.filter((item) => {
        if (
          search &&
          !`${item.username} ${item.fullName ?? ""} ${roleLabel(item.role)}`
            .toLowerCase()
            .includes(search.toLowerCase())
        ) {
          return false;
        }
        if (roleFilter && item.role !== roleFilter) return false;
        if (statusFilter === "active" && !item.active) return false;
        if (statusFilter === "inactive" && item.active) return false;
        return true;
      }),
    [roleFilter, search, statusFilter, users],
  );

  const hasFilters = Boolean(search || roleFilter || statusFilter);
  const viewedPermissions =
    viewingUser?.permissions ??
    (viewingUser ? getRoleDefinition(viewingUser.role, roleDefs).permissions : []);
  const canToggleViewedUser = viewingUser
    ? viewingUser.active
      ? canDeleteUsers
      : canUpdateUsers
    : false;

  if (viewingUser) {
    const isSelf = viewingUser.id === currentUser.id;
    const isCustom = !isAdminRole(viewingUser.role) && viewingUser.permissionMode === "custom";

    return (
      <section className="ag-table-card full-sale-form form-shell-medium">
        <div className="ag-toolbar-head">
          <div className="ag-toolbar-left">
            <button
              type="button"
              className="button button-outline button-small"
              onClick={() => setViewingUserId(null)}
            >
              <ArrowLeft size={14} /> Back to users
            </button>
            <div>
              <h1>{viewingUser.fullName?.trim() || viewingUser.username}</h1>
              <span className="user-view-username">@{viewingUser.username}</span>
            </div>
            <span className={`status-pill ${viewingUser.active ? "status-active" : "status-inactive"}`}>
              <i />
              {viewingUser.active ? "Active" : "Inactive"}
            </span>
          </div>
          <div className="ag-toolbar-actions">
            {canUpdateUsers && (
              <button
                type="button"
                className="button button-primary button-small"
                onClick={() => onEdit(viewingUser)}
              >
                <Pencil size={13} /> Edit user
              </button>
            )}
            {canToggleViewedUser && !isSelf && (
              <button
                type="button"
                className={`button button-small ${viewingUser.active ? "button-danger-outline" : "button-outline"}`}
                onClick={() => onToggle(viewingUser)}
              >
                {viewingUser.active ? <UserRoundX size={13} /> : <UserRoundCheck size={13} />}
                {viewingUser.active ? "Deactivate" : "Activate"}
              </button>
            )}
          </div>
        </div>

        <div className="full-form-body">
          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">Account details</span>
                <p className="form-section-sub">Identity, role, and account activity.</p>
              </div>
            </div>
            <div className="detail-kv-grid">
              <div className="detail-kv-item">
                <span>Full name</span>
                <strong>{viewingUser.fullName?.trim() || "—"}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Username</span>
                <strong>@{viewingUser.username}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Role</span>
                <strong>{roleLabel(viewingUser.role)}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Access mode</span>
                <strong>{isAdminRole(viewingUser.role) ? "Full admin" : isCustom ? "Custom access" : "Role defaults"}</strong>
              </div>
              <div className="detail-kv-item">
                <span>Last login</span>
                <strong>
                  {viewingUser.lastLoginAt
                    ? new Intl.DateTimeFormat("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(viewingUser.lastLoginAt))
                    : "Never"}
                </strong>
              </div>
              <div className="detail-kv-item">
                <span>Access granted</span>
                <strong>
                  {viewedPermissions.length} / {TOTAL_PERMISSIONS_COUNT} actions
                </strong>
              </div>
            </div>
            {isSelf && (
              <div className="rbac-self-note">
                This is your account. Your role and active status cannot be changed here.
              </div>
            )}
          </section>

          <section className="form-card-section">
            <div className="drawer-section-bar">
              <div>
                <span className="drawer-section-kicker">Menu permissions</span>
                <p className="form-section-sub">Read-only overview of this user&apos;s effective access.</p>
              </div>
              <span className="ag-count-pill">
                {viewedPermissions.length} / {TOTAL_PERMISSIONS_COUNT}
              </span>
            </div>
            <SidebarCrudMatrix permissions={viewedPermissions} readOnly />
          </section>
        </div>
      </section>
    );
  }

  async function handleTogglePermission(permission: Permission) {
    if (roleLocked || !canUpdateUsers) return;
    const exists = activeRoleDef.permissions.includes(permission);
    const next = exists
      ? activeRoleDef.permissions.filter((item) => item !== permission)
      : [...activeRoleDef.permissions, permission];
    setUpdatingRole(true);
    try {
      await onSaveRolePermissions(activeRoleDef.role, next);
    } finally {
      setUpdatingRole(false);
    }
  }

  async function handleToggleModuleAll(mod: SidebarAccessModule, enable: boolean) {
    if (roleLocked || !canUpdateUsers) return;
    const next = new Set(activeRoleDef.permissions);
    for (const perm of getModulePermissions(mod)) {
      if (enable) next.add(perm);
      else next.delete(perm);
    }
    setUpdatingRole(true);
    try {
      await onSaveRolePermissions(activeRoleDef.role, Array.from(next));
    } finally {
      setUpdatingRole(false);
    }
  }

  async function handleGrantAllRole() {
    if (roleLocked || !canUpdateUsers) return;
    setUpdatingRole(true);
    try {
      await onSaveRolePermissions(activeRoleDef.role, [...ALL_SIDEBAR_PERMISSIONS]);
    } finally {
      setUpdatingRole(false);
    }
  }

  async function handleClearAllRole() {
    if (roleLocked || !canUpdateUsers) return;
    setUpdatingRole(true);
    try {
      await onSaveRolePermissions(activeRoleDef.role, []);
    } finally {
      setUpdatingRole(false);
    }
  }

  async function handleResetRole() {
    if (roleLocked || !canUpdateUsers) return;
    setUpdatingRole(true);
    try {
      await onResetRolePolicy(activeRoleDef.role);
    } finally {
      setUpdatingRole(false);
    }
  }

  return (
    <section className="ag-table-card">
      <div className="ag-toolbar-head">
        <div className="ag-toolbar-left">
          <h1>Users &amp; Roles</h1>
          <span className="ag-count-pill">
            {tab === "directory" ? filteredUsers.length : roleDefs.length}
          </span>
          <div className="register-tabs" role="tablist" aria-label="User management views">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "directory"}
              className={`register-tab ${tab === "directory" ? "register-tab-active" : ""}`}
              onClick={() => setTab("directory")}
            >
              Users Directory
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "matrix"}
              className={`register-tab ${tab === "matrix" ? "register-tab-active" : ""}`}
              onClick={() => setTab("matrix")}
            >
              RBAC Role Policies
            </button>
          </div>
        </div>
        <div className="ag-toolbar-actions">
          {canCreateUsers && (
            <button className="button button-primary ag-primary-btn" onClick={onAdd}>
              <Plus size={15} /> Add User
            </button>
          )}
        </div>
      </div>

      {tab === "directory" ? (
        <>
          <div className="ag-filter-bar">
            <label className="ag-filter-field">
              <span>ROLE</span>
              <select
                value={roleFilter}
                onChange={(event) => setRoleFilter(event.target.value as "" | Role)}
              >
                <option value="">All Roles</option>
                {roleDefs.map((item) => (
                  <option key={item.role} value={item.role}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ag-filter-field">
              <span>STATUS</span>
              <select
                value={statusFilter}
                onChange={(event) =>
                  setStatusFilter(event.target.value as "" | "active" | "inactive")
                }
              >
                <option value="">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </label>
            <div className="ag-filter-search-wrap">
              <label className="search-box">
                <Search size={16} />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by username, name, or role..."
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>
            </div>
            {hasFilters && (
              <button
                type="button"
                className="ag-reset-btn"
                onClick={() => {
                  setSearch("");
                  setRoleFilter("");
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
                  <th>USER</th>
                  <th>ROLE</th>
                  <th>ACCESS GRANTED</th>
                  <th>LAST LOGIN</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((item) => {
                  const isSelf = item.id === currentUser.id;
                  const permCount =
                    item.permissions?.length ??
                    getRoleDefinition(item.role, roleDefs).permissions.length;
                  const isCustom = !isAdminRole(item.role) && item.permissionMode === "custom";
                  const canToggleThisUser = item.active ? canDeleteUsers : canUpdateUsers;

                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="cell-primary">
                          <div className="party-avatar">
                            {initials(item.fullName?.trim() || item.username)}
                          </div>
                          <div>
                            <strong>
                              {item.fullName?.trim() || item.username}
                              {isSelf && <span className="self-badge">You</span>}
                            </strong>
                            <small>@{item.username}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="role-cell-stack">
                          <span className={`role-pill role-${item.role}`}>
                            <Shield size={11} />
                            {roleLabel(item.role)}
                          </span>
                          {isCustom && <span className="custom-access-badge">Custom access</span>}
                        </div>
                      </td>
                      <td>
                        <span className="muted-text">
                          {permCount} / {TOTAL_PERMISSIONS_COUNT} actions
                        </span>
                      </td>
                      <td>
                        {item.lastLoginAt
                          ? new Intl.DateTimeFormat("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            }).format(new Date(item.lastLoginAt))
                          : "Never"}
                      </td>
                      <td>
                        <span
                          className={`status-pill ${item.active ? "status-active" : "status-inactive"}`}
                        >
                          <i />
                          {item.active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="action-cell">
                        <div className="record-action-buttons">
                          <button
                            type="button"
                            className="record-action-btn record-action-view"
                            onClick={() => setViewingUserId(item.id)}
                          >
                            <Eye size={13} />
                            View
                          </button>
                          {canUpdateUsers && (
                            <button
                              type="button"
                              className="record-action-btn record-action-edit"
                              onClick={() => onEdit(item)}
                            >
                              <Pencil size={13} />
                              Edit
                            </button>
                          )}
                          {canToggleThisUser && (
                            <button
                              type="button"
                              className={`record-action-btn ${item.active ? "record-action-deactivate" : "record-action-activate"}`}
                              disabled={isSelf}
                              onClick={() => onToggle(item)}
                            >
                              {item.active ? <UserRoundX size={13} /> : <UserRoundCheck size={13} />}
                              {item.active ? "Deactivate" : "Activate"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!loading && filteredUsers.length === 0 && (
              <div className="empty-state">
                <div className="empty-icon">
                  <Users size={20} />
                </div>
                <strong>No users match your filters</strong>
                <p>Adjust your filters or click Add User to create a staff account.</p>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="rbac-policy-editor">
          <aside className="rbac-role-sidebar" aria-label="Industry roles">
            <div className="rbac-role-sidebar-head">
              <strong>Industry Roles ({roleDefs.length})</strong>
              <small>Select a role to configure Create, Read, Update, Delete &amp; All access per menu.</small>
            </div>
            <div className="rbac-role-selector-list">
              {roleDefs.map((def) => {
                const selected = def.role === activeRoleDef.role;
                return (
                  <button
                    key={def.role}
                    type="button"
                    className={`rbac-role-selector-btn ${selected ? "rbac-role-selected" : ""}`}
                    onClick={() => setSelectedRole(def.role)}
                  >
                    <div className="rbac-role-selector-top">
                      <span className={`role-pill role-${def.role}`}>
                        <Shield size={10} />
                        {def.label}
                      </span>
                      <span className="ag-count-pill">{def.permissions.length}</span>
                    </div>
                    <div className="rbac-role-selector-meta">
                      <code>{def.role}</code>
                      {def.customized && <span className="custom-access-badge">Customized</span>}
                      {(def.locked || isAdminRole(def.role)) && (
                        <span className="rbac-lock-note">
                          <Lock size={10} /> Locked
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="rbac-policy-main">
            <div className="rbac-policy-header">
              <div>
                <div className="role-cell-stack">
                  <span className={`role-pill role-${activeRoleDef.role}`}>
                    <Shield size={11} />
                    {activeRoleDef.label}
                  </span>
                  <code>{activeRoleDef.role}</code>
                  <span className="ag-count-pill">
                    {activeRoleDef.permissions.length} / {TOTAL_PERMISSIONS_COUNT} actions
                  </span>
                </div>
                <p>{activeRoleDef.summary}</p>
              </div>

              {!roleLocked && canUpdateUsers && (
                <div className="rbac-access-quick-actions">
                  <button
                    type="button"
                    className="button button-outline button-small"
                    disabled={updatingRole}
                    onClick={() => void handleGrantAllRole()}
                  >
                    Grant All
                  </button>
                  <button
                    type="button"
                    className="button button-outline button-small"
                    disabled={updatingRole}
                    onClick={() => void handleClearAllRole()}
                  >
                    Clear All
                  </button>
                  {activeRoleDef.customized && (
                    <button
                      type="button"
                      className="button button-outline button-small"
                      disabled={updatingRole}
                      onClick={() => void handleResetRole()}
                    >
                      <RotateCcw size={12} /> Reset Defaults
                    </button>
                  )}
                </div>
              )}
            </div>

            {roleLocked && (
              <div className="rbac-self-note" style={{ margin: "12px 16px 0" }}>
                <Lock size={12} style={{ display: "inline", marginRight: 6, verticalAlign: "-1px" }} />
                Administrator roles always keep full Create, Read, Update, Delete access on all sidebar menus.
              </div>
            )}

            <div className="rbac-policy-table-pad">
              <SidebarCrudMatrix
                permissions={activeRoleDef.permissions}
                readOnly={roleLocked || !canUpdateUsers}
                disabled={updatingRole}
                onTogglePermission={(perm) => void handleTogglePermission(perm)}
                onToggleModuleAll={(mod, enable) => void handleToggleModuleAll(mod, enable)}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
