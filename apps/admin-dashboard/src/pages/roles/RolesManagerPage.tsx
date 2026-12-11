import React, { useState, useEffect, useMemo } from "react";
import {
  apiClient,
  Role,
  Permission,
  StaffUser,
  User,
} from "@repo/api-client";
import {
  ShieldCheck,
  Key,
  Plus,
  Edit2,
  UserCheck,
  UserPlus,
  Search,
  Layers,
  RefreshCw,
  Users,
  Power,
  Sparkles,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  Input,
  Label,
  PageHeader,
  Textarea,
} from "@repo/ui";
import {
  COMMON_FEATURE_ROLE_NAMES,
  formatRoleLabel,
  getUserInitials,
  isSuperAdminUser,
} from "../../config/rbacAccess";

interface RolesManagerPageProps {
  token: string;
  currentUser?: User | null;
}

const STAFF_PRIMARY_ROLE_OPTIONS = [
  { value: "", label: "Auto-select from checked roles (Recommended)" },
  { value: "INSTITUTE_ADMIN", label: "INSTITUTE_ADMIN — Institute Director" },
  { value: "PRODUCT_MANAGER", label: "PRODUCT_MANAGER — Catalog & Product Lead" },
  { value: "ORDER_MANAGER", label: "ORDER_MANAGER — Fulfillment & Orders Lead" },
  { value: "TRAINING_MANAGER", label: "TRAINING_MANAGER — Training & Campus Lead" },
  { value: "BRANCH_MANAGER", label: "BRANCH_MANAGER — Branch Scoped Manager" },
  { value: "SUPPORT_AGENT", label: "SUPPORT_AGENT — Operations & Support Staff" },
  { value: "SUPER_ADMIN", label: "SUPER_ADMIN — Root Platform Administrator" },
];

export const RolesManagerPage: React.FC<RolesManagerPageProps> = ({
  token,
  currentUser,
}) => {
  const viewerIsSuperAdmin = isSuperAdminUser(currentUser);

  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingPresets, setSyncingPresets] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<"staff" | "roles" | "permissions">(
    "staff",
  );

  // Staff filtering
  const [staffSearch, setStaffSearch] = useState("");
  const [staffRoleFilter, setStaffRoleFilter] = useState("");

  // Create Staff User Modal
  const [showCreateStaffModal, setShowCreateStaffModal] = useState(false);
  const [staffFullName, setStaffFullName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPhone, setStaffPhone] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffPrimaryRole, setStaffPrimaryRole] = useState("");
  const [staffRoleIds, setStaffRoleIds] = useState<string[]>([]);
  const [staffSubmitting, setStaffSubmitting] = useState(false);
  const [staffFormError, setStaffFormError] = useState<string | null>(null);

  // Edit Staff User Modal
  const [editingStaff, setEditingStaff] = useState<StaffUser | null>(null);
  const [editStaffName, setEditStaffName] = useState("");
  const [editStaffPhone, setEditStaffPhone] = useState("");
  const [editStaffPassword, setEditStaffPassword] = useState("");
  const [editStaffPrimaryRole, setEditStaffPrimaryRole] = useState("");
  const [editStaffRoleIds, setEditStaffRoleIds] = useState<string[]>([]);
  const [editStaffActive, setEditStaffActive] = useState(true);
  const [editStaffSubmitting, setEditStaffSubmitting] = useState(false);
  const [editStaffError, setEditStaffError] = useState<string | null>(null);

  // Create Custom Role Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDescription, setNewRoleDescription] = useState("");
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Edit Role Permissions Modal
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [editPermissionsList, setEditPermissionsList] = useState<string[]>([]);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Assign Role to User Modal
  const [assigningRole, setAssigningRole] = useState<Role | null>(null);
  const [assignSearch, setAssignSearch] = useState("");
  const [targetUserId, setTargetUserId] = useState("");
  const [useManualUuid, setUseManualUuid] = useState(false);
  const [assignSubmitting, setAssignSubmitting] = useState(false);
  const [assignMsg, setAssignMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    loadData();
  }, [token]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [rolesData, permsData, staffData] = await Promise.all([
        apiClient.roles.getRoles(token),
        apiClient.roles.getPermissions(token),
        apiClient.roles.getStaffUsers({ includeInactive: true }, token),
      ]);
      setRoles(rolesData || []);
      setPermissions(permsData?.all || []);
      setStaffUsers(staffData || []);
    } catch (err: any) {
      console.error("Failed to load RBAC and staff directory", err);
    } finally {
      setLoading(false);
    }
  };

  const handleSyncPresets = async () => {
    try {
      setSyncingPresets(true);
      setBannerMsg(null);
      const res = await apiClient.roles.syncPresetRoles(token);
      await loadData();
      setBannerMsg({
        type: "success",
        text: `Synced ${res.syncedPermissions} permissions and ${res.presetRolesTotal} preset roles (${res.createdRoles} newly created).`,
      });
    } catch (err: any) {
      setBannerMsg({
        type: "error",
        text: err?.message || "Failed to sync preset roles",
      });
    } finally {
      setSyncingPresets(false);
    }
  };

  //Assignable staff roles (exclude STUDENT role)
  const assignableRoles = useMemo(
    () =>
      roles.filter((r) => {
        if (r.name === "STUDENT") return false;
        if (!viewerIsSuperAdmin && r.name === "SUPER_ADMIN") return false;
        return true;
      }),
    [roles, viewerIsSuperAdmin],
  );

  // Group permissions by module
  const permissionsByModule = useMemo(
    () =>
      permissions.reduce<Record<string, Permission[]>>((acc, perm) => {
        if (!viewerIsSuperAdmin && perm.slug === "*") return acc;
        const mod = perm.module || "GENERAL";
        if (!acc[mod]) acc[mod] = [];
        acc[mod].push(perm);
        return acc;
      }, {}),
    [permissions, viewerIsSuperAdmin],
  );

  // Preview merged permission count for selected role IDs
  const computeEffectivePermCount = (selectedRoleIds: string[]) => {
    const slugs = new Set<string>();
    for (const rId of selectedRoleIds) {
      const role = roles.find((r) => r.id === rId);
      if (!role) continue;
      if (role.name === "SUPER_ADMIN") return "*";
      for (const p of role.permissions || []) {
        if (p.slug === "*") return "*";
        slugs.add(p.slug);
      }
    }
    return slugs.size;
  };

  // Filtered staff directory
  const filteredStaff = useMemo(() => {
    return staffUsers.filter((u) => {
      if (staffRoleFilter) {
        const hasRole = u.assignedRoles.some((r) => r.id === staffRoleFilter);
        if (!hasRole) return false;
      }
      if (staffSearch.trim()) {
        const q = staffSearch.trim().toLowerCase();
        const matchName = u.fullName.toLowerCase().includes(q);
        const matchEmail = u.email.toLowerCase().includes(q);
        const matchPhone = (u.phone || "").toLowerCase().includes(q);
        const matchRole = u.assignedRoles.some(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            formatRoleLabel(r.name).toLowerCase().includes(q),
        );
        return matchName || matchEmail || matchPhone || matchRole;
      }
      return true;
    });
  }, [staffUsers, staffRoleFilter, staffSearch]);

  const openCreateStaffModal = () => {
    setStaffFullName("");
    setStaffEmail("");
    setStaffPhone("");
    setStaffPassword("");
    setStaffPrimaryRole("");
    setStaffRoleIds([]);
    setStaffFormError(null);
    setShowCreateStaffModal(true);
  };

  const toggleCreateStaffRole = (roleId: string) => {
    setStaffRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleCreateStaffUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffFullName.trim() || !staffEmail.trim() || !staffPassword) {
      setStaffFormError("Full name, email, and password are required.");
      return;
    }
    if (staffPassword.length < 8) {
      setStaffFormError("Password must be at least 8 characters.");
      return;
    }
    if (staffRoleIds.length === 0) {
      setStaffFormError("Select at least one role for this admin user.");
      return;
    }

    try {
      setStaffSubmitting(true);
      setStaffFormError(null);
      const created = await apiClient.roles.createStaffUser(
        {
          fullName: staffFullName.trim(),
          email: staffEmail.trim(),
          password: staffPassword,
          phone: staffPhone.trim() || undefined,
          roleIds: staffRoleIds,
          primaryRole: staffPrimaryRole || undefined,
        },
        token,
      );
      setShowCreateStaffModal(false);
      setBannerMsg({
        type: "success",
        text: `Created admin user "${created.fullName}" with ${created.assignedRoles.length} role(s).`,
      });
      await loadData();
    } catch (err: any) {
      setStaffFormError(err?.message || "Failed to create admin user");
    } finally {
      setStaffSubmitting(false);
    }
  };

  const openEditStaffModal = (staff: StaffUser) => {
    setEditingStaff(staff);
    setEditStaffName(staff.fullName);
    setEditStaffPhone(staff.phone || "");
    setEditStaffPassword("");
    setEditStaffPrimaryRole(staff.role);
    setEditStaffRoleIds(staff.assignedRoles.map((r) => r.id));
    setEditStaffActive(staff.isActive);
    setEditStaffError(null);
  };

  const toggleEditStaffRole = (roleId: string) => {
    setEditStaffRoleIds((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId],
    );
  };

  const handleUpdateStaffUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    if (editStaffRoleIds.length === 0) {
      setEditStaffError("At least one role must remain assigned.");
      return;
    }
    if (editStaffPassword && editStaffPassword.length < 8) {
      setEditStaffError("New password must be at least 8 characters.");
      return;
    }

    try {
      setEditStaffSubmitting(true);
      setEditStaffError(null);
      const updated = await apiClient.roles.updateStaffUser(
        editingStaff.id,
        {
          fullName: editStaffName.trim(),
          phone: editStaffPhone.trim(),
          roleIds: editStaffRoleIds,
          primaryRole: editStaffPrimaryRole || undefined,
          isActive: editStaffActive,
          ...(editStaffPassword.trim()
            ? { password: editStaffPassword.trim() }
            : {}),
        },
        token,
      );
      setEditingStaff(null);
      setBannerMsg({
        type: "success",
        text: `Updated "${updated.fullName}" (${updated.assignedRoles.length} active role(s)).`,
      });
      await loadData();
    } catch (err: any) {
      setEditStaffError(err?.message || "Failed to update admin user");
    } finally {
      setEditStaffSubmitting(false);
    }
  };

  const handleQuickToggleStaffActive = async (staff: StaffUser) => {
    try {
      setBannerMsg(null);
      await apiClient.roles.updateStaffUser(
        staff.id,
        { isActive: !staff.isActive },
        token,
      );
      setBannerMsg({
        type: "success",
        text: `${staff.fullName} is now ${!staff.isActive ? "Active" : "Suspended"}.`,
      });
      await loadData();
    } catch (err: any) {
      setBannerMsg({
        type: "error",
        text: err?.message || "Failed to update user status",
      });
    }
  };

  const handleOpenEdit = (role: Role) => {
    setEditingRole(role);
    setEditPermissionsList((role.permissions || []).map((p) => p.id));
    setEditError(null);
  };

  const toggleEditPermission = (permId: string) => {
    setEditPermissionsList((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId],
    );
  };

  const toggleModulePermissionsInEdit = (mod: string) => {
    const modPermIds = (permissionsByModule[mod] || []).map((p) => p.id);
    const allSelected = modPermIds.every((id) =>
      editPermissionsList.includes(id),
    );
    if (allSelected) {
      setEditPermissionsList((prev) =>
        prev.filter((id) => !modPermIds.includes(id)),
      );
    } else {
      setEditPermissionsList((prev) =>
        Array.from(new Set([...prev, ...modPermIds])),
      );
    }
  };

  const handleSaveRolePermissions = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    try {
      setEditSubmitting(true);
      setEditError(null);
      await apiClient.roles.updateRolePermissions(
        editingRole.id,
        editPermissionsList,
        token,
      );
      setEditingRole(null);
      loadData();
    } catch (err: any) {
      setEditError(err?.message || "Failed to update role permissions");
    } finally {
      setEditSubmitting(false);
    }
  };

  const toggleNewPermission = (permId: string) => {
    setNewRolePermissions((prev) =>
      prev.includes(permId)
        ? prev.filter((id) => id !== permId)
        : [...prev, permId],
    );
  };

  const toggleModuleInNewRole = (mod: string) => {
    const modPermIds = (permissionsByModule[mod] || []).map((p) => p.id);
    const allSelected = modPermIds.every((id) =>
      newRolePermissions.includes(id),
    );
    if (allSelected) {
      setNewRolePermissions((prev) =>
        prev.filter((id) => !modPermIds.includes(id)),
      );
    } else {
      setNewRolePermissions((prev) =>
        Array.from(new Set([...prev, ...modPermIds])),
      );
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) {
      setCreateError("Role name is required");
      return;
    }
    try {
      setCreateSubmitting(true);
      setCreateError(null);
      await apiClient.roles.createRole(
        {
          name: newRoleName.trim(),
          description: newRoleDescription.trim() || undefined,
          permissionIds: newRolePermissions,
        },
        token,
      );
      setShowCreateModal(false);
      setNewRoleName("");
      setNewRoleDescription("");
      setNewRolePermissions([]);
      loadData();
    } catch (err: any) {
      setCreateError(err?.message || "Failed to create role");
    } finally {
      setCreateSubmitting(false);
    }
  };

  const handleAssignRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningRole || !targetUserId.trim()) return;
    try {
      setAssignSubmitting(true);
      setAssignMsg(null);
      await apiClient.roles.assignUserRole(
        targetUserId.trim(),
        assigningRole.id,
        token,
      );
      setAssignMsg({
        type: "success",
        text: `Successfully assigned "${formatRoleLabel(assigningRole.name)}"!`,
      });
      await loadData();
      setTimeout(() => {
        setAssigningRole(null);
        setTargetUserId("");
        setAssignMsg(null);
      }, 1200);
    } catch (err: any) {
      setAssignMsg({
        type: "error",
        text: err?.message || "Failed to assign role to user",
      });
    } finally {
      setAssignSubmitting(false);
    }
  };

  const renderRoleBadgeKind = (role: { name: string; isSystemRole: boolean }) => {
    if (role.name === "SUPER_ADMIN") {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-200">
          Root
        </span>
      );
    }
    if (COMMON_FEATURE_ROLE_NAMES.has(role.name)) {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
          Common Preset
        </span>
      );
    }
    if (role.isSystemRole) {
      return (
        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-muted text-slate-700 border border-border">
          System
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-700 border border-sky-200">
        Custom
      </span>
    );
  };

  const renderRoleChecklist = (
    selectedIds: string[],
    onToggle: (roleId: string) => void,
  ) => {
    const permPreview = computeEffectivePermCount(selectedIds);
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-semibold text-slate-700">
            Assign Roles (Multi-Select) *
          </Label>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
            {selectedIds.length} role(s) →{" "}
            {permPreview === "*"
              ? "Universal (*)"
              : `${permPreview} merged capabilities`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
          {assignableRoles.map((role) => {
            const checked = selectedIds.includes(role.id);
            const isCommon = COMMON_FEATURE_ROLE_NAMES.has(role.name);
            return (
              <label
                key={role.id}
                className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-all ${
                  checked
                    ? "bg-primary/5 border-primary ring-1 ring-primary/20"
                    : "bg-card hover:bg-muted/40 border-border"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(role.id)}
                  className="mt-0.5 rounded text-primary focus:ring-primary"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-bold text-foreground truncate">
                      {formatRoleLabel(role.name)}
                    </span>
                    {isCommon && (
                      <span className="shrink-0 px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800">
                        Preset
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 truncate">
                    {role.name} · {(role.permissions || []).length} perms
                  </div>
                  {role.description && (
                    <p className="text-[11px] text-muted-foreground line-clamp-2 mt-1">
                      {role.description}
                    </p>
                  )}
                </div>
              </label>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title="Admin Users, Common Roles & RBAC Governance"
        description="Onboard multi-role admin staff, assign common feature presets, and manage granular capabilities"
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleSyncPresets}
              disabled={syncingPresets}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-input text-xs font-semibold text-slate-700 hover:bg-muted transition-colors shadow-xs"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              {syncingPresets ? "Syncing..." : "Sync Common Roles"}
            </button>
            <button
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-input text-xs font-semibold text-slate-700 hover:bg-muted transition-colors shadow-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              onClick={() => {
                setShowCreateModal(true);
                setNewRoleName("");
                setNewRoleDescription("");
                setNewRolePermissions([]);
                setCreateError(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary text-xs font-semibold transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Custom Role
            </button>
            <button
              onClick={openCreateStaffModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors"
            >
              <UserPlus className="h-4 w-4" />
              Add Admin User
            </button>
          </div>
        }
      />

      {bannerMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between ${
            bannerMsg.type === "success"
              ? "bg-emerald-50 text-emerald-900 border-emerald-200"
              : "bg-destructive/5 text-destructive border-destructive/20"
          }`}
        >
          <span>{bannerMsg.text}</span>
          <button
            onClick={() => setBannerMsg(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap bg-slate-200/80 p-1 rounded-xl w-fit gap-1">
        <button
          onClick={() => setActiveTab("staff")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
            activeTab === "staff"
              ? "bg-card text-foreground shadow-xs"
              : "text-slate-600 hover:text-foreground"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Admin & Staff Users ({staffUsers.length})
        </button>
        <button
          onClick={() => setActiveTab("roles")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
            activeTab === "roles"
              ? "bg-card text-foreground shadow-xs"
              : "text-slate-600 hover:text-foreground"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          System, Preset & Custom Roles ({roles.filter((r) => r.name !== "STUDENT").length})
        </button>
        <button
          onClick={() => setActiveTab("permissions")}
          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
            activeTab === "permissions"
              ? "bg-card text-foreground shadow-xs"
              : "text-slate-600 hover:text-foreground"
          }`}
        >
          <Key className="h-3.5 w-3.5" />
          Granular Permissions Registry ({permissions.length})
        </button>
      </div>

      {loading ? (
        <div className="p-16 text-center text-slate-400">
          Loading admin users and security catalog...
        </div>
      ) : activeTab === "staff" ? (
        /* ==============================================================
           TAB 1: ADMIN & STAFF USERS DIRECTORY (MULTI-ROLE)
           ============================================================== */
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
                placeholder="Search admin users by name, email, phone, or role..."
                className="w-full pl-9 pr-4 py-2 text-xs bg-card border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                Filter by Role:
              </span>
              <select
                value={staffRoleFilter}
                onChange={(e) => setStaffRoleFilter(e.target.value)}
                className="px-3 py-2 text-xs bg-card border border-border rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="">All Staff Roles</option>
                {roles
                  .filter((r) => r.name !== "STUDENT")
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {formatRoleLabel(r.name)} ({r.name})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 border-b border-border uppercase font-semibold text-muted-foreground tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Admin / Staff Member</th>
                    <th className="px-5 py-3.5">Assigned Roles (Multi-Role)</th>
                    <th className="px-5 py-3.5">Effective Capabilities</th>
                    <th className="px-5 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStaff.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-5 py-12 text-center text-muted-foreground"
                      >
                        No admin or staff accounts match your filter. Click{" "}
                        <strong>Add Admin User</strong> to onboard a multi-role
                        staff member.
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((staff) => {
                      const isSelf = currentUser?.id === staff.id;
                      const staffIsSuperAdmin =
                        staff.role === "SUPER_ADMIN" ||
                        staff.assignedRoles.some((r) => r.name === "SUPER_ADMIN");
                      const lockedForViewer =
                        staffIsSuperAdmin && !viewerIsSuperAdmin;

                      return (
                        <tr
                          key={staff.id}
                          className="hover:bg-muted/30 transition-colors"
                        >
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-3">
                              <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0">
                                {getUserInitials(staff.fullName)}
                              </div>
                              <div>
                                <div className="font-bold text-foreground flex items-center gap-1.5">
                                  <span>{staff.fullName}</span>
                                  {isSelf && (
                                    <span className="px-1.5 py-0.2 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                                      You
                                    </span>
                                  )}
                                </div>
                                <div className="text-muted-foreground">
                                  {staff.email}
                                  {staff.phone ? ` · ${staff.phone}` : ""}
                                </div>
                                <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                                  Primary: {staff.role}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex flex-wrap gap-1.5">
                              {staff.assignedRoles.length > 0 ? (
                                staff.assignedRoles.map((r) => {
                                  const isCommon = COMMON_FEATURE_ROLE_NAMES.has(
                                    r.name,
                                  );
                                  const isRoot = r.name === "SUPER_ADMIN";
                                  return (
                                    <span
                                      key={r.id}
                                      title={r.name}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                        isRoot
                                          ? "bg-amber-50 text-amber-800 border-amber-200"
                                          : isCommon
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                            : "bg-primary/5 text-primary border-primary/20"
                                      }`}
                                    >
                                      <ShieldCheck className="h-3 w-3" />
                                      {formatRoleLabel(r.name)}
                                    </span>
                                  );
                                })
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-muted text-slate-700 border border-border">
                                  {formatRoleLabel(staff.role)} (Fallback)
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            {staff.effectivePermissions.includes("*") ? (
                              <span className="font-mono text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                All Permissions (*)
                              </span>
                            ) : (
                              <span className="font-mono text-[11px] text-slate-600 bg-muted px-2 py-0.5 rounded border border-border">
                                {staff.effectivePermissions.length} capabilities
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-center">
                            {staff.isActive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <CheckCircle2 className="h-3 w-3" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                <XCircle className="h-3 w-3" />
                                Suspended
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                onClick={() => openEditStaffModal(staff)}
                                disabled={lockedForViewer}
                                title={
                                  lockedForViewer
                                    ? "Only SUPER_ADMIN can edit a SUPER_ADMIN account"
                                    : "Edit assigned roles & profile"
                                }
                                className="px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                                Edit Roles
                              </button>
                              <button
                                onClick={() => handleQuickToggleStaffActive(staff)}
                                disabled={isSelf || lockedForViewer}
                                title={
                                  isSelf
                                    ? "You cannot deactivate your own account"
                                    : staff.isActive
                                      ? "Suspend staff login"
                                      : "Re-activate staff login"
                                }
                                className={`p-1.5 rounded-lg border text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors ${
                                  staff.isActive
                                    ? "border-rose-200 text-rose-600 hover:bg-rose-50"
                                    : "border-emerald-200 text-emerald-600 hover:bg-emerald-50"
                                }`}
                              >
                                <Power className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : activeTab === "roles" ? (
        /* ==============================================================
           TAB 2: SYSTEM, COMMON PRESET & CUSTOM ROLES
           ============================================================== */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {roles
            .filter((r) => r.name !== "STUDENT")
            .map((role) => {
              const lockedRole =
                role.name === "SUPER_ADMIN" && !viewerIsSuperAdmin;
              return (
                <div
                  key={role.id}
                  className="bg-card rounded-xl border border-border p-6 flex flex-col justify-between shadow-xs hover:border-input transition-all"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`h-9 w-9 shrink-0 rounded-xl flex items-center justify-center ${
                            COMMON_FEATURE_ROLE_NAMES.has(role.name)
                              ? "bg-emerald-50 text-emerald-600"
                              : role.isSystemRole
                                ? "bg-primary/5 text-primary"
                                : "bg-sky-50 text-sky-600"
                          }`}
                        >
                          <ShieldCheck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-foreground text-sm truncate">
                            {formatRoleLabel(role.name)}
                          </h3>
                          <span className="text-[11px] text-slate-400 font-mono block truncate">
                            {role.name} · {(role.permissions || []).length} perms
                          </span>
                        </div>
                      </div>

                      {renderRoleBadgeKind(role)}
                    </div>

                    <p className="text-xs text-muted-foreground mb-4 min-h-[32px]">
                      {role.description ||
                        "No custom description provided for this operational role."}
                    </p>

                    <div className="mb-3 text-[11px] font-semibold text-slate-600 flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      <span>
                        {role.assignedUsersCount ?? 0} user(s) assigned
                      </span>
                    </div>

                    {/* Capability tags snippet */}
                    <div className="flex flex-wrap gap-1.5 mb-6">
                      {(role.permissions || []).slice(0, 4).map((p) => (
                        <span
                          key={p.id}
                          className="px-2 py-0.5 rounded bg-muted/50 border border-border text-[10px] font-mono text-slate-600"
                        >
                          {p.slug}
                        </span>
                      ))}
                      {(role.permissions || []).length > 4 && (
                        <span className="px-2 py-0.5 rounded bg-muted/50 border border-border text-[10px] font-mono text-slate-400">
                          +{(role.permissions || []).length - 4} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleOpenEdit(role)}
                      disabled={lockedRole}
                      className="flex-1 py-1.5 px-3 rounded-lg border border-border hover:bg-muted/50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Edit Permissions
                    </button>
                    <button
                      onClick={() => {
                        setAssigningRole(role);
                        setAssignSearch("");
                        setTargetUserId("");
                        setUseManualUuid(false);
                        setAssignMsg(null);
                      }}
                      disabled={lockedRole}
                      className="py-1.5 px-3 rounded-lg bg-primary/5 hover:bg-primary/10 text-xs font-semibold text-primary flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Assign
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        /* ==============================================================
           TAB 3: PERMISSIONS REGISTRY
           ============================================================== */
        <div className="space-y-6">
          {Object.entries(permissionsByModule).map(([moduleName, perms]) => (
            <div
              key={moduleName}
              className="bg-card rounded-xl border border-border overflow-hidden shadow-xs"
            >
              <div className="px-6 py-4 bg-muted/50 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  <h3 className="font-bold text-foreground text-sm tracking-wide uppercase">
                    {moduleName} Module
                  </h3>
                </div>
                <span className="text-xs text-muted-foreground font-medium">
                  {perms.length} Permissions Defined
                </span>
              </div>

              <div className="divide-y divide-border/60">
                {perms.map((perm) => (
                  <div
                    key={perm.id}
                    className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-muted/50 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-7 w-7 rounded-lg bg-muted text-slate-600 flex items-center justify-center">
                        <Key className="h-3.5 w-3.5" />
                      </div>
                      <div>
                        <div className="font-mono text-xs font-bold text-foreground">
                          {perm.slug}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {perm.name}{" "}
                          {perm.description ? `— ${perm.description}` : ""}
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      Scope: {perm.module.toLowerCase()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==============================================================
          CREATE MULTI-ROLE ADMIN / STAFF USER MODAL
         ============================================================== */}
      <Dialog
        open={showCreateStaffModal}
        onOpenChange={(open) => !open && setShowCreateStaffModal(false)}
      >
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="max-w-2xl gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
        >
          <DialogTitle className="sr-only">Add Admin User</DialogTitle>
          <div className="bg-card rounded-xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-lg">
                    Add Multi-Role Admin / Staff User
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Create a staff login and combine multiple common or custom
                    roles
                  </p>
                </div>
              </div>
            </div>

            {staffFormError && (
              <div className="mt-4 p-3 rounded-lg bg-destructive/5 border border-destructive/20 text-xs text-destructive">
                {staffFormError}
              </div>
            )}

            <form
              onSubmit={handleCreateStaffUser}
              className="flex-1 overflow-y-auto py-4 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </Label>
                  <Input
                    type="text"
                    required
                    value={staffFullName}
                    onChange={(e) => setStaffFullName(e.target.value)}
                    placeholder="e.g. Farhana Rahman"
                    className="w-full text-sm"
                  />
                </div>
                <div>
                  <Label className="block text-xs font-semibold text-slate-700 mb-1">
                    Staff Email *
                  </Label>
                  <Input
                    type="email"
                    required
                    value={staffEmail}
                    onChange={(e) => setStaffEmail(e.target.value)}
                    placeholder="farhana@platform.local"
                    className="w-full text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <Label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Password * (min 8 chars)
                  </Label>
                  <Input
                    type="password"
                    required
                    minLength={8}
                    value={staffPassword}
                    onChange={(e) => setStaffPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full text-sm"
                  />
                </div>
                <div>
                  <Label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </Label>
                  <Input
                    type="tel"
                    value={staffPhone}
                    onChange={(e) => setStaffPhone(e.target.value)}
                    placeholder="+880 17..."
                    className="w-full text-sm"
                  />
                </div>
              </div>

              {renderRoleChecklist(staffRoleIds, toggleCreateStaffRole)}

              <div>
                <Label className="block text-xs font-semibold text-slate-700 mb-1">
                  Primary Account Type
                </Label>
                <select
                  value={staffPrimaryRole}
                  onChange={(e) => setStaffPrimaryRole(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-background border border-input rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {STAFF_PRIMARY_ROLE_OPTIONS.filter(
                    (opt) => viewerIsSuperAdmin || opt.value !== "SUPER_ADMIN",
                  ).map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sticky bottom-0 bg-card pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateStaffModal(false)}
                  disabled={staffSubmitting}
                  className="px-4 py-2 rounded-lg border border-input text-xs font-semibold text-slate-600 hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={staffSubmitting}
                  className="px-4 py-2 rounded-lg bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow-sm"
                >
                  {staffSubmitting
                    ? "Creating Admin User..."
                    : "Create Admin User"}
                </button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* ==============================================================
          EDIT MULTI-ROLE ADMIN / STAFF USER MODAL
         ============================================================== */}
      <Dialog
        open={!!editingStaff}
        onOpenChange={(open) => !open && setEditingStaff(null)}
      >
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="max-w-2xl gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
        >
          {editingStaff && (
            <>
              <DialogTitle className="sr-only">
                Edit Admin User & Roles
              </DialogTitle>
              <div className="bg-card rounded-xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[92vh] flex flex-col">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                      {getUserInitials(editingStaff.fullName)}
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-lg">
                        Edit Roles & Profile: {editingStaff.fullName}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {editingStaff.email}
                      </p>
                    </div>
                  </div>
                </div>

                {editStaffError && (
                  <div className="mt-4 p-3 rounded-lg bg-destructive/5 border border-destructive/20 text-xs text-destructive">
                    {editStaffError}
                  </div>
                )}

                <form
                  onSubmit={handleUpdateStaffUser}
                  className="flex-1 overflow-y-auto py-4 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name *
                      </Label>
                      <Input
                        type="text"
                        required
                        value={editStaffName}
                        onChange={(e) => setEditStaffName(e.target.value)}
                        className="w-full text-sm"
                      />
                    </div>
                    <div>
                      <Label className="block text-xs font-semibold text-slate-700 mb-1">
                        Phone Number
                      </Label>
                      <Input
                        type="tel"
                        value={editStaffPhone}
                        onChange={(e) => setEditStaffPhone(e.target.value)}
                        className="w-full text-sm"
                      />
                    </div>
                  </div>

                  {renderRoleChecklist(editStaffRoleIds, toggleEditStaffRole)}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <Label className="block text-xs font-semibold text-slate-700 mb-1">
                        Primary Account Type
                      </Label>
                      <select
                        value={editStaffPrimaryRole}
                        onChange={(e) =>
                          setEditStaffPrimaryRole(e.target.value)
                        }
                        className="w-full px-3 py-2 text-xs bg-background border border-input rounded-lg text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                      >
                        {STAFF_PRIMARY_ROLE_OPTIONS.filter(
                          (opt) =>
                            opt.value !== "" &&
                            (viewerIsSuperAdmin || opt.value !== "SUPER_ADMIN"),
                        ).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <Label className="block text-xs font-semibold text-slate-700 mb-1">
                        Reset Password (optional)
                      </Label>
                      <Input
                        type="password"
                        value={editStaffPassword}
                        onChange={(e) => setEditStaffPassword(e.target.value)}
                        placeholder="Leave blank to keep unchanged"
                        className="w-full text-sm"
                      />
                    </div>
                  </div>

                  {currentUser?.id !== editingStaff.id && (
                    <label className="flex items-center gap-2.5 p-3 rounded-xl border border-border bg-muted/30 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editStaffActive}
                        onChange={(e) => setEditStaffActive(e.target.checked)}
                        className="rounded text-primary focus:ring-primary"
                      />
                      <div>
                        <div className="text-xs font-semibold text-foreground">
                          Account Active (Allow Admin Portal Sign-In)
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          Unchecking immediately revokes active sessions and
                          blocks login.
                        </div>
                      </div>
                    </label>
                  )}

                  <div className="sticky bottom-0 bg-card pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingStaff(null)}
                      disabled={editStaffSubmitting}
                      className="px-4 py-2 rounded-lg border border-input text-xs font-semibold text-slate-600 hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editStaffSubmitting}
                      className="px-4 py-2 rounded-lg bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow-sm"
                    >
                      {editStaffSubmitting
                        ? "Saving Changes..."
                        : "Save Roles & Profile"}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Role Permissions Modal */}
      <Dialog
        open={!!editingRole}
        onOpenChange={(open) => !open && setEditingRole(null)}
      >
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="max-w-2xl gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
        >
          {editingRole && (
            <>
              <DialogTitle className="sr-only">
                Edit Role Permissions
              </DialogTitle>
              <div className="bg-card rounded-xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-foreground text-lg">
                        Edit Permissions: {formatRoleLabel(editingRole.name)}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Select granular privileges granted to users holding{" "}
                        <span className="font-mono">{editingRole.name}</span>
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/5 text-primary">
                    {editPermissionsList.length} Selected
                  </span>
                </div>

                {editError && (
                  <div className="mt-4 p-3 rounded-lg bg-destructive/5 border border-destructive/20 text-xs text-destructive">
                    {editError}
                  </div>
                )}

                <form
                  onSubmit={handleSaveRolePermissions}
                  className="flex-1 overflow-y-auto py-4 space-y-6"
                >
                  {Object.entries(permissionsByModule).map(
                    ([moduleName, perms]) => {
                      const allSelected = perms.every((p) =>
                        editPermissionsList.includes(p.id),
                      );
                      return (
                        <div
                          key={moduleName}
                          className="border border-border rounded-xl p-4"
                        >
                          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                            <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                              {moduleName}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                toggleModulePermissionsInEdit(moduleName)
                              }
                              className="text-xs font-semibold text-primary hover:text-primary"
                            >
                              {allSelected ? "Deselect All" : "Select All"}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {perms.map((p) => {
                              const checked = editPermissionsList.includes(
                                p.id,
                              );
                              return (
                                <Label
                                  key={p.id}
                                  className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                                    checked
                                      ? "bg-primary/5 border-primary/30"
                                      : "hover:bg-muted/50 border-border"
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleEditPermission(p.id)}
                                    className="mt-0.5 rounded text-primary focus:ring-ring"
                                  />
                                  <div>
                                    <div className="font-mono text-xs font-semibold text-foreground">
                                      {p.slug}
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">
                                      {p.name}
                                    </div>
                                  </div>
                                </Label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    },
                  )}

                  <div className="sticky bottom-0 bg-card pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditingRole(null)}
                      disabled={editSubmitting}
                      className="px-4 py-2 rounded-lg border border-input text-xs font-semibold text-slate-600 hover:bg-muted"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSubmitting}
                      className="px-4 py-2 rounded-lg bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow-sm"
                    >
                      {editSubmitting ? "Saving..." : "Save Role Permissions"}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Custom Role Modal */}
      <Dialog
        open={!!showCreateModal}
        onOpenChange={(open) => !open && setShowCreateModal(false)}
      >
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="max-w-2xl gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
        >
          <DialogTitle className="sr-only">Create Custom Role</DialogTitle>
          <div className="bg-card rounded-xl max-w-2xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-foreground text-lg">
                    Create Custom Security Role
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Define tailored permissions for your operational staff
                  </p>
                </div>
              </div>
            </div>

            {createError && (
              <div className="mt-4 p-3 rounded-lg bg-destructive/5 border border-destructive/20 text-xs text-destructive">
                {createError}
              </div>
            )}

            <form
              onSubmit={handleCreateRole}
              className="flex-1 overflow-y-auto py-4 space-y-5"
            >
              <div>
                <Label className="block text-xs font-semibold text-slate-700 mb-1">
                  Role Name *
                </Label>
                <Input
                  type="text"
                  required
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  placeholder="e.g. WAREHOUSE_DISPATCH_LEAD"
                  className="w-full text-sm"
                />
              </div>

              <div>
                <Label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </Label>
                <Textarea
                  rows={2}
                  value={newRoleDescription}
                  onChange={(e) => setNewRoleDescription(e.target.value)}
                  placeholder="Describe scope of responsibility and delegated authorities..."
                  className="w-full text-sm"
                />
              </div>

              <div className="space-y-4">
                <Label className="block text-xs font-semibold text-slate-700">
                  Assign Capabilities ({newRolePermissions.length} selected)
                </Label>

                {Object.entries(permissionsByModule).map(
                  ([moduleName, perms]) => {
                    const allSelected = perms.every((p) =>
                      newRolePermissions.includes(p.id),
                    );
                    return (
                      <div
                        key={moduleName}
                        className="border border-border rounded-xl p-4"
                      >
                        <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
                          <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                            {moduleName}
                          </span>
                          <button
                            type="button"
                            onClick={() => toggleModuleInNewRole(moduleName)}
                            className="text-xs font-semibold text-sky-600 hover:text-sky-800"
                          >
                            {allSelected ? "Deselect All" : "Select All"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {perms.map((p) => {
                            const checked = newRolePermissions.includes(p.id);
                            return (
                              <Label
                                key={p.id}
                                className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                                  checked
                                    ? "bg-sky-50/50 border-sky-200"
                                    : "hover:bg-muted/50 border-border"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleNewPermission(p.id)}
                                  className="mt-0.5 rounded text-sky-600 focus:ring-sky-500"
                                />
                                <div>
                                  <div className="font-mono text-xs font-semibold text-foreground">
                                    {p.slug}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {p.name}
                                  </div>
                                </div>
                              </Label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  },
                )}
              </div>

              <div className="sticky bottom-0 bg-card pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createSubmitting}
                  className="px-4 py-2 rounded-lg border border-input text-xs font-semibold text-slate-600 hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="px-4 py-2 rounded-lg bg-sky-600 text-xs font-semibold text-white hover:bg-sky-700 shadow-sm"
                >
                  {createSubmitting ? "Creating..." : "Create Custom Role"}
                </button>
              </div>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      {/* Assign Role to User Modal (Searchable Staff Picker + Manual UUID Fallback) */}
      <Dialog
        open={!!assigningRole}
        onOpenChange={(open) => !open && setAssigningRole(null)}
      >
        <DialogContent
          hideClose
          aria-describedby={undefined}
          className="max-w-md gap-0 overflow-visible border-0 bg-transparent p-0 shadow-none"
        >
          {assigningRole && (
            <>
              <DialogTitle className="sr-only">Assign Role to User</DialogTitle>
              <div className="bg-card rounded-xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <UserCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-foreground text-lg">
                      Assign Role to Staff Member
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Role: {formatRoleLabel(assigningRole.name)} (
                      {assigningRole.name})
                    </p>
                  </div>
                </div>

                {assignMsg && (
                  <div
                    className={`p-3 rounded-lg text-xs ${
                      assignMsg.type === "success"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-destructive/5 text-red-800 border border-destructive/20"
                    }`}
                  >
                    {assignMsg.text}
                  </div>
                )}

                <form onSubmit={handleAssignRole} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-slate-700">
                      {useManualUuid
                        ? "User ID (UUID) *"
                        : "Select Staff User *"}
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setUseManualUuid((v) => !v);
                        setTargetUserId("");
                      }}
                      className="text-[11px] font-semibold text-primary hover:underline"
                    >
                      {useManualUuid
                        ? "Pick from staff list"
                        : "Enter UUID manually"}
                    </button>
                  </div>

                  {useManualUuid ? (
                    <Input
                      type="text"
                      required
                      value={targetUserId}
                      onChange={(e) => setTargetUserId(e.target.value)}
                      placeholder="Enter User UUID to grant role..."
                      className="w-full text-sm font-mono"
                    />
                  ) : (
                    <div className="space-y-2">
                      <Input
                        type="text"
                        value={assignSearch}
                        onChange={(e) => setAssignSearch(e.target.value)}
                        placeholder="Filter staff by name or email..."
                        className="w-full text-xs"
                      />
                      <div className="max-h-52 overflow-y-auto rounded-xl border border-border divide-y divide-border">
                        {staffUsers
                          .filter((u) => {
                            if (!assignSearch.trim()) return true;
                            const q = assignSearch.trim().toLowerCase();
                            return (
                              u.fullName.toLowerCase().includes(q) ||
                              u.email.toLowerCase().includes(q)
                            );
                          })
                          .map((u) => {
                            const alreadyHas = u.assignedRoles.some(
                              (r) => r.id === assigningRole.id,
                            );
                            const selected = targetUserId === u.id;
                            return (
                              <button
                                type="button"
                                key={u.id}
                                disabled={alreadyHas}
                                onClick={() => setTargetUserId(u.id)}
                                className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 text-xs transition-colors ${
                                  alreadyHas
                                    ? "bg-muted/30 opacity-60 cursor-not-allowed"
                                    : selected
                                      ? "bg-primary/10 text-primary font-semibold"
                                      : "hover:bg-muted/50"
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-foreground truncate">
                                    {u.fullName}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground truncate">
                                    {u.email}
                                  </div>
                                </div>
                                {alreadyHas ? (
                                  <span className="shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Assigned
                                  </span>
                                ) : selected ? (
                                  <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded bg-primary text-primary-foreground">
                                    Selected
                                  </span>
                                ) : null}
                              </button>
                            );
                          })}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setAssigningRole(null)}
                      disabled={assignSubmitting}
                      className="px-4 py-2 rounded-lg border border-input text-xs font-semibold text-slate-600 hover:bg-muted"
                    >
                      Close
                    </button>
                    <button
                      type="submit"
                      disabled={assignSubmitting || !targetUserId.trim()}
                      className="px-4 py-2 rounded-lg bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90 shadow-sm disabled:opacity-50"
                    >
                      {assignSubmitting
                        ? "Assigning..."
                        : "Grant Role Assignment"}
                    </button>
                  </div>
                </form>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
