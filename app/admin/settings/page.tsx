"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import Link from "next/link";

export default function AdminSettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [saved, setSaved] = useState(false);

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
      await fetchSettings();
    };
    checkAuth();
  }, [router]);

  const fetchSettings = async () => {
    const { data, error } = await supabase
      .from("settings")
      .select("key, value")
      .order("key");
    if (!error && data) {
      const obj: Record<string, string> = {};
      data.forEach((row: { key: string; value: string }) => { obj[row.key] = row.value; });
      setSettings(obj);
    }
    setLoading(false);
  };

  const handleChange = (key: string, value: string) => {
    setSettings((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    const updates = Object.entries(settings).map(([key, value]) =>
      supabase.from("settings").upsert({ key, value }, { onConflict: "key" })
    );
    await Promise.all(updates);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const defaultSettings = [
    { key: "site_name", label: "Nume Site", type: "text" },
    { key: "site_description", label: "Descriere Site", type: "textarea" },
    { key: "contact_email", label: "Email Contact", type: "email" },
    { key: "contact_phone", label: "Telefon Contact", type: "tel" },
    { key: "address", label: "Adresă", type: "text" },
    { key: "working_hours", label: "Program Lucru", type: "text" },
  ];

  if (!isAdmin) return null;
  if (loading) return <div className="space-bg flex h-dvh items-center justify-center">Loading...</div>;

  return (
    <div className="space-bg min-h-screen py-12 px-4">
      <div className="mx-auto max-w-3xl">
        <Link href="/service" className="mb-6 inline-flex items-center gap-2 text-white/70 hover:text-white">
          ← Înapoi la Admin
        </Link>

        <h1 className="mb-8 text-3xl font-bold text-white">Setări Site</h1>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <div className="space-y-6">
            {defaultSettings.map((setting) => (
              <div key={setting.key}>
                <label htmlFor={setting.key} className="block mb-2 text-sm font-medium text-white/80">
                  {setting.label}
                </label>
                {setting.type === "textarea" ? (
                  <textarea
                    id={setting.key}
                    value={settings[setting.key] || ""}
                    onChange={(e) => handleChange(setting.key, e.target.value)}
                    className="w-full rounded bg-white/10 px-4 py-3 text-white placeholder-white/40 border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                  />
                ) : (
                  <input
                    id={setting.key}
                    type={setting.type}
                    value={settings[setting.key] || ""}
                    onChange={(e) => handleChange(setting.key, e.target.value)}
                    className="w-full rounded bg-white/10 px-4 py-3 text-white placeholder-white/40 border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 flex gap-4">
            <button
              onClick={handleSave}
              disabled={saved}
              className="flex-1 rounded bg-blue-600 px-6 py-3 text-white font-medium hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saved ? "Salvat ✓" : "Salvează modificările"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}