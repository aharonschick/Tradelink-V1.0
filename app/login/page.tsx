"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import AddressFields from "@/components/AddressFields";
import { EMPTY_ADDRESS, cleanAddress, isValidPhone, type HomeAddress } from "@/lib/address";
import { useLanguage } from "@/lib/i18n";

export default function LoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [accountRole, setAccountRole] = useState<"homeowner" | "worker">("homeowner");
  const [fullName, setFullName] = useState("");
  const [homeAddress, setHomeAddress] = useState<HomeAddress>(EMPTY_ADDRESS);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setMessage({
        type: "error",
        text: t("Supabase is not configured yet. Add your environment variables in Vercel."),
      });
      return;
    }

    if (mode === "signup" && accountRole === "homeowner" && !isValidPhone(phone)) {
      setMessage({ type: "error", text: t("Please enter a valid phone number.") });
      return;
    }

    setLoading(true);

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            role: accountRole,
            ...(accountRole === "homeowner"
              ? {
                  home_address: cleanAddress(homeAddress),
                  service_area: cleanAddress(homeAddress).city,
                  phone: phone.trim(),
                  welcome_seen: false,
                }
              : {}),
          },
        },
      });

      setLoading(false);

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }

      if (data.session) {
        router.push(accountRole === "worker" ? "/workers/apply" : "/welcome");
        router.refresh();
      } else {
        setMessage({
          type: "success",
          text: t("Account created! Please check your email to confirm your address, then sign in."),
        });
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      setLoading(false);

      if (error) {
        setMessage({ type: "error", text: error.message });
        return;
      }

      const meta = data.user?.user_metadata;
      router.push(
        meta?.role === "worker" ? "/workers" : meta?.welcome_seen === false ? "/welcome" : "/dashboard"
      );
      router.refresh();
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-extrabold text-[#0B1F44]">
            {mode === "signup" ? t("Create your TradeLink account") : t("Welcome back")}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === "signup"
              ? t("Hire verified local pros or apply as a tradesperson.")
              : t("Sign in to manage your repair jobs, quotes, and messages.")}
          </p>
        </div>

        {/* Toggle Sign Up / Sign In */}
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setMessage(null);
            }}
            className={`py-2 rounded-lg transition ${
              mode === "signup"
                ? "bg-white text-[#0B1F44] shadow-sm"
                : "text-slate-600 hover:text-[#0B1F44]"
            }`}
          >
            {t("Create Account")}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setMessage(null);
            }}
            className={`py-2 rounded-lg transition ${
              mode === "signin"
                ? "bg-white text-[#0B1F44] shadow-sm"
                : "text-slate-600 hover:text-[#0B1F44]"
            }`}
          >
            {t("Sign In")}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <>
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#0B1F44]">{t("I am joining as a:")}</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setAccountRole("homeowner")}
                    className={`p-3 rounded-xl border text-left transition ${
                      accountRole === "homeowner"
                        ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                        : "bg-white border-slate-300 hover:border-blue-400"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0B1F44]">{t("Homeowner")}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t("I need repairs done")}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAccountRole("worker")}
                    className={`p-3 rounded-xl border text-left transition ${
                      accountRole === "worker"
                        ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                        : "bg-white border-slate-300 hover:border-blue-400"
                    }`}
                  >
                    <p className="text-xs font-bold text-[#0B1F44]">{t("Tradesperson / Pro")}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{t("I offer trade services")}</p>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0B1F44] mb-1">{t("Full Name")}</label>
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("e.g., David Cohen")}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
                />
              </div>

              {accountRole === "homeowner" && (
                <div>
                  <label className="block text-xs font-semibold text-[#0B1F44] mb-1">{t("Phone Number")}</label>
                  <input
                    required
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={t("e.g., 050-123-4567")}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {t("Only shared with the pro you hire.")}
                  </p>
                </div>
              )}

              {accountRole === "homeowner" && (
                <div>
                  <label className="block text-xs font-semibold text-[#0B1F44] mb-1">{t("Home Address")}</label>
                  <AddressFields
                    value={homeAddress}
                    onChange={setHomeAddress}
                    inputClassName="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    {t("Kept private. We fill it in when you post a job and only share it with the pro you hire.")}
                  </p>
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#0B1F44] mb-1">{t("Email")}</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t("you@example.com")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0B1F44] mb-1">{t("Password")}</label>
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("Minimum 6 characters")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          {message && (
            <div
              className={`p-3 rounded-xl text-xs border ${
                message.type === "error"
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-blue-50 border-blue-200 text-[#0B1F44] font-medium"
              }`}
            >
              {message.text}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#0B1F44] text-white font-semibold py-3 rounded-xl hover:bg-blue-800 transition shadow-sm disabled:opacity-60 text-sm"
          >
            {loading
              ? t("Please wait...")
              : mode === "signup"
              ? accountRole === "worker"
                ? t("Continue to Pro Application \u2192")
                : t("Create Homeowner Account")
              : t("Sign In")}
          </button>
        </form>
      </div>
    </div>
  );
}
