"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

const ALL_TRADES = [
  "Plumbing",
  "Electrical",
  "Carpentry",
  "HVAC",
  "General Repair",
  "Cleaning",
  "Junk Removal",
  "Roofing",
  "Painting",
  "Installation",
  "Moving",
  "Delivery",
  "Waiter",
  "Assembly",
  "Landscaping",
];

export default function WorkerApplyPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("28");
  const [phone, setPhone] = useState("");
  const [languages, setLanguages] = useState("Hebrew, English");
  const [serviceArea, setServiceArea] = useState("");
  const [yearsExp, setYearsExp] = useState("5");
  const [bio, setBio] = useState("");
  const [tradeRates, setTradeRates] = useState<TradeRate[]>([
    { trade: "Plumbing", hourly_rate: 75 },
  ]);

  const [idFile, setIdFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function checkSession() {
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

      const uid = session.user.id;
      if (isMounted) {
        setUserId(uid);
        setFullName(session.user.user_metadata?.full_name || "");
      }

      // If they already submitted a worker profile, send them to the Pro Portal
      const { data: existing } = await supabase
        .from("worker_profiles")
        .select("id")
        .eq("id", uid)
        .maybeSingle();

      if (existing) {
        router.push("/workers");
        return;
      }

      if (isMounted) setLoading(false);
    }

    checkSession();
    return () => {
      isMounted = false;
    };
  }, [router]);

  function addTradeRow() {
    const used = new Set(tradeRates.map((tr) => tr.trade));
    const nextTrade = ALL_TRADES.find((tradeName) => !used.has(tradeName));
    if (!nextTrade) return;
    setTradeRates([...tradeRates, { trade: nextTrade, hourly_rate: 75 }]);
  }

  function removeTradeRow(index: number) {
    if (tradeRates.length <= 1) return;
    setTradeRates(tradeRates.filter((_, i) => i !== index));
  }

  function updateTradeRow(index: number, field: keyof TradeRate, value: string | number) {
    setTradeRates(
      tradeRates.map((row, i) =>
        i === index
          ? {
              ...row,
              [field]: field === "hourly_rate" ? Number(value) || 0 : String(value),
            }
          : row
      )
    );
  }

  async function uploadPrivateDoc(uid: string, file: File, prefix: "id" | "selfie") {
    if (!supabase) return "";
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `${uid}/${prefix}-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from("worker-verification")
      .upload(filePath, file, { upsert: true });

    if (error) {
      throw new Error(`${prefix}: ${error.message}`);
    }
    return filePath;
  }

  async function uploadPublicAvatar(uid: string, file: File) {
    if (!supabase) return "";
    const ext = file.name.split(".").pop() || "jpg";
    const filePath = `${uid}/avatar-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from("worker-avatars")
      .upload(filePath, file, { upsert: true });

    if (error) {
      return "";
    }

    const { data } = supabase.storage.from("worker-avatars").getPublicUrl(filePath);
    return data?.publicUrl || "";
  }

  async function handleSubmitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;

    const parsedAge = Number(age);
    if (!parsedAge || parsedAge < 18) {
      setErrorBanner(t("You must be at least 18 years old to apply as a TradeLink pro."));
      return;
    }

    const uniqueTrades = new Set(tradeRates.map((tr) => tr.trade));
    if (uniqueTrades.size !== tradeRates.length) {
      setErrorBanner(t("Please select each trade only once."));
      return;
    }

    if (!idFile) {
      setErrorBanner(t("Please upload a clear photo of your Driver's License or Government ID."));
      return;
    }
    if (!selfieFile) {
      setErrorBanner(t("Please upload a clear profile photo of yourself."));
      return;
    }

    setSubmitting(true);
    setErrorBanner(null);

    try {
      const [idDocPath, selfiePath, publicAvatarUrl] = await Promise.all([
        uploadPrivateDoc(userId, idFile, "id"),
        uploadPrivateDoc(userId, selfieFile, "selfie"),
        uploadPublicAvatar(userId, selfieFile),
      ]);

      const primaryTrade = tradeRates[0].trade;
      const startingRate = Math.min(...tradeRates.map((tr) => Number(tr.hourly_rate) || 65));

      const { error } = await supabase.from("worker_profiles").upsert({
        id: userId,
        full_name: fullName.trim(),
        age: parsedAge,
        phone: phone.trim(),
        languages: languages.trim(),
        trade: primaryTrade,
        service_area: serviceArea.trim(),
        hourly_rate: startingRate,
        years_experience: Number(yearsExp) || 1,
        bio: bio.trim(),
        trade_rates: tradeRates,
        id_document_url: idDocPath,
        selfie_url: selfiePath,
        avatar_url: publicAvatarUrl,
        is_verified: false,
      });

      if (error) {
        setErrorBanner(t("Could not submit application: {error}", { error: error.message }));
        setSubmitting(false);
        return;
      }

      router.push("/workers");
      router.refresh();
    } catch (err: unknown) {
      setErrorBanner(err instanceof Error ? t("Upload failed: {error}", { error: err.message }) : t("Upload failed. Please try again."));
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Preparing your Pro Application...")}
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
      <div className="bg-[#0B1F44] text-white rounded-3xl p-6 sm:p-8 shadow-sm space-y-1.5">
        <span className="text-xs font-semibold uppercase tracking-wider bg-blue-700 px-2.5 py-1 rounded-full">
          {t("Step 2 of 2 • Pro Verification")}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold pt-1">
          {t("Complete Your TradeLink Pro Application")}
        </h1>
        <p className="text-blue-100 text-sm">
          {t("Fill out your contact info, select your trades & hourly wages, and upload your ID and profile photo to start receiving jobs.")}
        </p>
      </div>

      {errorBanner && (
        <div className="bg-red-50 border border-red-200 text-red-800 text-sm p-3.5 rounded-xl">
          {errorBanner}
        </div>
      )}

      <form
        onSubmit={handleSubmitApplication}
        className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 space-y-5 shadow-sm"
      >
        {/* Legal Name & Age */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("Full Legal Name")}
            </label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={t("Matches your government ID")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Age (18+)")}</label>
            <input
              required
              type="number"
              min="18"
              max="99"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>
        </div>

        {/* Phone & Languages */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Phone Number")}</label>
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g., 050-123-4567"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("Preferred Languages Spoken")}
            </label>
            <input
              required
              type="text"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder={t("e.g., Hebrew, English, French, Russian")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>
        </div>

        {/* Multi-Trade & Hourly Wages */}
        <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-bold text-[#0B1F44]">
              {t("Your Trades & Hourly Wages")}
            </label>
            {tradeRates.length < ALL_TRADES.length && (
              <button
                type="button"
                onClick={addTradeRow}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {t("+ Add Another Trade")}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {tradeRates.map((row, index) => (
              <div key={index} className="grid grid-cols-12 gap-2.5 items-center">
                <div className="col-span-7">
                  <select
                    value={row.trade}
                    onChange={(e) => updateTradeRow(index, "trade", e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#0B1F44] bg-white"
                  >
                    {ALL_TRADES.map((tradeName) => (
                      <option key={tradeName} value={tradeName}>
                        {tradeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-4 relative">
                  <span className="absolute left-3 top-2.5 text-sm text-slate-500">$</span>
                  <input
                    required
                    type="number"
                    min="15"
                    value={row.hourly_rate}
                    onChange={(e) => updateTradeRow(index, "hourly_rate", e.target.value)}
                    className="w-full rounded-xl border border-slate-300 pl-7 pr-8 py-2.5 text-sm text-[#0B1F44] bg-white"
                  />
                  <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">{t("/hr")}</span>
                </div>

                <div className="col-span-1 text-right">
                  {tradeRates.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeTradeRow(index)}
                      className="text-xs font-bold text-red-600 hover:text-red-800 px-1.5 py-1"
                      aria-label={t("Remove trade")}
                    >
                      {t("×")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Location & Experience */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("Service Area / Location")}
            </label>
            <input
              required
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder={t("e.g., Rehavia / City Center")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("Years of Experience")}
            </label>
            <input
              required
              type="number"
              min="0"
              value={yearsExp}
              onChange={(e) => setYearsExp(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>
        </div>

        {/* ID & Selfie Photo Uploads */}
        <div className="space-y-4 bg-blue-50/60 border border-blue-200 rounded-2xl p-4 sm:p-5">
          <div>
            <h2 className="text-sm font-bold text-[#0B1F44]">{t("Required Verification Photos")}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {t("Your ID is reviewed privately by admins only. Your profile photo is displayed on your pro sticker.")}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2">
              <label className="block text-xs font-bold text-[#0B1F44]">
                {t("1. Government ID / Driver's License")}
              </label>
              <input
                required
                type="file"
                accept="image/*"
                onChange={(e) => setIdFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1F44] file:text-white hover:file:bg-blue-800"
              />
            </div>

            <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2">
              <label className="block text-xs font-bold text-[#0B1F44]">
                {t("2. Profile Picture (Photo of Yourself)")}
              </label>
              <input
                required
                type="file"
                accept="image/*"
                onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1F44] file:text-white hover:file:bg-blue-800"
              />
            </div>
          </div>
        </div>

        {/* Bio */}
        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
            {t("Bio & Specialties")}
          </label>
          <textarea
            required
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={t("Tell homeowners about your skills, tools, licenses, and reliability...")}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#0B1F44] text-white font-semibold py-3.5 rounded-xl hover:bg-blue-800 transition shadow-sm disabled:opacity-60"
        >
          {submitting ? t("Uploading Photos & Submitting...") : t("Complete Pro Application & Enter Portal")}
        </button>
      </form>
    </div>
  );
}
