"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";

type AdminMenuKey = "service" | "cauta-componente" | "admin-users" | "applications" | "builds" | "personal-finances";

const ADMIN_MENU_OPTIONS: { key: AdminMenuKey; label: string; icon: string }[] = [
  { key: "service", label: "Service", icon: "🔧" },
  { key: "cauta-componente", label: "Caută componente", icon: "🔍" },
  { key: "admin-users", label: "User Management", icon: "👥" },
  { key: "applications", label: "Aplicații Job", icon: "💼" },
  { key: "builds", label: "Build-uri", icon: "📦" },
  { key: "personal-finances", label: "Finanțe personale", icon: "💰" },
];

function AdminUsersPageContent() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  // Custom confirmation modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
  });

  useEffect(() => {
    const checkAuth = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
      if (profile?.role !== "admin") {
        router.push("/home");
        return;
      }
      setIsAdmin(true);
      await fetchUsers();
    };
    checkAuth();
  }, [router]);

  const fetchUsers = async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, role, is_active, admin_menu_access")
      .order("id", { ascending: false });
    if (!error && data) setUsers(data);
    setLoading(false);
  };

  const openEdit = (user: any) => {
    setEditingUser({ ...user });
  };

  const closeEdit = () => {
    setEditingUser(null);
  };

  const toggleMenuAccess = (key: AdminMenuKey) => {
    if (!editingUser) return;
    const currentAccess = editingUser.admin_menu_access || {};
    setEditingUser({
      ...editingUser,
      admin_menu_access: {
        ...currentAccess,
        [key]: !currentAccess[key],
      },
    });
  };

  const handleSave = async () => {
    if (!editingUser) return;
    setEditLoading(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        email: editingUser.email,
        role: editingUser.role,
        is_active: editingUser.is_active,
        admin_menu_access: editingUser.admin_menu_access || {},
      })
      .eq("id", editingUser.id);

    if (!error) {
      await fetchUsers();
      closeEdit();
    }
    setEditLoading(false);
  };

  const executeDelete = async (userId: string) => {
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;

    const res = await fetch("/api/admin/users/bulk-delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ userIds: [userId] }),
    });

    if (res.ok) {
      setSelectedUserIds((prev) => prev.filter((id) => id !== userId));
      await fetchUsers();
    } else {
      const data = await res.json();
      alert(data.error || "Eroare la ștergerea utilizatorului");
    }
  };

  const handleDelete = (userId: string, email: string) => {
    setConfirmModal({
      isOpen: true,
      title: "Șterge Utilizator",
      message: `Ești sigur că vrei să ștergi utilizatorul "${email}"? Această acțiune este ireversibilă.`,
      onConfirm: () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        executeDelete(userId);
      },
    });
  };

  const toggleActive = async (userId: string, current: boolean) => {
    await supabase.from("profiles").update({ is_active: !current }).eq("id", userId);
    await fetchUsers();
  };

  const toggleSelectAll = () => {
    if (selectedUserIds.length === users.length) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(users.map((u) => u.id));
    }
  };

  const toggleSelectUser = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const executeBulkDelete = async () => {
    setBulkDeleting(true);
    const session = await supabase.auth.getSession();
    const token = session.data.session?.access_token;

    try {
      const res = await fetch("/api/admin/users/bulk-delete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userIds: selectedUserIds }),
      });

      if (res.ok) {
        setSelectedUserIds([]);
        await fetchUsers();
      } else {
        const data = await res.json();
        alert(data.error || "Eroare la ștergerea în masă");
      }
    } catch {
      alert("A apărut o eroare de rețea.");
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleBulkDelete = () => {
    if (selectedUserIds.length === 0) return;
    setConfirmModal({
      isOpen: true,
      title: "Ștergere În Masă",
      message: `Ești sigur că vrei să ștergi cei ${selectedUserIds.length} utilizatori selectați și toate datele lor?`,
      onConfirm: () => {
        setConfirmModal(prev => ({ ...prev, isOpen: false }));
        executeBulkDelete();
      },
    });
  };

  if (!isAdmin) return null;
  if (loading) return <div className="space-bg flex h-dvh items-center justify-center">Loading...</div>;

  return (
    <div className="space-bg min-h-screen py-12 px-4">
      <div className="mx-auto max-w-6xl">
        <Link href="/service" className="mb-6 inline-flex items-center gap-2 text-white/70 hover:text-white">
          ← Înapoi la Admin
        </Link>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <h1 className="text-3xl font-bold text-white">Administrare Utilizatori ({users.length})</h1>
          {selectedUserIds.length > 0 && (
            <button
              onClick={handleBulkDelete}
              disabled={bulkDeleting}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50 transition-colors shadow-lg shadow-red-600/20"
            >
              <span>🗑️</span>
              <span>{bulkDeleting ? "Se șterg..." : `Șterge selectat (${selectedUserIds.length})`}</span>
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70 w-12">
                  <input
                    type="checkbox"
                    checked={users.length > 0 && selectedUserIds.length === users.length}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-white/20 bg-white/10 text-blue-500 focus:ring-blue-500 cursor-pointer"
                  />
                </th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Utilizator</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Email</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Rol</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Status</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Acces Admin Menu</th>
                <th className="px-6 py-4 text-right text-sm font-medium text-white/70">Acțiuni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {users.map((user) => {
                const isSelected = selectedUserIds.includes(user.id);
                return (
                  <tr key={user.id} className={`hover:bg-white/5 ${isSelected ? "bg-white/10" : ""}`}>
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectUser(user.id)}
                        className="h-4 w-4 rounded border-white/20 bg-white/10 text-blue-500 focus:ring-blue-500 cursor-pointer"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white/50 text-sm font-medium">
                          {user.email?.[0]?.toUpperCase() || "?"}
                        </div>
                        <span className="text-white">{user.email.split("@")[0]}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-white/80">{user.email}</td>
                    <td className="px-6 py-4">
                      <span className={`${user.role === "admin" ? "text-purple-400" : "text-blue-400"} font-medium capitalize`}>{user.role}</span>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => toggleActive(user.id, user.is_active ?? true)}
                        className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${user.is_active ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {user.is_active ? "Activ" : "Inactiv"}
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-2">
                        {ADMIN_MENU_OPTIONS.map((opt) => (
                          <span
                            key={opt.key}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${(user.admin_menu_access?.[opt.key] ? "bg-blue-500/20 text-blue-400" : "bg-white/10 text-white/50")}`}
                          >
                            <span>{opt.icon}</span>
                            <span>{opt.label}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEdit(user)}
                          className="text-white/70 hover:text-white text-sm"
                        >
                          Editează
                        </button>
                        <button
                          onClick={() => handleDelete(user.id, user.email)}
                          className="text-red-400 hover:text-red-300 text-sm"
                        >
                          Șterge
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {users.length === 0 && (
            <div className="px-6 py-12 text-center text-white/50">Niciun utilizator găsit</div>
          )}
        </div>

        {/* Edit Modal */}
        {editingUser && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={closeEdit}>
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-black/80 backdrop-blur-xl p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
              <h2 className="mb-6 text-xl font-bold text-white">Editează Utilizator</h2>
              <div className="space-y-4">
                <div>
                  <label className="block mb-1 text-sm font-medium text-white/70">Email</label>
                  <input
                    type="email"
                    value={editingUser.email || ""}
                    onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                    className="w-full rounded bg-white/10 px-4 py-3 text-white placeholder-white/40 border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block mb-1 text-sm font-medium text-white/70">Rol</label>
                  <select
                    value={editingUser.role}
                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                    className="w-full rounded bg-white/10 px-4 py-3 text-white border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block mb-1 text-sm font-medium text-white/70">Status</label>
                  <select
                    value={String(editingUser.is_active ?? true)}
                    onChange={(e) => setEditingUser({ ...editingUser, is_active: e.target.value === "true" })}
                    className="w-full rounded bg-white/10 px-4 py-3 text-white border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="true">Activ</option>
                    <option value="false">Inactiv</option>
                  </select>
                </div>

                {/* Admin Menu Access */}
                <div>
                  <label className="block mb-2 text-sm font-medium text-white/70">Acces Meniu Admin</label>
                  <div className="space-y-2">
                    {ADMIN_MENU_OPTIONS.map((opt) => (
                      <label key={opt.key} className="flex items-center gap-3 px-3 py-2 rounded hover:bg-white/5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editingUser.admin_menu_access?.[opt.key] === true}
                          onChange={() => toggleMenuAccess(opt.key)}
                          className="h-4 w-4 rounded border-white/20 bg-white/10 text-blue-500 focus:ring-blue-500"
                        />
                        <span className="text-lg">{opt.icon}</span>
                        <span className="text-white">{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={closeEdit}
                  className="flex-1 rounded bg-white/10 px-4 py-3 text-white font-medium hover:bg-white/20"
                >
                  Anulează
                </button>
                <button
                  onClick={handleSave}
                  disabled={editLoading}
                  className="flex-1 rounded bg-blue-600 px-4 py-3 text-white font-medium hover:bg-blue-500 disabled:opacity-50"
                >
                  {editLoading ? "Se salvează..." : "Salvează"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Custom Confirmation Modal */}
        {confirmModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
            <div className="w-full max-w-md rounded-2xl border border-white/10 bg-black/90 backdrop-blur-xl p-6 shadow-2xl animate-in fade-in zoom-in duration-200">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 text-lg">
                  ⚠️
                </div>
                <h3 className="text-xl font-bold text-white">{confirmModal.title}</h3>
              </div>
              <p className="text-gray-300 mb-6 text-sm leading-relaxed">{confirmModal.message}</p>
              <div className="flex gap-3">
                <button
                  onClick={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                  className="flex-1 rounded-xl bg-white/10 px-4 py-3 text-white font-medium hover:bg-white/20 transition-colors"
                >
                  Anulează
                </button>
                <button
                  onClick={confirmModal.onConfirm}
                  className="flex-1 rounded-xl bg-red-600 px-4 py-3 text-white font-medium hover:bg-red-500 transition-colors shadow-lg shadow-red-600/30"
                >
                  Confirmă Ștergerea
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <ProtectedRoute role="admin" adminMenuKey="admin-users">
      <AdminUsersPageContent />
    </ProtectedRoute>
  );
}
