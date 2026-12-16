"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type WorkerProfile = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  bio: string;
  is_verified: boolean;
};

type JobRow = {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  preferred_time?: string;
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

export default function WorkersPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [myBidJobIds, setMyBidJobIds] = useState<Set<string>>(new Set());

  // Onboarding form state
  const [fullName, setFullName] = useState("");
  const [trade, setTrade] = useState("Plumbing");
  const [serviceArea, setServiceArea] = useState("");
  const [hourlyRate, setHourlyRate] = useState("75");
  const [yearsExp, setYearsExp] = useState("5");
  const [bio, setBio] = useState("");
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
        setProfile(wp);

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

  async function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setSavingProfile(true);
    setBanner(null);

    const payload = {
      id: userId,
      full_name: fullName.trim(),
      trade,
      service_area: serviceArea.trim(),
      hourly_rate: Number(hourlyRate) || 65,
      years_experience: Number(yearsExp) || 1,
      bio: bio.trim(),
      is_verified: false,
    };

    const { data, error } = await supabase
      .from("worker_profiles")
      .upsert(payload)
      .select()
      .single();

    setSavingProfile(false);

    if (error) {
      setBanner(`Error saving pro profile: ${error.message}`);
    } else if (data) {
      setProfile(data);
      const { data: jobsData } = await supabase
        .from("repair_jobs")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      if (jobsData) setJobs(jobsData);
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

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-10 space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold text-[#0B1F44]">Join TradeLink as a Pro</h1>
          <p className="text-sm text-slate-600 mt-1">
            Create your tradesperson profile to view open homeowner repair requests and submit quotes.
          </p>
        </div>

        {banner && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-sm p-3.5 rounded-xl">
            {banner}
          </div>
        )}

        <form
          onSubmit={handleCreateProfile}
          className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 space-y-4 shadow-sm"
        >
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              Full Name / Business Name
            </label>
            <input
              required
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
                Primary Trade
              </label>
              <select
                value={trade}
                onChange={(e) => setTrade(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white"
              >
                <option>Plumbing</option>
                <option>Electrical</option>
                <option>Carpentry</option>
                <option>HVAC</option>
                <option>General Repair</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
                Service Area
              </label>
              <input
                required
                type="text"
                value={serviceArea}
                onChange={(e) => setServiceArea(e.target.value)}
                placeholder="e.g., Downtown / Northside"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
                Hourly Rate ($)
              </label>
              <input
                required
                type="number"
                min="15"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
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
            className="w-full bg-[#0B1F44] text-white font-semibold py-3 rounded-xl hover:bg-blue-800 transition"
          >
            {savingProfile ? "Creating Pro Profile..." : "Activate Pro Account"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <section className="bg-[#0B1F44] text-white rounded-3xl p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider bg-blue-700 px-2.5 py-1 rounded-full">
            {profile.is_verified ? "Verified TradeLink Pro" : "Pending Verification"}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">{profile.full_name}</h1>
          <p className="text-blue-100 text-sm mt-1">
            {profile.trade} &bull; {profile.service_area} &bull; ${profile.hourly_rate}/hr
          </p>
        </div>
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
          <p className="text-sm text-slate-500">Review urgency, timing, and job scopes</p>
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
                    <div className="flex items-center gap-2">
                      <span className="bg-slate-100 border border-slate-200 text-[#0B1F44] font-semibold px-2.5 py-1 rounded-md">
                        {job.trade}
                      </span>
                      <span className="bg-amber-50 border border-amber-200 text-amber-800 font-semibold uppercase px-2.5 py-1 rounded-md">
                        Urgency: {job.urgency || "standard"}
                      </span>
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
