"use client";

import { Check, Minus } from "lucide-react";
import {
  CrudAction,
  getModulePermissions,
  Permission,
  SIDEBAR_ACCESS_MODULES,
  SidebarAccessModule,
} from "@/lib/farm";

type SidebarCrudMatrixProps = {
  permissions: readonly Permission[];
  readOnly?: boolean;
  disabled?: boolean;
  onTogglePermission?: (permission: Permission) => void;
  onToggleModuleAll?: (module: SidebarAccessModule, enable: boolean) => void;
};

const CRUD_COLUMNS: { key: CrudAction; label: string }[] = [
  { key: "create", label: "Create" },
  { key: "read", label: "Read" },
  { key: "update", label: "Update" },
  { key: "delete", label: "Delete" },
];

export function SidebarCrudMatrix({
  permissions,
  readOnly = false,
  disabled = false,
  onTogglePermission,
  onToggleModuleAll,
}: SidebarCrudMatrixProps) {
  const grantedSet = new Set(permissions);

  return (
    <div className="responsive-table crud-matrix-wrap">
      <table className="crud-matrix-table">
        <thead>
          <tr>
            <th>SIDEBAR MENU</th>
            {CRUD_COLUMNS.map((col) => (
              <th key={col.key} className="text-center">
                {col.label.toUpperCase()}
              </th>
            ))}
            <th className="text-center">ALL</th>
          </tr>
        </thead>
        <tbody>
          {SIDEBAR_ACCESS_MODULES.map((mod) => {
            const modPerms = getModulePermissions(mod);
            const allChecked = modPerms.length > 0 && modPerms.every((perm) => grantedSet.has(perm));
            const someChecked = !allChecked && modPerms.some((perm) => grantedSet.has(perm));

            return (
              <tr key={mod.id}>
                <td>
                  <div className="crud-menu-cell">
                    <strong>{mod.label}</strong>
                    <small>{mod.group}</small>
                  </div>
                </td>
                {CRUD_COLUMNS.map((col) => {
                  const action = mod.actions[col.key];
                  if (!action) {
                    return (
                      <td key={col.key} className="text-center">
                        <span className="crud-na" title="Not applicable for this menu">
                          <Minus size={12} />
                        </span>
                      </td>
                    );
                  }
                  const checked = grantedSet.has(action.permission);
                  if (readOnly) {
                    return (
                      <td key={col.key} className="text-center" title={action.hint}>
                        <span className={`matrix-mark ${checked ? "matrix-yes" : "matrix-no"}`}>
                          {checked ? <Check size={12} /> : <Minus size={12} />}
                        </span>
                      </td>
                    );
                  }
                  return (
                    <td key={col.key} className="text-center" title={action.hint}>
                      <label className="crud-check-label">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={disabled}
                          aria-label={`${mod.label} ${col.label}`}
                          onChange={() => onTogglePermission?.(action.permission)}
                        />
                      </label>
                    </td>
                  );
                })}
                <td className="text-center">
                  {readOnly ? (
                    <span
                      className={`matrix-mark ${allChecked ? "matrix-yes" : "matrix-no"}`}
                      title={allChecked ? "Full module access" : "Partial or no access"}
                    >
                      {allChecked ? <Check size={12} /> : <Minus size={12} />}
                    </span>
                  ) : (
                    <label
                      className={`crud-check-label ${someChecked ? "crud-partial" : ""}`}
                      title={`Grant or revoke all ${mod.label} actions`}
                    >
                      <input
                        type="checkbox"
                        checked={allChecked}
                        disabled={disabled}
                        aria-label={`${mod.label} All`}
                        onChange={() => onToggleModuleAll?.(mod, !allChecked)}
                      />
                    </label>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
