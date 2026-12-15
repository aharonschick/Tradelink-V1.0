
"use client";

import { useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

export default function SettingsPage() {
  const [newPassword, setNewPassword] = useState("");
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase || newPassword.length < 6) return;
    setSaving(true);
    setStatus(null);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (error) {
      setStatus(error.message);
    } else {
      setNewPassword("");
      setStatus("Password updated successfully.");
    }
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-300 rounded-3xl p-8 shadow-sm space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B1F44]">Account Settings</h1>
          <p className="text-sm text-slate-600 mt-1">Manage your security and notification preferences.</p>
        </div>

        {status && (
          <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] px-4 py-3 rounded-xl text-sm">
            {status}
          </div>
        )}

        <div className="flex items-center justify-between py-3 border-y border-slate-200">
          <div>
            <p className="text-sm font-semibold text-[#0B1F44]">Message &amp; Bid Notifications</p>
            <p className="text-xs text-slate-500">Get notified when a tradesperson sends a message or bid.</p>
          </div>
          <input
            type="checkbox"
            checked={emailAlerts}
            onChange={(e) => setEmailAlerts(e.target.checked)}
            className="h-4 w-4 accent-[#0B1F44]"
          />
        </div>

        <form onSubmit={handlePasswordUpdate} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Change Password</label>
            <input
              type="password"
              minLength={6}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (at least 6 characters)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="bg-[#0B1F44] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-blue-800 transition shadow-sm"
          >
            {saving ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
