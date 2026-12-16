"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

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
  trade_rates?: TradeRate[];
};

type JobRow = {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  preferred_time?: string;
  property_type?: string;
  materials_provided?: string;
  description: string;
  match_mode: string;
  status: string;
  assigned_worker_id?: string | null;
  created_at: string;
};

type MessageItem = {
  id: string;
  job_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

const ALL_TRADES = ["Plumbing", "Electrical", "Carpentry", "HVAC", "General Repair"];

export default function WorkersPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [myBidJobIds, setMyBidJobIds] = useState<Set<string>>(new Set());

  // Onboarding / Edit profile state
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

      if (isMounted && wp) {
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
    const nextTrade = ALL_TRADES.find((t) => !used.has(t));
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
      throw new Error(`Failed uploading ${prefix} photo: ${error.message}`);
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
    if (!supabase || !userId || tradeRates.length === 0) return;

    const parsedAge = Number(age);
    if (!parsedAge || parsedAge < 18) {
      setBanner("You must be at least 18 years old to register as a TradeLink pro.");
      return;
    }

    const uniqueTrades = new Set(tradeRates.map((tr) => tr.trade));
    if (uniqueTrades.size !== tradeRates.length) {
      setBanner("Please select each trade only once.");
      return;
    }

    if (!profile?.id_document_url && !idFile) {
      setBanner("Please upload a clear photo of your Driver's License or Government ID.");
      return;
    }
    if (!profile?.selfie_url && !selfieFile) {
      setBanner("Please upload a clear photo of yourself.");
      return;
    }

    setSavingProfile(true);
    setBanner(null);

    try {
      let idDocPath = profile?.id_document_url || "";
      let selfiePath = profile?.selfie_url || "";
      let publicAvatarUrl = profile?.avatar_url || "";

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
        is_verified: profile?.is_verified ?? false,
      };

      const { data, error } = await supabase
        .from("worker_profiles")
        .upsert(payload)
        .select()
        .single();

      if (error) {
        setBanner(`Error saving pro profile: ${error.message}`);
      } else if (data) {
        setProfile({ ...data, trade_rates: tradeRates });
        setEditingProfile(false);
        setIdFile(null);
        setSelfieFile(null);
        setBanner(
          "Application & profile photo saved! An admin will review your ID to activate your Verified badge."
        );

        if (jobs.length === 0) {
          const { data: jobsData } = await supabase
            .from("repair_jobs")
            .select("*")
            .eq("status", "open")
            .order("created_at", { ascending: false });
          if (jobsData) setJobs(jobsData);
        }
      }
    } catch (err: unknown) {
      setBanner(err instanceof Error ? err.message : "Could not upload verification files.");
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
      setBanner(`Could not submit quote: ${error.message}`);
    } else {
      setMyBidJobIds((prev) => new Set(prev).add(jobId));
      setActiveBidJobId(null);
      setBidAmount("");
      setBidNote("");
      setBanner("Quote submitted! You can now message the homeowner on that job.");
    }
  }

  async function toggleMessages(jobId: string) {
    if (openChatJobId === jobId) {
      setOpenChatJobId(null);
      return;
    }

    setOpenChatJobId(jobId);
    if (!supabase) return;

    const { data } = await supabase
      .from("job_messages")
      .select("id, job_id, sender_id, body, created_at")
      .eq("job_id", jobId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessagesByJob((prev) => ({ ...prev, [jobId]: data }));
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

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Loading TradeLink Pro Portal...
      </div>
    );
  }

  if (!profile || editingProfile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-extrabold text-[#0B1F44]">
              {profile ? "Edit Pro Profile & Verification" : "Apply as a TradeLink Pro"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Complete your contact details, trades &amp; hourly rates, and identity verification photos.
            </p>
          </div>
          {profile && (
            <button
              type="button"
              onClick={() => setEditingProfile(false)}
              className="text-xs font-semibold text-slate-600 bg-white border border-slate-300 px-3.5 py-2 rounded-xl hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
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
                Full Legal Name
              </label>
              <input
                required
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Matches your government ID"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Age (18+)</label>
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
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Phone Number</label>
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
                Preferred Languages Spoken
              </label>
              <input
                required
                type="text"
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                placeholder="e.g., Hebrew, English, French, Russian"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
              />
            </div>
          </div>

          <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-bold text-[#0B1F44]">
                Your Trades &amp; Hourly Wages
              </label>
              {tradeRates.length < ALL_TRADES.length && (
                <button
                  type="button"
                  onClick={addTradeRow}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  + Add Another Trade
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
                      {ALL_TRADES.map((t) => (
                        <option key={t} value={t}>
                          {t}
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
                    <span className="absolute right-2.5 top-2.5 text-xs text-slate-400">/hr</span>
                  </div>

                  <div className="col-span-1 text-right">
                    {tradeRates.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTradeRow(index)}
                        className="text-xs font-bold text-red-600 hover:text-red-800 px-1.5 py-1"
                        aria-label="Remove trade"
                      >
                        &times;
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
                Service Area / Location
              </label>
              <input
                required
                type="text"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                placeholder="e.g., Rehavia / City Center"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
                Years of Experience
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
              <h2 className="text-sm font-bold text-[#0B1F44]">Identity &amp; Profile Photos</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Your ID is reviewed privately by admins only. Your profile photo appears on your pro card.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-[#0B1F44]">
                  1. Government ID / Driver&apos;s License
                </label>
                <input
                  type="file"
                  accept="image/*"
                  required={!profile?.id_document_url}
                  onChange={(e) => setIdFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1F44] file:text-white hover:file:bg-blue-800"
                />
                {profile?.id_document_url && !idFile && (
                  <p className="text-[11px] font-medium text-emerald-700">
                    ID document on file (choose file to replace)
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-300 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-[#0B1F44]">
                  2. Profile Picture (Photo of Yourself)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  required={!profile?.selfie_url}
                  onChange={(e) => setSelfieFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#0B1F44] file:text-white hover:file:bg-blue-800"
                />
                {profile?.selfie_url && !selfieFile && (
                  <p className="text-[11px] font-medium text-emerald-700">
                    Profile photo on file (choose file to replace)
                  </p>
                )}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              Bio &amp; Specialties
            </label>
            <textarea
              required
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell homeowners about your licenses, tools, and experience..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full bg-[#0B1F44] text-white font-semibold py-3.5 rounded-xl hover:bg-blue-800 transition disabled:opacity-60"
          >
            {savingProfile
              ? "Uploading & Saving Application..."
              : profile
              ? "Save Profile Changes"
              : "Submit Pro Application"}
          </button>
        </form>
      </div>
    );
  }

  const displayedRates =
    profile.trade_rates && profile.trade_rates.length > 0
      ? profile.trade_rates
      : [{ trade: profile.trade, hourly_rate: profile.hourly_rate }];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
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
                {profile.is_verified ? "Verified TradeLink Pro" : "Pending ID Verification"}
              </span>
              <span className="text-xs text-blue-200">
                {profile.service_area} &bull; {profile.years_experience} yrs exp
                {profile.age ? ` • Age ${profile.age}` : ""}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold">{profile.full_name}</h1>

            <p className="text-xs text-blue-100">
              {profile.phone && <>Phone: {profile.phone} &bull; </>}
              {profile.languages && <>Languages: {profile.languages}</>}
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {displayedRates.map((tr) => (
                <span
                  key={tr.trade}
                  className="bg-white/10 border border-white/20 text-white text-xs font-semibold px-3 py-1.5 rounded-xl"
                >
                  {tr.trade}: <span className="text-blue-200">${tr.hourly_rate}/hr</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditingProfile(true)}
          className="bg-white text-[#0B1F44] text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-50 transition shrink-0"
        >
          Edit Profile &amp; Rates
        </button>
      </section>

      {banner && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
          {banner}
        </div>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold text-[#0B1F44]">
            Your Assigned &amp; Available Jobs ({jobs.length})
          </h2>
          <p className="text-sm text-slate-500">Review urgency, timing, property details, and job scopes</p>
        </div>

        {jobs.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            No open repair requests right now. Check back soon!
          </div>
        ) : (
          <div className="space-y-4">
            {jobs.map((job) => {
              const isAssignedToMe = job.assigned_worker_id === userId;
              const alreadyBid = myBidJobIds.has(job.id);
              const canMessage = isAssignedToMe || alreadyBid;
              const isChatOpen = openChatJobId === job.id;
              const thread = messagesByJob[job.id] || [];

              return (
                <div
                  key={job.id}
                  className="bg-white border border-slate-300 rounded-2xl p-6 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-slate-100 border border-slate-200 text-[#0B1F44] font-semibold px-2.5 py-1 rounded-md">
                        {job.trade}
                      </span>
                      <span className="bg-amber-50 border border-amber-200 text-amber-800 font-semibold uppercase px-2.5 py-1 rounded-md">
                        Urgency: {job.urgency || "standard"}
                      </span>
                      {job.property_type && (
                        <span className="bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-md">
                          {job.property_type}
                        </span>
                      )}
                      {job.materials_provided && (
                        <span className="bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-md">
                          {job.materials_provided}
                        </span>
                      )}
                      {isAssignedToMe && (
                        <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold px-2.5 py-1 rounded-md">
                          Assigned to You
                        </span>
                      )}
                    </div>
                    <span className="text-slate-500">
                      Area: {job.service_area} &bull;{" "}
                      <strong>Time:</strong> {job.preferred_time || "Flexible"}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#0B1F44]">{job.title}</h3>
                  <p className="text-sm text-slate-600 whitespace-pre-line">{job.description}</p>

                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 capitalize">
                      Mode: {(job.match_mode || "bidding").replace("_", " ")}
                    </span>

                    <div className="flex items-center gap-2">
                      {canMessage && (
                        <button
                          type="button"
                          onClick={() => toggleMessages(job.id)}
                          className="text-xs font-semibold text-blue-700 hover:text-[#0B1F44] bg-white border border-slate-300 px-3.5 py-1.5 rounded-xl transition"
                        >
                          {isChatOpen ? "Hide Messages" : "Message Homeowner"}
                        </button>
                      )}

                      {isAssignedToMe ? (
                        <span className="text-xs font-semibold bg-emerald-600 text-white px-3.5 py-1.5 rounded-xl">
                          Hired
                        </span>
                      ) : alreadyBid ? (
                        <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl">
                          Quote Submitted
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setActiveBidJobId(activeBidJobId === job.id ? null : job.id)
                          }
                          className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 transition"
                        >
                          {activeBidJobId === job.id ? "Cancel" : "Send Quote"}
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
                          Estimated Quote ($)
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
                          Message &amp; Availability
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={bidNote}
                          onChange={(e) => setBidNote(e.target.value)}
                          placeholder="Include when you can arrive and what your quote covers..."
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submittingBid}
                        className="bg-blue-700 text-white text-xs font-semibold px-5 py-2.5 rounded-lg hover:bg-blue-800"
                      >
                        {submittingBid ? "Sending..." : "Submit Quote"}
                      </button>
                    </form>
                  )}

                  {isChatOpen && (
                    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Job Messages
                      </p>

                      {thread.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          No messages yet. Introduce yourself or confirm arrival timing!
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
                                  <p>{msg.body}</p>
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
                        <input
                          type="text"
                          value={newMessageText[job.id] || ""}
                          onChange={(e) =>
                            setNewMessageText((prev) => ({
                              ...prev,
                              [job.id]: e.target.value,
                            }))
                          }
                          placeholder="Write a message to the homeowner..."
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F44]"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg}
                          className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800"
                        >
                          Send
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
