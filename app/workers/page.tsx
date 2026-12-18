"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import JobCalendar from "@/components/JobCalendar";
import { formatScheduledDate } from "@/lib/jobSchedule";
import { formatAddress, toAddressMap, type HomeAddress } from "@/lib/address";
import JobPhotos from "@/components/JobPhotos";
import ChatImage from "@/components/ChatImage";
import { photoProblem, uploadChatPhoto } from "@/lib/photos";
import { useLanguage, type Vars } from "@/lib/i18n";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

type WorkerProfile = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  age?: number;
  languages?: string;
  phone?: string;
  id_document_url?: string;
  selfie_url?: string;
  avatar_url?: string;
  bio: string;
  is_verified: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
};

type JobRow = {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  scheduled_date?: string | null;
  preferred_time?: string;
  property_type?: string;
  materials_provided?: string;
  description: string;
  photos?: string[] | null;
  match_mode: string;
  status: string;
  assigned_worker_id?: string | null;
  created_at: string;
};

type MessageItem = {
  id: string;
  job_id: string;
  sender_id: string;
  worker_id?: string | null;
  image_path?: string | null;
  body: string;
  created_at: string;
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

function getUrgencyVisuals(level?: string) {
  if (level === "emergency") {
    return {
      border: "border-l-4 border-l-red-600 border-slate-300",
      badge: "bg-red-50 border-red-200 text-red-700",
      dot: "bg-red-600 animate-ping",
      label: "Emergency",
    };
  }
  if (level === "urgent") {
    return {
      border: "border-l-4 border-l-amber-500 border-slate-300",
      badge: "bg-amber-50 border-amber-200 text-amber-800",
      dot: "bg-amber-500",
      label: "Urgent",
    };
  }
  return {
    border: "border-l-4 border-l-[#0B1F44] border-slate-300",
    badge: "bg-slate-100 border-slate-200 text-slate-700",
    dot: "bg-blue-600",
    label: "Standard",
  };
}

function formatTimeAgo(t: (text: string, vars?: Vars) => string, isoDate?: string) {
  if (!isoDate) return t("Recently");
  const diffMins = Math.max(1, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (diffMins < 60) return t("{n}m ago", { n: diffMins });
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return t("{n}h ago", { n: diffHours });
  return t("{n}d ago", { n: Math.floor(diffHours / 24) });
}

export default function WorkersPortalPage() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [jobAddresses, setJobAddresses] = useState<Record<string, HomeAddress>>({});
  const [myBidJobIds, setMyBidJobIds] = useState<Set<string>>(new Set());

  // Edit / Onboarding profile state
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

  // Photo uploads
  const [idFile, setIdFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Bid state
  const [activeBidJobId, setActiveBidJobId] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidNote, setBidNote] = useState("");
  const [submittingBid, setSubmittingBid] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Messaging state
  const [openChatJobId, setOpenChatJobId] = useState<string | null>(null);
  const [messagesByJob, setMessagesByJob] = useState<Record<string, MessageItem[]>>({});
  const [newMessageText, setNewMessageText] = useState<Record<string, string>>({});
  const [sendingMsg, setSendingMsg] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function initWorkerPortal() {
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

      const { data: wp } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (!wp) {
        router.push("/workers/apply");
        return;
      }

      if (isMounted) {
        const normalizedRates: TradeRate[] =
          Array.isArray(wp.trade_rates) && wp.trade_rates.length > 0
            ? wp.trade_rates
            : [{ trade: wp.trade || "Plumbing", hourly_rate: wp.hourly_rate || 75 }];

        setProfile({ ...wp, trade_rates: normalizedRates });
        setFullName(wp.full_name || "");
        setAge(wp.age ? String(wp.age) : "28");
        setPhone(wp.phone || "");
        setLanguages(wp.languages || "Hebrew, English");
        setServiceArea(wp.service_area || "");
        setYearsExp(String(wp.years_experience ?? 5));
        setBio(wp.bio || "");
        setTradeRates(normalizedRates);

        const [openJobsRes, assignedJobsRes, bidsRes] = await Promise.all([
          supabase
            .from("repair_jobs")
            .select("*")
            .eq("status", "open")
            .order("created_at", { ascending: false }),
          supabase
            .from("repair_jobs")
            .select("*")
            .eq("assigned_worker_id", uid)
            .order("created_at", { ascending: false }),
          supabase.from("job_bids").select("job_id").eq("worker_id", uid),
        ]);

        const assignedIds = (assignedJobsRes.data || []).map((j) => j.id);
        if (assignedIds.length > 0) {
          const { data: addressRows } = await supabase
            .from("job_addresses")
            .select("job_id, street, city, zip")
            .in("job_id", assignedIds);
          if (isMounted && addressRows) {
            setJobAddresses(toAddressMap(addressRows));
          }
        }

        if (isMounted) {
          const mergedMap = new Map<string, JobRow>();
          (assignedJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
          (openJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
          setJobs(Array.from(mergedMap.values()));

          if (bidsRes.data) {
            setMyBidJobIds(new Set(bidsRes.data.map((b) => b.job_id)));
          }
        }
      }

      if (isMounted) setLoading(false);
    }

    initWorkerPortal();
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
    if (!supabase) return null;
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
      console.error("Avatar upload warning:", error.message);
      return "";
    }

    const { data } = supabase.storage.from("worker-avatars").getPublicUrl(filePath);
    return data?.publicUrl || "";
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId || !profile || tradeRates.length === 0) return;

    const parsedAge = Number(age);
    if (!parsedAge || parsedAge < 18) {
      setBanner(t("You must be at least 18 years old."));
      return;
    }

    const uniqueTrades = new Set(tradeRates.map((tr) => tr.trade));
    if (uniqueTrades.size !== tradeRates.length) {
      setBanner(t("Please select each trade only once."));
      return;
    }

    setSavingProfile(true);
    setBanner(null);

    try {
      let idDocPath = profile.id_document_url || "";
      let selfiePath = profile.selfie_url || "";
      let publicAvatarUrl = profile.avatar_url || "";

      if (idFile) {
        const uploadedId = await uploadPrivateDoc(userId, idFile, "id");
        if (uploadedId) idDocPath = uploadedId;
      }

      if (selfieFile) {
        const uploadedSelfie = await uploadPrivateDoc(userId, selfieFile, "selfie");
        if (uploadedSelfie) selfiePath = uploadedSelfie;

        const avatarUrl = await uploadPublicAvatar(userId, selfieFile);
        if (avatarUrl) publicAvatarUrl = avatarUrl;
      }

      const primaryTrade = tradeRates[0].trade;
      const startingRate = Math.min(...tradeRates.map((tr) => Number(tr.hourly_rate) || 65));

      const payload = {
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
        is_verified: profile.is_verified,
      };

      const { data, error } = await supabase
        .from("worker_profiles")
        .upsert(payload)
        .select()
        .single();

      if (error) {
        setBanner(t("Error saving pro profile: {error}", { error: error.message }));
      } else if (data) {
        setProfile({ ...data, trade_rates: tradeRates });
        setEditingProfile(false);
        setIdFile(null);
        setSelfieFile(null);
        setBanner(t("Pro profile & hourly rates updated!"));
      }
    } catch (err: unknown) {
      setBanner(err instanceof Error ? t("Upload failed: {error}", { error: err.message }) : t("Could not upload verification files."));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSendBid(e: React.FormEvent, jobId: string) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setSubmittingBid(true);
    setBanner(null);

    const { error } = await supabase.from("job_bids").insert({
      job_id: jobId,
      worker_id: userId,
      amount: Number(bidAmount),
      note: bidNote.trim(),
      status: "pending",
    });

    setSubmittingBid(false);

    if (error) {
      setBanner(t("Could not submit quote: {error}", { error: error.message }));
    } else {
      setMyBidJobIds((prev) => new Set(prev).add(jobId));
      setActiveBidJobId(null);
      setBidAmount("");
      setBidNote("");
      setBanner(t("Quote submitted! You can now message the homeowner on that job."));
    }
  }

  useEffect(() => {
    function openJobFromHash() {
      const match = window.location.hash.match(/^#job-(.+)$/);
      if (!match) return;
      const jobId = match[1];
      window.setTimeout(() => {
        document.getElementById(`job-${jobId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
    if (jobs.length > 0) openJobFromHash();
    window.addEventListener("hashchange", openJobFromHash);
    return () => window.removeEventListener("hashchange", openJobFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs.length]);

  async function toggleMessages(jobId: string) {
    if (openChatJobId === jobId) {
      setOpenChatJobId(null);
      return;
    }

    setOpenChatJobId(jobId);
    if (!supabase) return;

    const { data } = await supabase
      .from("job_messages")
      .select("id, job_id, sender_id, worker_id, body, image_path, created_at")
      .eq("job_id", jobId)
      .eq("worker_id", userId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessagesByJob((prev) => ({ ...prev, [jobId]: data }));
    }
  }

  async function handleSendPhoto(jobId: string, workerId: string | undefined | null, file: File) {
    if (!supabase || !userId || !workerId) return;
    const problem = photoProblem(file);
    if (problem) {
      window.alert(t(problem));
      return;
    }
    setSendingMsg(true);
    const uploaded = await uploadChatPhoto(jobId, workerId, file);
    if (!uploaded.path) {
      setSendingMsg(false);
      window.alert(t("Could not send photo: {error}", { error: uploaded.error || "" }));
      return;
    }
    const { data, error } = await supabase
      .from("job_messages")
      .insert({
        job_id: jobId,
        sender_id: userId,
        worker_id: workerId,
        body: "",
        image_path: uploaded.path,
      })
      .select()
      .single();
    setSendingMsg(false);
    if (error) {
      window.alert(t("Could not send photo: {error}", { error: error.message }));
    } else if (data) {
      setMessagesByJob((prev) => ({ ...prev, [jobId]: [...(prev[jobId] || []), data] }));
    }
  }

  async function handleSendMessage(e: React.FormEvent, jobId: string) {
    e.preventDefault();
    const text = (newMessageText[jobId] || "").trim();
    if (!supabase || !userId || !text) return;

    setSendingMsg(true);
    const { data, error } = await supabase
      .from("job_messages")
      .insert({
        job_id: jobId,
        sender_id: userId,
        worker_id: userId,
        body: text,
      })
      .select()
      .single();

    setSendingMsg(false);

    if (!error && data) {
      setMessagesByJob((prev) => ({
        ...prev,
        [jobId]: [...(prev[jobId] || []), data],
      }));
      setNewMessageText((prev) => ({ ...prev, [jobId]: "" }));
    }
  }

  if (loading || !profile) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Loading TradeLink Pro Portal...")}
      </div>
    );
  }

  if (editingProfile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-[#0B1F44]">
              {t("Edit Pro Profile & Rates")}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {t("Update your trades, hourly wages, languages, service area, or verification photos.")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEditingProfile(false)}
            className="text-xs font-semibold text-slate-600 bg-white border border-slate-300 px-3.5 py-2 rounded-xl hover:bg-slate-50"
          >
            {t("Cancel")}
          </button>
        </div>

        {banner && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm p-3.5 rounded-xl">
            {banner}
          </div>
        )}

        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 space-y-5 shadow-sm"
        >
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

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Phone Number")}</label>
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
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
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
              />
            </div>
          </div>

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
                    <Select
                      value={row.trade}
                      onChange={(v) => updateTradeRow(index, "trade", v)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#0B1F44]"
                      options={ALL_TRADES.map((tradeName) => ({ value: tradeName, label: t(tradeName) }))}
                    />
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

          <div className="space-y-4 bg-blue-50/60 border border-blue-200 rounded-2xl p-4 sm:p-5">
            <div>
              <h2 className="text-sm font-bold text-[#0B1F44]">{t("Replace ID or Profile Picture (Optional)")}</h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-[#0B1F44]">
                  {t("1. Government ID / Driver's License")}
                </label>
                <input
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
                  type="file"
                  accept="image/*"
                  onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1F44] file:text-white hover:file:bg-blue-800"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("Bio & Specialties")}
            </label>
            <textarea
              required
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full bg-[#0B1F44] text-white font-semibold py-3.5 rounded-xl hover:bg-blue-800 transition disabled:opacity-60"
          >
            {savingProfile ? t("Saving Changes...") : t("Save Profile Changes")}
          </button>
        </form>
      </div>
    );
  }

  const displayedRates =
    profile.trade_rates && profile.trade_rates.length > 0
      ? profile.trade_rates
      : [{ trade: profile.trade, hourly_rate: profile.hourly_rate }];

  const reviewCount = Number(profile.review_count || 0);
  const avgRating = Number(profile.average_rating || 0);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Pro Banner with 5-Star Rating Sticker & Multi-Trade Badges */}
      <section className="bg-[#0B1F44] text-white rounded-3xl p-8 flex flex-col sm:flex-row sm:items-start justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-4">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.full_name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-white/20 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-blue-800 flex items-center justify-center text-xl font-extrabold shrink-0">
              {profile.full_name.charAt(0).toUpperCase()}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider bg-blue-700 px-2.5 py-1 rounded-full">
                {profile.is_verified ? t("Verified TradeLink Pro") : t("Pending ID Verification")}
              </span>

              {reviewCount > 0 && (
                <Link
                  href={`/workers/${profile.id}`}
                  className="inline-flex items-center gap-1 bg-amber-400 text-[#0B1F44] text-xs font-extrabold px-2.5 py-1 rounded-full hover:bg-amber-300 transition"
                >
                  <span>★ {avgRating.toFixed(1)}</span>
                  <span className="font-semibold">
                    ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
                  </span>
                </Link>
              )}

              <span className="text-xs text-blue-200">
                {profile.service_area}{" "}{t("•")}{" "}{profile.years_experience}{" "}{t("yrs exp")}
                {profile.age ? ` • ${t("Age {age}", { age: profile.age })}` : ""}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold">{profile.full_name}</h1>

            <p className="text-xs text-blue-100">
              {profile.phone && <>{t("Phone:")}{" "}{profile.phone}{" "}{t("•")}{" "}</>}
              {profile.languages && <>{t("Languages:")}{" "}{profile.languages}</>}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {displayedRates.map((tr) => (
                <span
                  key={tr.trade}
                  className="bg-white/10 border border-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
                >
                  {t(tr.trade)}: <span className="text-blue-200">${tr.hourly_rate}{t("/hr")}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setEditingProfile(true)}
            className="bg-white text-[#0B1F44] text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-50 transition"
          >
            {t("Edit Profile & Rates")}
          </button>
          <Link
            href={`/workers/${profile.id}`}
            className="bg-blue-800/80 border border-white/20 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-700 transition text-center"
          >
            {t("View Public Page & Reviews")}
          </Link>
        </div>
      </section>

      {banner && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
          {banner}
        </div>
      )}

      {/* Visual Job Stickers Feed */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F44]">
              {t("Your Assigned & Available Jobs ({count})", { count: jobs.length })}
            </h2>
            <p className="text-sm text-slate-500">{t("Review urgency, timing, property details, and job scopes")}</p>
          </div>
          <button
            type="button"
            onClick={() => setShowCalendar((v) => !v)}
            className="text-sm font-semibold text-blue-700 hover:underline"
          >
            {showCalendar ? t("Hide calendar") : t("View my schedule")}
          </button>
        </div>

        {showCalendar && (
          <JobCalendar
            jobs={jobs.filter((j) => j.assigned_worker_id === userId)}
            title={t("Your Schedule")}
            emptyText="Jobs you're assigned to will appear here on their scheduled date."
          />
        )}

        {jobs.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            {t("No open repair requests right now. Check back soon!")}
          </div>
        ) : (
          <div className="space-y-5">
            {jobs.map((job) => {
              const isAssignedToMe = job.assigned_worker_id === userId;
              const alreadyBid = myBidJobIds.has(job.id);
              const canMessage = isAssignedToMe || alreadyBid;
              const isChatOpen = openChatJobId === job.id;
              const thread = messagesByJob[job.id] || [];
              const urg = getUrgencyVisuals(job.urgency);

              return (
                <div
                  key={job.id}
                  id={`job-${job.id}`}
                  className={`scroll-mt-24 rounded-2xl border p-6 shadow-sm hover:shadow-md transition space-y-4 ${urg.border} ${
                    isAssignedToMe ? "bg-emerald-50/40" : "bg-white"
                  }`}
                >
                  {/* Top Bar: Trade Pill + Urgency Pulse + Posted Time */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-[#0B1F44] text-white text-xs font-bold px-3 py-1 rounded-lg">
                        {t(job.trade)}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase px-2.5 py-1 rounded-lg border ${urg.badge}`}
                      >
                        <span className={`w-2 h-2 rounded-full ${urg.dot}`} />
                        {t(urg.label)}
                      </span>

                      {isAssignedToMe && (
                        <span className="bg-emerald-600 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                          {t("Assigned to You")}
                        </span>
                      )}
                    </div>

                    <span className="text-xs font-medium text-slate-400">
                      {t("Posted")}{" "}{formatTimeAgo(t, job.created_at)}
                    </span>
                  </div>

                  {/* Title & Work Scope */}
                  <div>
                    <h3 className="text-lg font-extrabold text-[#0B1F44] leading-snug">
                      {job.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 whitespace-pre-line">
                      {job.description}
                    </p>
                    {job.photos && job.photos.length > 0 && (
                      <div className="mt-3">
                        <JobPhotos paths={job.photos} size="sm" />
                      </div>
                    )}
                  </div>

                  {jobAddresses[job.id] && (
                    <p className="text-xs text-slate-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                      <span className="font-semibold text-emerald-800">{t("Job address:")}</span>{" "}
                      {formatAddress(jobAddresses[job.id])}
                    </p>
                  )}

                  {/* 2x2 Visual Spec Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F3F2EE]/80 border border-slate-200/80 rounded-xl p-3.5 text-xs">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t("Location")}
                      </p>
                      <p className="font-bold text-[#0B1F44] truncate mt-0.5">
                        {job.service_area}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t("Scheduled")}
                      </p>
                      <p className="font-bold text-[#0B1F44] truncate mt-0.5">
                        {formatScheduledDate(job.scheduled_date, lang)}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{t(job.preferred_time || "Flexible")}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t("Property")}
                      </p>
                      <p className="font-semibold text-slate-700 truncate mt-0.5">
                        {t(job.property_type || "Apartment / Condo")}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        {t("Materials")}
                      </p>
                      <p className="font-semibold text-slate-700 truncate mt-0.5">
                        {t(job.materials_provided || "Pro supplies parts")}
                      </p>
                    </div>
                  </div>

                  {/* Bottom Action Footer */}
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500 capitalize">
                      {t("Mode:")}{" "}{t((job.match_mode || "bidding").replace("_", " "))}
                    </span>

                    <div className="flex items-center gap-2">
                      {canMessage && (
                        <button
                          type="button"
                          onClick={() => toggleMessages(job.id)}
                          className="text-xs font-semibold text-blue-700 hover:text-[#0B1F44] bg-white border border-slate-300 px-3.5 py-1.5 rounded-xl transition"
                        >
                          {isChatOpen ? t("Hide Messages") : t("Message Homeowner")}
                        </button>
                      )}

                      {isAssignedToMe ? (
                        <span className="text-xs font-semibold bg-emerald-600 text-white px-3.5 py-1.5 rounded-xl">
                          {t("Hired")}
                        </span>
                      ) : alreadyBid ? (
                        <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl">
                          {t("Quote Submitted")}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveBidJobId(activeBidJobId === job.id ? null : job.id)
                          }
                          className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 transition"
                        >
                          {activeBidJobId === job.id ? t("Cancel") : t("Send Quote")}
                        </button>
                      )}
                    </div>
                  </div>

                  {activeBidJobId === job.id && (
                    <form
                      onSubmit={(e) => handleSendBid(e, job.id)}
                      className="pt-4 mt-2 border-t border-slate-200 space-y-3 bg-slate-50 p-4 rounded-xl"
                    >
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                          {t("Estimated Quote ($)")}
                        </label>
                        <input
                          required
                          type="number"
                          min="1"
                          value={bidAmount}
                          onChange={(e) => setBidAmount(e.target.value)}
                          placeholder="e.g., 150"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                          {t("Message & Availability")}
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={bidNote}
                          onChange={(e) => setBidNote(e.target.value)}
                          placeholder={t("Include when you can arrive and what your quote covers...")}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submittingBid}
                        className="bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-lg hover:bg-blue-800"
                      >
                        {submittingBid ? t("Sending...") : t("Submit Quote")}
                      </button>
                    </form>
                  )}

                  {isChatOpen && (
                    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {t("Job Messages")}
                      </p>

                      {thread.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          {t("No messages yet. Introduce yourself or confirm arrival timing!")}
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {thread.map((msg) => {
                            const isMine = msg.sender_id === userId;
                            return (
                              <div
                                key={msg.id}
                                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                              >
                                <div
                                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                                    isMine
                                      ? "bg-[#0B1F44] text-white"
                                      : "bg-white border border-slate-200 text-[#0B1F44]"
                                  }`}
                                >
                                  {msg.image_path && <ChatImage path={msg.image_path} />}
                                  {msg.body && <p className={msg.image_path ? "mt-1.5" : ""}>{msg.body}</p>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => handleSendMessage(e, job.id)}
                        className="flex gap-2 pt-1"
                      >
                        <label
                          title={t("Send a photo")}
                          aria-label={t("Send a photo")}
                          className={`shrink-0 w-9 h-9 rounded-xl border border-slate-300 bg-white text-slate-600 hover:text-blue-700 hover:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500 flex items-center justify-center cursor-pointer transition ${
                            sendingMsg ? "opacity-50 pointer-events-none" : ""
                          }`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.9a2 2 0 001.7-.9l.8-1.2A2 2 0 0110.1 4h3.8a2 2 0 011.7.9l.8 1.2a2 2 0 001.7.9H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) handleSendPhoto(job.id, userId, file);
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={newMessageText[job.id] || ""}
                          onChange={(e) =>
                            setNewMessageText((prev) => ({
                              ...prev,
                              [job.id]: e.target.value,
                            }))
                          }
                          placeholder={t("Write a message to the homeowner...")}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F44]"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg}
                          className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800"
                        >
                          {t("Send")}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
