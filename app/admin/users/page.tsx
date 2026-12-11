"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

export default function AdminUsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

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
      .select("id, email, full_name, role, created_at, avatar_url")
      .order("created_at", { ascending: false });
    if (!error && data) setUsers(data);
    setLoading(false);
  };

  const updateRole = async (userId: string, newRole: "admin" | "user") => {
    await supabase.from("profiles").update({ role: newRole }).eq("id", userId);
    await fetchUsers();
  };

  const deleteUser = async (userId: string) => {
    if (!confirm("Ștergi acest utilizator?")) return;
    await supabase.auth.admin.deleteUser(userId);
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

        <h1 className="mb-8 text-3xl font-bold text-white">Administrare Utilizatori</h1>

        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-white/10 bg-white/5">
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Utilizator</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Email</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Rol</th>
                <th className="px-6 py-4 text-left text-sm font-medium text-white/70">Înregistrat</th>
                <th className="px-6 py-4 text-right text-sm font-medium text-white/70">Acțiuni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-white/5">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="" className="h-8 w-8 rounded-full" />
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white/50 text-sm font-medium">
                          {user.full_name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase() || "?"}
                        </div>
                      )}
                      <span className="text-white">{user.full_name || "—"}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-white/80">{user.email}</td>
                  <td className="px-6 py-4">
                    <select
                      value={user.role}
                      onChange={(e) => updateRole(user.id, e.target.value as "admin" | "user")}
                      className="rounded bg-white/10 px-3 py-1 text-sm text-white border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </td>
                  <td className="px-6 py-4 text-white/60 text-sm">
                    {user.created_at ? new Date(user.created_at).toLocaleDateString("ro-RO") : "—"}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => deleteUser(user.id)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      Șterge
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && (
            <div className="px-6 py-12 text-center text-white/50">Niciun utilizator găsit</div>
          )}
        </div>
      </div>
    </div>
  );
}