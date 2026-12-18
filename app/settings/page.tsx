"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";
import AppSettings from "@/components/AppSettings";

export default function SettingsPage() {
  const { t, lang, setLang } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [autoSelectPriority, setAutoSelectPriority] = useState("experience");
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefMessage, setPrefMessage] = useState<string | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    async function loadSettings() {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.push("/login");
        return;
      }

      const meta = session.user.user_metadata || {};
      if (typeof meta.email_notifications === "boolean") {
        setEmailNotifications(meta.email_notifications);
      }
      if (meta.auto_select_priority) {
        setAutoSelectPriority(meta.auto_select_priority);
      }
      setLoading(false);
    }

    loadSettings();
  }, [router]);

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setSavingPrefs(true);
    setPrefMessage(null);

    const { error } = await supabase.auth.updateUser({
      data: {
        email_notifications: emailNotifications,
        auto_select_priority: autoSelectPriority,
      },
    });

    setSavingPrefs(false);
    setPrefMessage(
      error
        ? t("Could not save preferences: {error}", { error: error.message })
        : t("Preferences saved! Auto-Select will use your priority on future repair requests.")
    );
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || newPassword.length < 6) {
      setPasswordMessage({ type: "error", text: t("Password must be at least 6 characters.") });
      return;
    }

    setUpdatingPassword(true);
    setPasswordMessage(null);

    const { error } = await supabase.auth.updateUser({ password: newPassword });

    setUpdatingPassword(false);
    if (error) {
      setPasswordMessage({ type: "error", text: error.message });
    } else {
      setNewPassword("");
      setPasswordMessage({ type: "success", text: t("Password updated successfully.") });
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Loading settings...")}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#0B1F44]">{t("Account Settings")}</h1>
        <p className="text-sm text-slate-600 mt-1">
          {t("Customize your Auto-Select matching priorities, notifications, and account security.")}
        </p>
      </div>

      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-3">
        <h2 className="text-lg font-bold text-[#0B1F44]">{t("Language")}</h2>
        <p className="text-xs text-slate-600">{t("Choose the language for TradeLink on this device.")}</p>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          {(
            [
              ["en", "English"],
              ["es", "Español"],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`rounded-xl border px-4 py-3 text-sm font-bold transition ${
                lang === code
                  ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700 text-[#0B1F44]"
                  : "bg-white border-slate-300 text-slate-600 hover:border-blue-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <AppSettings />

      {/* Matching & Notification Preferences */}
      <form
        onSubmit={handleSavePreferences}
        className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6"
      >
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-[#0B1F44]">{t("Auto-Select Priority")}</h2>
          <p className="text-xs text-slate-500">
            {t("When you choose “Auto-Select a Pro” on a repair request, TradeLink will pick the best available tradesperson based on this priority:")}
          </p>

          <div className="grid sm:grid-cols-3 gap-3 pt-1">
            {[
              {
                id: "experience",
                title: "Most Experienced",
                desc: "Prioritizes pros with the most years in the trade",
              },
              {
                id: "lowest_rate",
                title: "Best Hourly Rate",
                desc: "Prioritizes the most budget-friendly hourly rate",
              },
              {
                id: "verified_first",
                title: "Verified Specialist",
                desc: "Prioritizes background-verified pros in your trade",
              },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setAutoSelectPriority(option.id)}
                className={`text-left p-4 rounded-2xl border transition ${
                  autoSelectPriority === option.id
                    ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                    : "bg-white border-slate-300 hover:border-blue-400"
                }`}
              >
                <p className="text-sm font-bold text-[#0B1F44]">{t(option.title)}</p>
                <p className="text-xs text-slate-600 mt-1">{t(option.desc)}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-[#0B1F44]">{t("Quote & Message Alerts")}</p>
            <p className="text-xs text-slate-500">{t("Receive updates when a pro sends a quote or message")}</p>
          </div>
          <input
            type="checkbox"
            checked={emailNotifications}
            onChange={(e) => setEmailNotifications(e.target.checked)}
            className="h-5 w-5 accent-[#0B1F44] rounded"
          />
        </div>

        {prefMessage && (
          <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm p-3.5 rounded-xl font-medium">
            {prefMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={savingPrefs}
          className="bg-[#0B1F44] text-white text-sm font-semibold px-6 py-3 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
        >
          {savingPrefs ? t("Saving Preferences...") : t("Save Preferences")}
        </button>
      </form>

      {/* Password Security */}
      <form
        onSubmit={handleUpdatePassword}
        className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4"
      >
        <h2 className="text-lg font-bold text-[#0B1F44]">{t("Change Password")}</h2>
        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("New Password")}</label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder={t("Minimum 6 characters")}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
          />
        </div>

        {passwordMessage && (
          <div
            className={`text-sm p-3.5 rounded-xl border ${
              passwordMessage.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-blue-50 border-blue-200 text-[#0B1F44] font-medium"
            }`}
          >
            {passwordMessage.text}
          </div>
        )}

        <button
          type="submit"
          disabled={updatingPassword}
          className="bg-[#0B1F44] text-white text-sm font-semibold px-6 py-3 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
        >
          {updatingPassword ? t("Updating...") : t("Update Password")}
        </button>
      </form>
    </div>
  );
}
