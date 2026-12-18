"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import AddressFields from "@/components/AddressFields";
import { EMPTY_ADDRESS, cleanAddress, isValidPhone, readHomeAddress, type HomeAddress } from "@/lib/address";
import { useLanguage } from "@/lib/i18n";
import { disablePush } from "@/lib/push";

export default function ProfilePage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [serviceArea, setServiceArea] = useState("");
  const [homeAddress, setHomeAddress] = useState<HomeAddress>(EMPTY_ADDRESS);
  const [phone, setPhone] = useState("");
  const [roleLabel, setRoleLabel] = useState("Homeowner");
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: "error" | "success"; text: string } | null>(null);

  // Account deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    async function loadProfile() {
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

      const user = session.user;
      setEmail(user.email || "");
      setFullName(user.user_metadata?.full_name || "");
      setServiceArea(user.user_metadata?.service_area || "");
      setHomeAddress(readHomeAddress(user.user_metadata) || EMPTY_ADDRESS);
      setPhone(user.user_metadata?.phone || "");

      const { data: wp } = await supabase
        .from("worker_profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (wp || user.user_metadata?.role === "worker") {
        setRoleLabel("Tradesperson / Pro");
      }

      setLoading(false);
    }

    loadProfile();
  }, [router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    setBanner(null);
    if (roleLabel === "Homeowner" && phone.trim() && !isValidPhone(phone)) {
      setBanner({ type: "error", text: t("Please enter a valid phone number.") });
      return;
    }
    setSaving(true);

    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: fullName.trim(),
        service_area: serviceArea.trim(),
        ...(roleLabel === "Homeowner"
          ? { home_address: cleanAddress(homeAddress), phone: phone.trim() }
          : {}),
      },
    });

    setSaving(false);

    if (error) {
      setBanner({ type: "error", text: t("Could not update profile: {error}", { error: error.message }) });
    } else {
      setBanner({ type: "success", text: t("Profile updated successfully!") });
    }
  }

  async function handleDeleteOwnAccount() {
    if (!supabase || deleteConfirmText !== "DELETE") return;
    setDeletingAccount(true);
    setBanner(null);

    await disablePush().catch(() => {});
    const { error } = await supabase.rpc("delete_own_account");

    if (error) {
      setDeletingAccount(false);
      setBanner({
        type: "error",
        text: t("Could not delete account: {error}", { error: error.message }),
      });
      return;
    }

    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Loading profile...")}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <span className="text-xs font-semibold uppercase tracking-wider bg-blue-100 text-[#0B1F44] px-2.5 py-1 rounded-full">
          {t(roleLabel)}
        </span>
        <h1 className="text-3xl font-extrabold text-[#0B1F44] mt-2">{t("My Profile")}</h1>
        <p className="text-sm text-slate-600 mt-1">
          {t("Manage your TradeLink display name, default service area, and account status.")}
        </p>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-2xl text-sm border ${
            banner.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-blue-50 border-blue-200 text-[#0B1F44] font-medium"
          }`}
        >
          {banner.text}
        </div>
      )}

      {/* Profile Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5"
      >
        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Email Address")}</label>
          <input
            disabled
            type="email"
            value={email}
            className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Full Name")}</label>
          <input
            required
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
            {t("Default Service Area / Neighborhood")}
          </label>
          <input
            type="text"
            value={serviceArea}
            onChange={(e) => setServiceArea(e.target.value)}
            placeholder={t("e.g., Rehavia / City Center")}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
          />
        </div>

        {roleLabel === "Homeowner" && (
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Phone Number")}</label>
            <input
              type="tel"
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={t("e.g., 050-123-4567")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
            <p className="text-xs text-slate-500 mt-1">
              {t("Private. Never shown to pros.")}
            </p>
          </div>
        )}

        {roleLabel === "Homeowner" && (
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Home Address")}</label>
            <AddressFields
              value={homeAddress}
              onChange={setHomeAddress}
              required={false}
              inputClassName="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
            <p className="text-xs text-slate-500 mt-1">
              {t("Private. Used to fill in new job requests and only shared with the pro you hire.")}
            </p>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="bg-[#0B1F44] text-white text-sm font-semibold px-6 py-3 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
        >
          {saving ? t("Saving...") : t("Save Profile")}
        </button>
      </form>

      {/* Danger Zone: Delete Own Account */}
      <section className="bg-white border border-red-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <div>
          <h2 className="text-lg font-bold text-red-700">{t("Delete Account")}</h2>
          <p className="text-xs text-slate-600 mt-1">
            {t("Permanently delete your TradeLink account, profile, posted jobs, quotes, and messages. This action cannot be undone.")}
          </p>
        </div>

        {!showDeleteConfirm ? (
          <button
            type="button"
            onClick={() => setShowDeleteConfirm(true)}
            className="bg-red-50 text-red-700 border border-red-300 hover:bg-red-100 text-xs font-semibold px-4 py-2.5 rounded-xl transition"
          >
            {t("Delete My Account")}
          </button>
        ) : (
          <div className="bg-red-50/70 border border-red-200 rounded-2xl p-4 space-y-3">
            <p className="text-xs font-semibold text-red-900">
              {t("Type")}{" "}<span className="font-mono font-bold underline">{t("DELETE")}</span>{" "}{t("below to confirm permanent account deletion:")}
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={t("Type DELETE")}
              className="w-full sm:w-64 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-sm text-[#0B1F44]"
            />
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={deleteConfirmText !== "DELETE" || deletingAccount}
                onClick={handleDeleteOwnAccount}
                className="bg-red-700 text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-red-800 transition disabled:opacity-40"
              >
                {deletingAccount ? t("Deleting Account...") : t("Permanently Delete Account")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteConfirmText("");
                }}
                className="bg-white border border-slate-300 text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-slate-50"
              >
                {t("Cancel")}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
