"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { CheckCircle2, Users, ShieldCheck, LogOut } from "lucide-react";

export default function AdminApp() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [token, setToken] = useState("");
  const [tools, setTools] = useState([]);
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState("");
  const [draftRole, setDraftRole] = useState("user");
  const [draftAccess, setDraftAccess] = useState([]);
  const [status, setStatus] = useState("");
  const [isAdminDenied, setIsAdminDenied] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [toolForm, setToolForm] = useState({
    name: "",
    toolKey: "",
    category: "",
    url: "",
    iconPath: "",
    role: "all",
  });
  const [editingToolId, setEditingToolId] = useState("");

  const visibleUsers = useMemo(
    () => users.filter((u) => u.role !== "admin"),
    [users]
  );

  const selectedUser = useMemo(
    () => visibleUsers.find((u) => u._id === selectedUserId),
    [visibleUsers, selectedUserId]
  );

  const isUserAccessDirty = useMemo(() => {
    if (!selectedUser) return false;
    const roleChanged = (selectedUser.role || "user") !== draftRole;
    const original = selectedUser.toolAccess || [];
    const draftSet = new Set(draftAccess);
    if (original.length !== draftSet.size) return true;
    const accessChanged = original.some((id) => !draftSet.has(id));
    return roleChanged || accessChanged;
  }, [selectedUser, draftRole, draftAccess]);

  const isToolFormDirty = useMemo(() => {
    if (!editingToolId) {
      return Boolean(
        toolForm.name.trim() ||
          toolForm.toolKey.trim() ||
          toolForm.category.trim() ||
          toolForm.url.trim() ||
          toolForm.iconPath.trim() ||
          toolForm.role !== "all"
      );
    }
    const current = tools.find((t) => t._id === editingToolId);
    if (!current) return false;
    return (
      (current.name || "") !== toolForm.name ||
      (current.toolKey || "") !== toolForm.toolKey ||
      (current.category || "") !== toolForm.category ||
      (current.url || "") !== toolForm.url ||
      (current.iconPath || "") !== toolForm.iconPath ||
      (current.role || "all") !== toolForm.role
    );
  }, [editingToolId, toolForm, tools]);

  const userInitials = useMemo(() => {
    if (!user?.displayName) return "TF";
    const parts = user.displayName.trim().split(/\s+/);
    const first = parts[0]?.[0] || "";
    const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : "";
    return `${first}${last}`.toUpperCase() || "TF";
  }, [user]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setIsAuthLoading(false);
      if (!currentUser) {
        router.push("/login");
        return;
      }
      const idToken = await currentUser.getIdToken();
      localStorage.setItem("token", idToken);
      setToken(idToken);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    const load = async () => {
      if (!token) return;
      setIsLoading(true);
      try {
        const [toolsRes, usersRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/tools`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/users`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (toolsRes.status === 403 || usersRes.status === 403) {
          setStatus("Admin access required.");
          setIsAdminDenied(true);
          setIsLoading(false);
          return;
        }

        const [toolsData, usersData] = await Promise.all([
          toolsRes.json(),
          usersRes.json(),
        ]);

        setTools(toolsData);
        setUsers(usersData);
        const firstNonAdmin = usersData.find((u) => u.role !== "admin");
        if (firstNonAdmin && !selectedUserId) {
          setSelectedUserId(firstNonAdmin._id);
        }
      } catch (error) {
        console.error(error);
        setStatus("Failed to load admin data.");
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [selectedUserId, token]);

  useEffect(() => {
    if (!selectedUser) return;
    setDraftRole(selectedUser.role || "user");
    setDraftAccess(selectedUser.toolAccess || []);
  }, [selectedUserId, selectedUser]);

  const toggleAccess = (toolId) => {
    setDraftAccess((prev) =>
      prev.includes(toolId)
        ? prev.filter((id) => id !== toolId)
        : [...prev, toolId]
    );
  };

  const handleToolFieldChange = (field, value) => {
    setToolForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleEditTool = (tool) => {
    setEditingToolId(tool._id);
    setToolForm({
      name: tool.name || "",
      toolKey: tool.toolKey || "",
      category: tool.category || "",
      url: tool.url || "",
      iconPath: tool.iconPath || "",
      role: tool.role || "all",
    });
  };

  const resetToolForm = () => {
    setEditingToolId("");
    setToolForm({
      name: "",
      toolKey: "",
      category: "",
      url: "",
      iconPath: "",
      role: "all",
    });
  };

  const handleSaveTool = async () => {
    if (!isToolFormDirty) return;
    if (!toolForm.name || !toolForm.category || !toolForm.url) {
      setStatus("Tool name, category, and url are required.");
      return;
    }

    setIsSaving(true);
    setStatus("");
    try {
      const endpoint = editingToolId
        ? `${process.env.NEXT_PUBLIC_API_URL}/api/admin/tools/${editingToolId}`
        : `${process.env.NEXT_PUBLIC_API_URL}/api/admin/tools`;
      const method = editingToolId ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(toolForm),
      });

      if (!res.ok) {
        throw new Error("Failed to save tool");
      }

      const saved = await res.json();

      setTools((prev) => {
        if (editingToolId) {
          return prev.map((t) => (t._id === saved._id ? saved : t));
        }
        return [...prev, saved].sort((a, b) =>
          a.name.localeCompare(b.name)
        );
      });

      resetToolForm();
      setStatus("Tool saved.");
    } catch (error) {
      console.error(error);
      setStatus("Failed to save tool.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    if (!selectedUser || !isUserAccessDirty) return;
    setIsSaving(true);
    setStatus("");
    try {
      const [roleRes, accessRes] = await Promise.all([
        fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/admin/users/${selectedUser._id}/role`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ role: draftRole }),
          }
        ),
        fetch(
          `${process.env.NEXT_PUBLIC_API_URL}/api/admin/users/${selectedUser._id}/access`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ toolAccess: draftAccess }),
          }
        ),
      ]);

      if (!roleRes.ok || !accessRes.ok) {
        throw new Error("Failed to save changes");
      }

      const updated = await roleRes.json();
      const updatedAccess = await accessRes.json();

      setUsers((prev) =>
        prev.map((u) =>
          u._id === selectedUser._id
            ? { ...u, role: updated.role, toolAccess: updatedAccess.toolAccess }
            : u
        )
      );

      setStatus("Changes saved.");
    } catch (error) {
      console.error(error);
      setStatus("Failed to save changes.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error(error);
    } finally {
      localStorage.removeItem("token");
      router.push("/login");
    }
  };

  if (!isAuthLoading && isAdminDenied) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-white via-rose-50/60 to-white text-gray-900">
        <div className="mx-auto flex min-h-screen w-full max-w-4xl items-center justify-center px-6 py-12">
          <div className="w-full max-w-md rounded-3xl border border-rose-100 bg-white/95 p-8 text-center shadow-[0_20px_60px_rgba(15,23,42,0.12)]">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-rose-400">
              Access Denied
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-slate-900">
              Admins only
            </h1>
            <p className="mt-3 text-sm text-slate-500">
              Your account doesn’t have permission to view the admin console.
              If you believe this is a mistake, contact the system admin.
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-3 text-xs font-semibold uppercase tracking-wide text-white"
            >
              <LogOut className="h-4 w-4" />
              Return to login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-sky-50/60 to-white text-gray-900">
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
              <Image
                src="/icons/transparent.png"
                alt="Launchpad logo"
                width={36}
                height={36}
                className="h-9 w-9 object-contain"
              />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                Launchpad Admin
              </p>
              <h1 className="text-xl font-semibold">Permissions Console</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/90 px-3 py-1.5 text-sm shadow-[0_10px_30px_rgba(15,23,42,0.08)]">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">
                {userInitials}
              </span>
              <span className="text-xs text-slate-600">
                {user?.email || "Admin"}
              </span>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-sky-100 text-sky-700">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-semibold">User Access</h2>
            <p className="text-sm text-slate-500">
              Control tool visibility per user. Admins see everything.
            </p>
          </div>
        </div>

        {status && (
          <div className="mb-6 rounded-2xl border border-slate-200 bg-white/90 px-4 py-3 text-sm text-slate-700 shadow-[0_10px_30px_rgba(15,23,42,0.06)]">
            {status}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <section className="rounded-3xl border border-slate-200 bg-white/95 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Users
              </h3>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <Users className="h-4 w-4" />
                {visibleUsers.length}
              </span>
            </div>
            <div className="space-y-2">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, index) => (
                  <div
                    key={`user-skeleton-${index}`}
                    className="h-12 rounded-2xl bg-slate-100 animate-pulse"
                  />
                ))
              ) : (
                visibleUsers.map((u) => (
                  <button
                    key={u._id}
                    type="button"
                    onClick={() => setSelectedUserId(u._id)}
                    className={`w-full rounded-2xl border px-3 py-2 text-left text-sm transition ${
                      selectedUserId === u._id
                        ? "border-sky-200 bg-sky-50 text-slate-900"
                        : "border-transparent bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <p className="font-medium">{u.displayName || u.email}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
            {!selectedUser ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                Select a user to manage access.
              </div>
            ) : (
              <>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Selected User
                    </p>
                    <h3 className="text-lg font-semibold">
                      {selectedUser.displayName || selectedUser.email}
                    </h3>
                    <p className="text-sm text-slate-500">
                      {selectedUser.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Role
                    </label>
                    <select
                      value={draftRole}
                      onChange={(e) => setDraftRole(e.target.value)}
                      className="rounded-full border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="admin">Admin</option>
                      <option value="user">User</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <label
                      key={tool._id}
                      className={`flex cursor-pointer items-center justify-between rounded-2xl border px-4 py-3 text-sm transition ${
                        draftAccess.includes(tool.toolKey || tool._id)
                          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span>{tool.name}</span>
                      <input
                        type="checkbox"
                        className="h-4 w-4"
                        checked={draftAccess.includes(tool.toolKey || tool._id)}
                        onChange={() => toggleAccess(tool.toolKey || tool._id)}
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-6 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={isSaving || !isUserAccessDirty}
                    className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isSaving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>

        <section className="mt-8 rounded-3xl border border-slate-200 bg-white/95 p-6 shadow-[0_18px_50px_rgba(15,23,42,0.08)]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Tools Manager</h3>
              <p className="text-sm text-slate-500">
                Add new tools or edit existing ones in the database.
              </p>
            </div>
            <button
              type="button"
              onClick={resetToolForm}
              className="rounded-full border border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              New Tool
            </button>
          </div>

          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Name
                  </label>
                  <input
                    value={toolForm.name}
                    onChange={(e) => handleToolFieldChange("name", e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="e.g. Notion"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Tool Key
                  </label>
                  <input
                    value={toolForm.toolKey}
                    onChange={(e) =>
                      handleToolFieldChange("toolKey", e.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="e.g. google-sheets"
                  />
                  <p className="mt-1 text-xs text-slate-400">
                    Unique id used for permissions. Leave blank to auto-generate.
                  </p>
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Category
                  </label>
                  <input
                    value={toolForm.category}
                    onChange={(e) =>
                      handleToolFieldChange("category", e.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="e.g. Documentation"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    URL
                  </label>
                  <input
                    value={toolForm.url}
                    onChange={(e) => handleToolFieldChange("url", e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="https://"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Icon Path
                  </label>
                  <input
                    value={toolForm.iconPath}
                    onChange={(e) =>
                      handleToolFieldChange("iconPath", e.target.value)
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="/icons/your-icon.svg"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Role
                  </label>
                  <select
                    value={toolForm.role}
                    onChange={(e) => handleToolFieldChange("role", e.target.value)}
                    className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="all">All</option>
                    <option value="admin">Admin</option>
                    <option value="user">User</option>
                  </select>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleSaveTool}
                  disabled={isSaving || !isToolFormDirty}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-white disabled:opacity-60"
                >
                  {editingToolId ? "Update Tool" : "Add Tool"}
                </button>
                {editingToolId && (
                  <button
                    type="button"
                    onClick={resetToolForm}
                    className="text-xs font-semibold uppercase tracking-wide text-slate-500"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                  Tools
                </h4>
                <span className="text-xs text-slate-500">
                  {tools.length} total
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {isLoading ? (
                  Array.from({ length: 6 }).map((_, index) => (
                    <div
                      key={`tool-skeleton-${index}`}
                      className="h-14 rounded-2xl bg-slate-100 animate-pulse"
                    />
                  ))
                ) : (
                  tools.map((tool) => (
                    <button
                      key={tool._id}
                      type="button"
                      onClick={() => handleEditTool(tool)}
                      className={`rounded-2xl border px-3 py-2 text-left text-sm transition ${
                        editingToolId === tool._id
                          ? "border-sky-200 bg-sky-50 text-slate-900"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <p className="font-medium">{tool.name}</p>
                      <p className="text-xs text-slate-500">{tool.category}</p>
                      <p className="text-[11px] text-slate-400">
                        Key: {tool.toolKey || "—"}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
