
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export default function ProfilePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [fullName, setFullName] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      setEmail(user.email || "");
      setFullName(user.user_metadata?.full_name || "");
      setServiceArea(user.user_metadata?.service_area || "");
      setLoading(false);
    }
    loadProfile();
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setSaved(false);
    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: fullName.trim(),
        service_area: serviceArea.trim(),
      },
    });
    setSaving(false);
    if (!error) {
      setSaved(true);
    }
  }

  if (loading) {
    return <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-slate-600">Loading profile...</div>;
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-300 rounded-3xl p-8 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B1F44]">Your Profile</h1>
          <p className="text-sm text-slate-600 mt-1">Update how your name and general area appear on TradeLink.</p>
        </div>

        {saved && (
          <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] px-4 py-3 rounded-xl text-sm font-medium">
            Profile updated! Your dashboard greeting will now use this name.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your full name"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">General Service Area / City</label>
            <input
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder="e.g., Northside, Downtown (no street address)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Account Email</label>
            <input
              type="email"
              disabled
              value={email}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="bg-[#0B1F44] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-blue-800 transition shadow-sm"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
