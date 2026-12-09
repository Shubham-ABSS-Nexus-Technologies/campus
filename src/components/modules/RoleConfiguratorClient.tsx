"use client";

import React, { useState } from "react";
import { ShieldCheck, UserPlus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Select, Badge, Input } from "@/components/ui/primitives";
import { ALL_PERMISSION_KEYS } from "@/lib/role-presets";

interface RoleRow {
  id: string;
  code: string;
  displayName: string;
  tier: string;
  scope: string;
  isEnabled: boolean;
  permissions: string[];
}

export function RoleConfiguratorClient({
  initialRoles,
  staffUsers,
}: {
  initialRoles: RoleRow[];
  staffUsers: Array<{ id: string; name: string; email: string; assignedLabels: string[] }>;
}) {
  const [roles, setRoles] = useState(initialRoles);
  const [selectedRoleId, setSelectedRoleId] = useState(initialRoles[0]?.id ?? "");
  const [assignUserId, setAssignUserId] = useState(staffUsers[0]?.id ?? "");
  const [assignRoleId, setAssignRoleId] = useState(initialRoles[0]?.id ?? "");
  const [dept, setDept] = useState("");
  const [msg, setMsg] = useState("");

  const activeRole = roles.find((r) => r.id === selectedRoleId);

  async function applyPreset(preset: "SMALL_SCHOOL" | "STANDARD_CBSE" | "FULL_ENTERPRISE") {
    const res = await fetch("/api/rbac/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "APPLY_PRESET", preset }),
    });
    if (res.ok) window.location.reload();
  }

  async function toggleRoleEnabled(role: RoleRow) {
    const next = !role.isEnabled;
    const res = await fetch("/api/rbac/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_ROLE", roleDefId: role.id, isEnabled: next }),
    });
    if (res.ok) {
      setRoles((prev) => prev.map((r) => (r.id === role.id ? { ...r, isEnabled: next } : r)));
      setMsg(`${role.displayName} ${next ? "enabled" : "disabled"}.`);
    }
  }

  async function togglePermission(permKey: string) {
    if (!activeRole) return;
    const exists = activeRole.permissions.includes(permKey);
    const nextPerms = exists
      ? activeRole.permissions.filter((p) => p !== permKey)
      : [...activeRole.permissions, permKey];

    const res = await fetch("/api/rbac/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_ROLE", roleDefId: activeRole.id, permissions: nextPerms }),
    });
    if (res.ok) {
      setRoles((prev) =>
        prev.map((r) => (r.id === activeRole.id ? { ...r, permissions: nextPerms } : r))
      );
      setMsg(`Updated permissions for ${activeRole.displayName}.`);
    }
  }

  async function assignRole(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/rbac/roles", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ASSIGN_USER_ROLE",
        userId: assignUserId,
        roleDefId: assignRoleId,
        departmentName: dept,
      }),
    });
    if (res.ok) {
      setMsg("Role assigned to staff member (AuditLog recorded).");
      window.location.reload();
    }
  }

  return (
    <div className="space-y-6">
      {/* Quick Presets Bar */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            Quick School-Size Presets ({roles.filter((r) => r.isEnabled).length} / {roles.length} Active)
          </CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => applyPreset("SMALL_SCHOOL")}>
              Small School (7 Roles)
            </Button>
            <Button size="sm" variant="outline" onClick={() => applyPreset("STANDARD_CBSE")}>
              Standard CBSE (15 Roles)
            </Button>
            <Button size="sm" onClick={() => applyPreset("FULL_ENTERPRISE")}>
              Full Enterprise Chain (25 Roles)
            </Button>
          </div>
        </CardHeader>
      </Card>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* 25 Role List */}
        <Card className="lg:col-span-5">
          <CardHeader><CardTitle>25 Configurable Roles</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
            {roles.map((r) => (
              <div
                key={r.id}
                onClick={() => setSelectedRoleId(r.id)}
                className={`flex items-center justify-between py-2.5 px-2 rounded-lg cursor-pointer ${
                  selectedRoleId === r.id ? "bg-blue-50" : "hover:bg-slate-50"
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{r.displayName}</p>
                  <p className="text-[11px] text-slate-500">
                    {r.tier} · Scope: {r.scope}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleRoleEnabled(r);
                  }}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                    r.isEnabled
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {r.isEnabled ? "ON" : "OFF"}
                </button>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Permission Checkboxes + Multi-Role Assignment */}
        <div className="lg:col-span-7 space-y-6">
          {activeRole && (
            <Card>
              <CardHeader>
                <CardTitle>Permissions: {activeRole.displayName}</CardTitle>
                <Badge variant="outline">{activeRole.permissions.length} enabled</Badge>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {ALL_PERMISSION_KEYS.map((perm) => {
                  const checked = activeRole.permissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`flex items-center gap-2 rounded-lg border p-2.5 text-xs cursor-pointer ${
                        checked ? "border-blue-500 bg-blue-50/50" : "border-slate-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePermission(perm.key)}
                      />
                      <div>
                        <p className="font-semibold text-slate-800">{perm.label}</p>
                        <p className="text-[10px] font-mono text-slate-400">{perm.key}</p>
                      </div>
                    </label>
                  );
                })}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-blue-600" />
                Assign Multi-Role to Staff Member
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={assignRole} className="grid gap-2.5 sm:grid-cols-3">
                <Select value={assignUserId} onChange={(e) => setAssignUserId(e.target.value)}>
                  {staffUsers.map((u) => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </Select>
                <Select value={assignRoleId} onChange={(e) => setAssignRoleId(e.target.value)}>
                  {roles.filter((r) => r.isEnabled).map((r) => (
                    <option key={r.id} value={r.id}>{r.displayName}</option>
                  ))}
                </Select>
                <Input placeholder="Dept (optional)" value={dept} onChange={(e) => setDept(e.target.value)} />
                <Button type="submit" className="sm:col-span-3">Assign Role</Button>
              </form>

              <div className="divide-y divide-slate-100 text-xs">
                {staffUsers.slice(0, 8).map((u) => (
                  <div key={u.id} className="flex justify-between py-2">
                    <span className="font-medium text-slate-800">{u.name}</span>
                    <span className="text-slate-500">{u.assignedLabels.join(", ") || "Base Role Only"}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
