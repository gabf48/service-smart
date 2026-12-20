"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Link from "next/link";
import ProtectedRoute from "@/components/ProtectedRoute";

type AdminMenuKey = "service" | "cauta-componente" | "admin-users" | "applications" | "builds";

const ADMIN_MENU_OPTIONS: { key: AdminMenuKey; label: string; icon: string }[] = [
  { key: "service", label: "Service", icon: "🔧" },
  { key: "cauta-componente", label: "Caută componente", icon: "🔍" },
  { key: "admin-users", label: "User Management", icon: "👥" },
  { key: "applications", label: "Aplicații Job", icon: "💼" },
  { key: "builds", label: "Build-uri", icon: "📦" },
];

function AdminUsersPageContent() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);
  const [editLoading, setEditLoading] = useState(false);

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

  const handleDelete = async (userId: string) => {
    if (!confirm("Ștergi acest utilizator?")) return;
    await supabase.auth.admin.deleteUser(userId);
    await fetchUsers();
  };

  const toggleActive = async (userId: string, current: boolean) => {
    await supabase.from("profiles").update({ is_active: !current }).eq("id", userId);
    await fetchUsers();
  };

  if (!isAdmin) return null;
  if (loading) return <div className="space-bg flex h-dvh items-center justify-center">Loading...</div>;

  return (
    <div className="space-bg min-h-screen py-12 px-4">
      <div className="mx-auto max-w-6xl">
        <Link href="/service" className="mb-6 inline-flex items-center gap-2 text-white/70 hover:text-white">
          ← Înapoi la Admin
        </Link>

        <h1 className="mb-8 text-3xl font-bold text-white">Administrare Utilizatori ({users.length})</h1>

        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Utilizator</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Email</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Rol</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Status</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Acces Admin Menu</th>
                <th className="px-6 py-4 text-right text-sm font-medium text-white/70">Acțiuni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-white/5">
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
                        onClick={() => handleDelete(user.id)}
                        className="text-red-400 hover:text-red-300 text-sm"
                      >
                        Șterge
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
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