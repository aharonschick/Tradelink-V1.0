"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface WorkerSummary {
  id: string;
  full_name: string;
  trade: string;
  hourly_rate: number;
  years_experience: number;
  is_verified: boolean;
}

interface BidItem {
  id: string;
  job_id: string;
  worker_id: string;
  amount: number;
  note: string;
  status: string;
  created_at: string;
  worker?: WorkerSummary;
}

interface JobItem {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  description?: string;
  status: string;
  assigned_worker_id?: string | null;
  created_at: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState<string>("");
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [bidsByJob, setBidsByJob] = useState<Record<string, BidItem[]>>({});
  const [acceptingBidId, setAcceptingBidId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      if (!isSupabaseConfigured || !supabase) {
        setDisplayName("Friend");
        setJobsLoading(false);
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
      const savedName = user.user_metadata?.full_name?.trim();
      const fallbackName = savedName || (user.email ? user.email.split("@")[0] : "there");
      if (isMounted) setDisplayName(fallbackName);

      // 1. Fetch homeowner's repair_jobs
      const { data: jobData, error: jobsError } = await supabase
        .from("repair_jobs")
        .select("id, title, trade, service_area, description, status, assigned_worker_id, created_at")
        .eq("homeowner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (jobsError) {
        console.error("Error fetching user repair_jobs:", jobsError);
      }

      const loadedJobs: JobItem[] = jobData || [];
      if (isMounted) setJobs(loadedJobs);

      // 2. Fetch all bids for these jobs + matching worker profiles
      if (loadedJobs.length > 0) {
        const jobIds = loadedJobs.map((j) => j.id);
        const { data: bidsData } = await supabase
          .from("job_bids")
          .select("id, job_id, worker_id, amount, note, status, created_at")
          .in("job_id", jobIds)
          .order("created_at", { ascending: false });

        if (bidsData && bidsData.length > 0) {
          const workerIds = Array.from(new Set(bidsData.map((b) => b.worker_id)));
          const { data: workersData } = await supabase
            .from("worker_profiles")
            .select("id, full_name, trade, hourly_rate, years_experience, is_verified")
            .in("id", workerIds);

          const workerMap = new Map<string, WorkerSummary>();
          (workersData || []).forEach((w) => workerMap.set(w.id, w));

          const grouped: Record<string, BidItem[]> = {};
          bidsData.forEach((b) => {
            const enriched: BidItem = {
              ...b,
              worker: workerMap.get(b.worker_id),
            };
            if (!grouped[b.job_id]) grouped[b.job_id] = [];
            grouped[b.job_id].push(enriched);
          });

          if (isMounted) setBidsByJob(grouped);
        }
      }

      if (isMounted) setJobsLoading(false);
    }

    loadDashboard();
    return () => {
      isMounted = false;
    };
  }, [router]);

  async function handleAcceptBid(jobId: string, bid: BidItem) {
    if (!supabase) return;
    setAcceptingBidId(bid.id);
    setStatusBanner(null);

    try {
      // 1. Mark accepted bid as 'accepted' and decline other bids on this job
      const { error: acceptError } = await supabase
        .from("job_bids")
        .update({ status: "accepted" })
        .eq("id", bid.id);

      if (acceptError) {
        setStatusBanner(`Could not accept quote: ${acceptError.message}`);
        setAcceptingBidId(null);
        return;
      }

      await supabase
        .from("job_bids")
        .update({ status: "declined" })
        .eq("job_id", jobId)
        .neq("id", bid.id);

      // 2. Assign worker to repair_jobs and set status to 'in_progress'
      const { error: jobUpdateError } = await supabase
        .from("repair_jobs")
        .update({
          assigned_worker_id: bid.worker_id,
          status: "in_progress",
        })
        .eq("id", jobId);

      if (jobUpdateError) {
        setStatusBanner(`Quote accepted, but job status update failed: ${jobUpdateError.message}`);
      } else {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, assigned_worker_id: bid.worker_id, status: "in_progress" }
              : j
          )
        );
        setBidsByJob((prev) => ({
          ...prev,
          [jobId]: (prev[jobId] || []).map((b) => ({
            ...b,
            status: b.id === bid.id ? "accepted" : "declined",
          })),
        }));
        setStatusBanner(
          `Quote accepted! ${bid.worker?.full_name || "Your pro"} is now assigned to this repair.`
        );
      }
    } finally {
      setAcceptingBidId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Instant Personal Greeting Banner */}
      <section className="bg-gradient-to-r from-[#0B1F44] to-blue-800 text-white rounded-3xl p-8 shadow-sm space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {displayName ? `Hi, ${displayName}, how can I help you?` : "Welcome back, how can I help you?"}
        </h1>
        <p className="text-blue-100 text-sm">
          Manage your repair requests, review quotes from local pros, and track active jobs all in one place.
        </p>
      </section>

      {/* Instant Quick Action Cards */}
      <section className="grid sm:grid-cols-2 gap-5">
        <Link
          href="/jobs/new"
          className="bg-white border border-slate-300 hover:border-blue-600 rounded-2xl p-6 shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0B1F44] group-hover:text-blue-700 transition">
              Find Help for a Repair
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Describe what needs fixing with Bob and connect with local tradespeople.
            </p>
          </div>
          <span className="bg-[#0B1F44] text-white w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0">
            +
          </span>
        </Link>

        <Link
          href="/"
          className="bg-white border border-slate-300 hover:border-blue-600 rounded-2xl p-6 shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0B1F44] group-hover:text-blue-700 transition">
              Browse Verified Pros
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Explore background-reviewed local specialists by trade or service area.
            </p>
          </div>
          <span className="bg-slate-100 border border-slate-300 text-[#0B1F44] w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0">
            &rarr;
          </span>
        </Link>
      </section>

      {statusBanner && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
          {statusBanner}
        </div>
      )}

      {/* Your Active Jobs & Worker Bids */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0B1F44]">Your Repair Requests</h2>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            + New Request
          </Link>
        </div>

        {jobsLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-20 bg-slate-100 rounded-2xl" />
            <div className="h-20 bg-slate-100 rounded-2xl" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              You haven&apos;t posted any repair requests yet.
            </p>
            <Link
              href="/jobs/new"
              className="inline-block bg-[#0B1F44] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-800 transition"
            >
              Find Help Now
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {jobs.map((job) => {
              const jobBids = bidsByJob[job.id] || [];
              const acceptedBid = jobBids.find(
                (b) => b.status === "accepted" || b.worker_id === job.assigned_worker_id
              );

              return (
                <div
                  key={job.id}
                  className="border border-slate-300 rounded-2xl p-5 sm:p-6 space-y-4 bg-[#F3F2EE]/40"
                >
                  {/* Job Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-lg font-bold text-[#0B1F44]">{job.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {job.trade} &bull; {job.service_area}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-center">
                      {acceptedBid ? (
                        <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-3 py-1 rounded-full">
                          Pro Assigned: {acceptedBid.worker?.full_name || "Accepted"}
                        </span>
                      ) : (
                        <span className="bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold px-3 py-1 rounded-full">
                          {jobBids.length} {jobBids.length === 1 ? "Quote" : "Quotes"}
                        </span>
                      )}

                      <span className="bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold uppercase px-3 py-1 rounded-full">
                        {(job.status || "open").replace("_", " ")}
                      </span>
                    </div>
                  </div>

                  {/* Worker Bids Section */}
                  {jobBids.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-xs text-slate-500">
                      Waiting for local pros to review your scope and submit quotes.
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Quotes from Local Pros
                      </p>
                      {jobBids.map((bid) => {
                        const isAccepted =
                          bid.status === "accepted" || job.assigned_worker_id === bid.worker_id;
                        const isDeclined = bid.status === "declined";

                        return (
                          <div
                            key={bid.id}
                            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                              isAccepted
                                ? "bg-emerald-50/70 border-emerald-300"
                                : "bg-white border-slate-200"
                            }`}
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm text-[#0B1F44]">
                                  {bid.worker?.full_name || "Local Tradesperson"}
                                </span>
                                {bid.worker?.is_verified && (
                                  <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                                    Verified Pro
                                  </span>
                                )}
                                {bid.worker && (
                                  <span className="text-xs text-slate-500">
                                    &bull; {bid.worker.years_experience} yrs exp (${bid.worker.hourly_rate}/hr)
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-slate-600">{bid.note}</p>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                              <div className="text-left sm:text-right">
                                <p className="text-xs text-slate-500">Quote</p>
                                <p className="text-lg font-extrabold text-[#0B1F44]">${bid.amount}</p>
                              </div>

                              {isAccepted ? (
                                <span className="bg-emerald-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl">
                                  Accepted
                                </span>
                              ) : isDeclined || job.assigned_worker_id ? (
                                <span className="text-xs font-medium text-slate-400 px-3 py-2">
                                  Not Selected
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={acceptingBidId === bid.id}
                                  onClick={() => handleAcceptBid(job.id, bid)}
                                  className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
                                >
                                  {acceptingBidId === bid.id ? "Accepting..." : "Accept Quote"}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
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
