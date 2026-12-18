"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import Link from "next/link";
import { DEMO_JOBS, DEMO_WORKERS } from "@/lib/demoData";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatScheduledDate } from "@/lib/jobSchedule";
import type { Vars } from "@/lib/i18n";
import JobPhotos from "@/components/JobPhotos";
import { useLanguage } from "@/lib/i18n";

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
  languages?: string;
  avatar_url?: string;
  bio: string;
  is_verified?: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
};

type WorkerSort = "rating" | "price_low" | "experience";

function getDisplayRate(worker: WorkerProfile, trade: string): number {
  if (trade !== "All" && Array.isArray(worker.trade_rates)) {
    const match = worker.trade_rates.find((tr) => tr.trade.toLowerCase() === trade.toLowerCase());
    if (match) return Number(match.hourly_rate) || worker.hourly_rate;
  }
  if (Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0) {
    return Math.min(...worker.trade_rates.map((tr) => Number(tr.hourly_rate) || worker.hourly_rate));
  }
  return worker.hourly_rate;
}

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

const ALL_TRADES = [
  "All",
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

function SittingBob() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none absolute left-1 -top-[76px] w-[72px] sm:left-2 sm:-top-[151px] sm:w-[140px] z-20 aspect-[752/1296]"
    >
      <style>{`
        @keyframes bobLegSway {
          0%, 100% { transform: rotate(5deg); }
          50% { transform: rotate(-5deg); }
        }
        .bob-leg {
          transform-origin: 50% 3%;
          animation: bobLegSway 3.2s ease-in-out infinite;
        }
        .bob-leg-right {
          animation-delay: -1.6s;
        }
        @media (prefers-reduced-motion: reduce) {
          .bob-leg { animation: none; }
        }
      `}</style>
      <img
        src="/bob-sit-leg-left.png"
        alt=""
        className="bob-leg absolute top-[64.2%] left-[18.09%] w-[31.91%]"
      />
      <img
        src="/bob-sit-leg-right.png"
        alt=""
        className="bob-leg bob-leg-right absolute top-[64.2%] left-[50%] w-[33.24%]"
      />
      <img src="/bob-sit-body.webp" alt="" className="absolute top-0 left-0 w-full" />
    </div>
  );
}

export default function HomePage() {
  const { t, lang } = useLanguage();
  // Homeowner / Public state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrade, setSelectedTrade] = useState("All");
  const [workerSort, setWorkerSort] = useState<WorkerSort>("rating");
  const [workers, setWorkers] = useState<WorkerProfile[]>(DEMO_WORKERS);
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);

  // Pro Job Board state (when signed in as a worker)
  const [proProfile, setProProfile] = useState<WorkerProfile | null>(null);
  const [proJobs, setProJobs] = useState<JobRow[]>([]);
  const [myBidJobIds, setMyBidJobIds] = useState<Set<string>>(new Set());
  const [proSearch, setProSearch] = useState("");
  const [proTradeFilter, setProTradeFilter] = useState("All");
  const [proUrgencyFilter, setProUrgencyFilter] = useState("All");
  const [proLocationFilter, setProLocationFilter] = useState("");
  const [onlyMyTrades, setOnlyMyTrades] = useState(false);

  // Quick Quote state on Pro Home Job Board
  const [activeBidJobId, setActiveBidJobId] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidNote, setBidNote] = useState("");
  const [submittingBid, setSubmittingBid] = useState(false);
  const [proBanner, setProBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const client = supabase;
    let isMounted = true;

    async function initHomePage() {
      try {
        const {
          data: { session },
        } = await client.auth.getSession();

        // Check if logged-in user is a registered pro
        if (session?.user) {
          const uid = session.user.id;
          const { data: wp } = await client
            .from("worker_profiles")
            .select("*")
            .eq("id", uid)
            .maybeSingle();

          if (wp && isMounted) {
            setProProfile(wp);

            const [openJobsRes, assignedJobsRes, bidsRes] = await Promise.all([
              client
                .from("repair_jobs")
                .select("*")
                .eq("status", "open")
                .order("created_at", { ascending: false }),
              client
                .from("repair_jobs")
                .select("*")
                .eq("assigned_worker_id", uid)
                .order("created_at", { ascending: false }),
              client.from("job_bids").select("job_id").eq("worker_id", uid),
            ]);

            if (isMounted) {
              const mergedMap = new Map<string, JobRow>();
              (assignedJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
              (openJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
              setProJobs(Array.from(mergedMap.values()));

              if (bidsRes.data) {
                setMyBidJobIds(new Set(bidsRes.data.map((b) => b.job_id)));
              }
            }
            return;
          }
        }

        // Otherwise load public Verified Pros for homeowners/guests
        const { data, error } = await client
          .from("worker_profiles")
          .select("*")
          .eq("is_verified", true)
          .order("average_rating", { ascending: false });

        if (!isMounted) return;
        if (!error && data && data.length > 0) {
          setWorkers(data);
        }
      } catch (err) {
        console.error("Error loading home page:", err);
      }
    }

    initHomePage();
    return () => {
      isMounted = false;
    };
  }, []);

  async function handleQuickBid(e: React.FormEvent, jobId: string) {
    e.preventDefault();
    if (!supabase || !proProfile) return;
    setSubmittingBid(true);
    setProBanner(null);

    const { error } = await supabase.from("job_bids").insert({
      job_id: jobId,
      worker_id: proProfile.id,
      amount: Number(bidAmount),
      note: bidNote.trim(),
      status: "pending",
    });

    setSubmittingBid(false);

    if (error) {
      setProBanner(t("Could not submit quote: {error}", { error: error.message }));
    } else {
      setMyBidJobIds((prev) => new Set(prev).add(jobId));
      setActiveBidJobId(null);
      setBidAmount("");
      setBidNote("");
      setProBanner(t("Quote submitted! Open your Pro Portal to message the homeowner."));
    }
  }

  // =========================================================================
  // VIEW 1: SIGNED-IN PRO JOB BOARD (Visual Job Stickers)
  // =========================================================================
  if (proProfile) {
    const myTradeNames =
      Array.isArray(proProfile.trade_rates) && proProfile.trade_rates.length > 0
        ? proProfile.trade_rates.map((tr) => tr.trade.toLowerCase())
        : [proProfile.trade.toLowerCase()];

    const filteredProJobs = proJobs.filter((job) => {
      const matchesTrade =
        proTradeFilter === "All" ||
        job.trade.toLowerCase() === proTradeFilter.toLowerCase();

      const matchesMyTrades =
        !onlyMyTrades || myTradeNames.includes(job.trade.toLowerCase());

      const matchesUrgency =
        proUrgencyFilter === "All" ||
        (job.urgency || "standard").toLowerCase() === proUrgencyFilter.toLowerCase();

      const loc = proLocationFilter.toLowerCase().trim();
      const matchesLocation =
        !loc || job.service_area.toLowerCase().includes(loc);

      const q = proSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        job.trade.toLowerCase().includes(q) ||
        t(job.trade).toLowerCase().includes(q) ||
        job.service_area.toLowerCase().includes(q);

      return (
        matchesTrade &&
        matchesMyTrades &&
        matchesUrgency &&
        matchesLocation &&
        matchesSearch
      );
    });

    return (
      <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
        {/* Pro Welcome & Quick Stats Header */}
        <section className="bg-gradient-to-r from-[#0B1F44] to-blue-800 text-white rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider bg-blue-700 px-2.5 py-0.5 rounded-full">
                {proProfile.is_verified ? t("Verified Pro") : t("Pending ID Verification")}
              </span>
              <span className="text-xs text-blue-200">{t("Base:")}{" "}{proProfile.service_area}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {t("Welcome back,")}{" "}{proProfile.full_name}
            </h1>
            <p className="text-blue-100 text-sm">
              {t("Browse live homeowner repair requests and filter by location, trade, or urgency.")}
            </p>
          </div>

          <Link
            href="/workers"
            className="bg-white text-[#0B1F44] text-xs font-bold px-5 py-3 rounded-xl hover:bg-blue-50 transition shrink-0 text-center shadow-sm"
          >
            {t("Manage Profile & Messages →")}
          </Link>
        </section>

        {/* Filter & Search Bar */}
        <section className="bg-white border border-slate-300 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          <div className="grid sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                {t("Search Jobs")}
              </label>
              <input
                type="text"
                value={proSearch}
                onChange={(e) => setProSearch(e.target.value)}
                placeholder={t("Search title, issue, or details...")}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#0B1F44]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                {t("Location / Neighborhood")}
              </label>
              <input
                type="text"
                value={proLocationFilter}
                onChange={(e) => setProLocationFilter(e.target.value)}
                placeholder={t("e.g., Rehavia, Baka...")}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#0B1F44]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                {t("Urgency Level")}
              </label>
              <Select
                value={proUrgencyFilter}
                onChange={(v) => setProUrgencyFilter(v)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-[#0B1F44]"
                options={[
                  { value: "All", label: t("All Urgencies") },
                  { value: "emergency", label: t("Emergency (Same-day)") },
                  { value: "urgent", label: t("Urgent (24–48 hrs)") },
                  { value: "standard", label: t("Standard") },
                ]}
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {ALL_TRADES.map((tradeName) => (
                <button
                  key={t(tradeName)}
                  type="button"
                  onClick={() => setProTradeFilter(tradeName)}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
                    proTradeFilter === tradeName
                      ? "bg-[#0B1F44] text-white border-[#0B1F44]"
                      : "bg-slate-50 text-slate-600 border-slate-300 hover:border-blue-400"
                  }`}
                >
                  {t(tradeName)}
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B1F44] cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={onlyMyTrades}
                onChange={(e) => setOnlyMyTrades(e.target.checked)}
                className="h-4 w-4 accent-blue-700 rounded"
              />
              <span>{t("My Trades Only")}</span>
            </label>
          </div>
        </section>

        {proBanner && (
          <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
            {proBanner}
          </div>
        )}

        {/* Filtered Visual Job Stickers Feed */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#0B1F44]">
              {t("Available & Assigned Jobs (")}{filteredProJobs.length})
            </h2>
            {(proSearch ||
              proLocationFilter ||
              proTradeFilter !== "All" ||
              proUrgencyFilter !== "All" ||
              onlyMyTrades) && (
              <button
                type="button"
                onClick={() => {
                  setProSearch("");
                  setProLocationFilter("");
                  setProTradeFilter("All");
                  setProUrgencyFilter("All");
                  setOnlyMyTrades(false);
                }}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                {t("Reset All Filters")}
              </button>
            )}
          </div>

          {filteredProJobs.length === 0 ? (
            <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
              {t("No jobs match your current filters. Try clearing location or trade filters to see more work.")}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {filteredProJobs.map((job) => {
                const isAssignedToMe = job.assigned_worker_id === proProfile.id;
                const alreadyBid = myBidJobIds.has(job.id);
                const urg = getUrgencyVisuals(job.urgency);

                return (
                  <div
                    key={job.id}
                    className={`rounded-2xl border p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 ${urg.border} ${
                      isAssignedToMe ? "bg-emerald-50/40" : "bg-white"
                    }`}
                  >
                    <div className="space-y-3.5">
                      {/* Top Bar: Trade Pill + Urgency Pulse + Posted Time */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 bg-[#0B1F44] text-white text-xs font-bold px-3 py-1 rounded-lg">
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

                        <span className="text-xs font-medium text-slate-400 shrink-0">
                          {formatTimeAgo(t, job.created_at)}
                        </span>
                      </div>

                      {/* Job Title & Scope */}
                      <div>
                        <h3 className="text-lg font-extrabold text-[#0B1F44] leading-snug">
                          {job.title}
                        </h3>
                        <p className="text-sm text-slate-600 mt-1.5 whitespace-pre-line line-clamp-3">
                          {job.description}
                        </p>
                        {job.photos && job.photos.length > 0 && (
                          <div className="mt-3">
                            <JobPhotos paths={job.photos} size="sm" />
                          </div>
                        )}
                      </div>

                      {/* 2x2 Visual Spec Grid */}
                      <div className="grid grid-cols-2 gap-2.5 bg-[#F3F2EE]/80 border border-slate-200/80 rounded-xl p-3 text-xs">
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
                    </div>

                    {/* Bottom Action Footer */}
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-500 capitalize">
                          {t("Mode:")}{" "}{t((job.match_mode || "bidding").replace("_", " "))}
                        </span>

                        {isAssignedToMe ? (
                          <Link
                            href="/workers"
                            className="bg-emerald-600 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-emerald-700 transition"
                          >
                            {t("Open Job & Chat →")}
                          </Link>
                        ) : alreadyBid ? (
                          <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1.5 rounded-xl">
                            {t("Quote Sent")}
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

                      {activeBidJobId === job.id && (
                        <form
                          onSubmit={(e) => handleQuickBid(e, job.id)}
                          className="pt-3 border-t border-slate-200 space-y-2.5 bg-slate-50 p-3.5 rounded-xl"
                        >
                          <input
                            required
                            type="number"
                            min="1"
                            value={bidAmount}
                            onChange={(e) => setBidAmount(e.target.value)}
                            placeholder={t("Your Quote ($)")}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <textarea
                            required
                            rows={2}
                            value={bidNote}
                            onChange={(e) => setBidNote(e.target.value)}
                            placeholder={t("Availability & what your quote includes...")}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="submit"
                            disabled={submittingBid}
                            className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg hover:bg-blue-800"
                          >
                            {submittingBid ? t("Sending...") : t("Submit Quote")}
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: HOMEOWNER & GUEST MARKETPLACE HOMEPAGE
  // =========================================================================
  const filteredExamples = DEMO_JOBS.filter((job) => {
    const matchesTrade =
      selectedTrade === "All" ||
      job.trade.toLowerCase().includes(selectedTrade.toLowerCase());
    const matchesQuery =
      !searchQuery.trim() ||
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.trade.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t(job.title).toLowerCase().includes(searchQuery.toLowerCase()) ||
      t(job.description).toLowerCase().includes(searchQuery.toLowerCase()) ||
      t(job.trade).toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTrade && matchesQuery;
  });

  const filteredWorkers = workers.filter((worker) => {
    const allWorkerTrades =
      Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0
        ? worker.trade_rates.map((tr) => tr.trade)
        : [worker.trade || ""];

    const fullName = worker.full_name || "";
    const serviceArea = worker.service_area || "";
    const langs = worker.languages || "";
    const bio = worker.bio || "";

    const matchesTrade =
      selectedTrade === "All" ||
      allWorkerTrades.some((tradeName) => tradeName.toLowerCase().includes(selectedTrade.toLowerCase()));

    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      fullName.toLowerCase().includes(q) ||
      allWorkerTrades.some(
        (tradeName) =>
          tradeName.toLowerCase().includes(q) || t(tradeName).toLowerCase().includes(q)
      ) ||
      serviceArea.toLowerCase().includes(q) ||
      langs.toLowerCase().includes(q) ||
      bio.toLowerCase().includes(q);

    return matchesTrade && matchesQuery;
  });

  const sortedWorkers = [...filteredWorkers].sort((a, b) => {
    if (workerSort === "price_low") {
      return getDisplayRate(a, selectedTrade) - getDisplayRate(b, selectedTrade);
    }
    if (workerSort === "experience") {
      return (b.years_experience || 0) - (a.years_experience || 0);
    }
    return (
      Number(b.average_rating || 0) - Number(a.average_rating || 0) ||
      Number(b.review_count || 0) - Number(a.review_count || 0)
    );
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-14">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-white to-slate-100 border border-slate-300 rounded-3xl px-6 py-12 sm:py-16 text-center shadow-sm space-y-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F44] max-w-3xl mx-auto">
          {t("Hire local tradespeople the easy way.")}
        </h1>

        <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
          {t("TradeLink helps you find the perfect person for any job, with the ability to message, track, and pay all on one platform.")}
        </p>

        {/* Search Bar with Bob sitting on it */}
        <div className="max-w-3xl mx-auto pt-24 sm:pt-40">
          <div className="relative z-10 max-w-2xl mx-auto sm:mb-9 flex flex-col sm:flex-row items-stretch sm:items-center bg-white border border-slate-300 rounded-2xl p-1.5 shadow-sm focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 transition">
            <SittingBob />
            <div className="flex items-center flex-1 pl-[72px] sm:pl-[132px] pr-3 py-2">
              <svg
                className="w-5 h-5 text-slate-400 mr-2.5 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("How can I help you today?")}
                className="w-full text-sm text-[#0B1F44] placeholder-slate-400 focus:outline-none bg-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2"
                >
                  {t("Clear")}
                </button>
              )}
            </div>
            <Link
              href="/jobs/new"
              className="bg-[#0B1F44] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-blue-800 transition text-center shrink-0 shadow-sm"
            >
              {t("Find Help")}
            </Link>
          </div>

          {/* Quick Trade Filter Bubbles */}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {ALL_TRADES.map((trade) => (
              <button
                key={trade}
                type="button"
                onClick={() => setSelectedTrade(trade)}
                className={`text-xs font-medium px-3.5 py-1.5 rounded-full border transition ${
                  selectedTrade === trade
                    ? "bg-blue-700 text-white border-blue-700 shadow-sm"
                    : "bg-white text-slate-600 border-slate-300 hover:border-blue-400 hover:text-[#0B1F44]"
                }`}
              >
                {t(trade)}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1">
          <Link
            href="/workers"
            className="text-sm font-semibold text-blue-700 hover:text-[#0B1F44] transition"
          >
            {t("Are you a skilled tradesperson? Open Pro Portal →")}
          </Link>
        </div>
      </section>

      {/* Featured Verified Workers */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">{t("Featured Verified Pros")}</h2>
            <p className="text-sm text-slate-500">
              {t("Click any pro's card to view all their trades & hourly wages, or open their full profile & reviews")}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
              {t("Sort by")}
              <Select
                value={workerSort}
                onChange={(v) => setWorkerSort(v as WorkerSort)}
                className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-[#0B1F44]"
                options={[
                  { value: "rating", label: t("Top rated") },
                  { value: "price_low", label: t("Lowest price") },
                  { value: "experience", label: t("Most experienced") },
                ]}
              />
            </label>
            <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
              {t("Match with a Pro →")}
            </Link>
          </div>
        </div>

        {sortedWorkers.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            {t("No verified pros match your current search filter.")}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6 items-start">
            {sortedWorkers.map((worker) => {
              const rates: TradeRate[] =
                Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0
                  ? worker.trade_rates
                  : [{ trade: worker.trade, hourly_rate: worker.hourly_rate }];

              const reviewCount = Number(worker.review_count || 0);
              const avgRating = Number(worker.average_rating || 0);
              const isExpanded = expandedWorkerId === worker.id;

              return (
                <div
                  key={worker.id}
                  onClick={() => setExpandedWorkerId(isExpanded ? null : worker.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setExpandedWorkerId(isExpanded ? null : worker.id);
                    }
                  }}
                  className={`cursor-pointer bg-white border rounded-2xl p-6 shadow-sm transition space-y-4 ${
                    isExpanded
                      ? "border-blue-700 ring-1 ring-blue-700"
                      : "border-slate-300 hover:border-blue-400"
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    {worker.avatar_url ? (
                      <img
                        src={worker.avatar_url}
                        alt={worker.full_name}
                        className="w-14 h-14 rounded-2xl object-cover border border-slate-300 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#0B1F44] text-white flex items-center justify-center text-lg font-extrabold shrink-0">
                        {(worker.full_name || "P").charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <h3 className="text-base font-bold text-[#0B1F44] truncate">
                          {worker.full_name}
                        </h3>

                        {reviewCount > 0 ? (
                          <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 text-[#0B1F44] text-xs font-bold px-2 py-0.5 rounded-full shrink-0">
                            <span className="text-amber-500">★</span>
                            <span>{avgRating.toFixed(1)}</span>
                            <span className="text-slate-500 font-normal">({reviewCount})</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold bg-blue-50 border border-blue-200 text-blue-700 px-2 py-0.5 rounded-full shrink-0">
                            {t("Verified")}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {t("Location:")}{" "}<strong className="font-semibold">{worker.service_area}</strong>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {t("Languages:")}{" "}
                        <strong className="font-semibold text-slate-700">
                          {worker.languages || t("English, Hebrew")}
                        </strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {rates.map((r) => (
                      <span
                        key={r.trade}
                        className="text-xs font-semibold bg-slate-100 border border-slate-200 text-[#0B1F44] px-2.5 py-1 rounded-lg"
                      >
                        {t(r.trade)}
                      </span>
                    ))}
                  </div>

                  {isExpanded ? (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          {t("Trades & Hourly Wages")}
                        </p>
                        <div className="divide-y divide-slate-200">
                          {rates.map((r) => (
                            <div
                              key={r.trade}
                              className="py-1.5 flex items-center justify-between text-xs"
                            >
                              <span className="font-semibold text-[#0B1F44]">{t(r.trade)}</span>
                              <span className="font-extrabold text-blue-700">
                                ${r.hourly_rate}{t("/hr")}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-slate-500">
                        {t("Experience:")}{" "}<strong>{worker.years_experience}{" "}{t("years")}</strong>
                      </p>

                      {worker.bio && (
                        <p className="text-xs text-slate-600 leading-relaxed">{worker.bio}</p>
                      )}

                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                        <Link
                          href={`/workers/${worker.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs font-semibold text-blue-700 hover:underline"
                        >
                          {t("See Reviews (")}{reviewCount}{t(") →")}
                        </Link>
                        <Link
                          href="/jobs/new"
                          onClick={(e) => e.stopPropagation()}
                          className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 transition"
                        >
                          {t("Request Pro")}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <Link
                        href={`/workers/${worker.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold text-slate-600 hover:text-blue-700 hover:underline"
                      >
                        {t("See Reviews (")}{reviewCount})
                      </Link>
                      <span className="font-semibold text-blue-700">
                        {t("Trades & rates ↓")}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Popular Repair Examples (Visual Job Stickers) */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">{t("Popular Repair Projects")}</h2>
            <p className="text-sm text-slate-500">{t("Examples of how homeowners use TradeLink")}</p>
          </div>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            {t("+ Request a Repair")}
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {filteredExamples.map((job) => (
            <div
              key={job.id}
              className="bg-white border border-l-4 border-l-[#0B1F44] border-slate-300 hover:shadow-md rounded-2xl p-6 shadow-sm transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="bg-[#0B1F44] text-white font-bold px-3 py-1 rounded-lg">
                    {t(job.trade)}
                  </span>
                  <span className="bg-slate-100 border border-slate-200 text-slate-600 font-semibold px-2.5 py-0.5 rounded-full">
                    {t("Sample Project")}
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-[#0B1F44]">{t(job.title)}</h3>
                <p className="text-sm text-slate-600">{t(job.description)}</p>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500">{t("Match by experience, rate, or bids")}</span>
                <Link href="/jobs/new" className="font-semibold text-blue-700 hover:underline">
                  {t("Post Similar Job →")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
