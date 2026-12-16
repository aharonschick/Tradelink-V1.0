"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEMO_JOBS, DEMO_WORKERS } from "@/lib/demoData";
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
  languages?: string;
  avatar_url?: string;
  bio: string;
  is_verified?: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
};

function WalkingBob() {
  return (
    <div className="relative w-full h-28 overflow-hidden pointer-events-none select-none -mb-2">
      <style>{`
        @keyframes bobPatrol {
          0% {
            left: 1%;
            transform: scaleX(1);
          }
          47% {
            left: calc(100% - 96px);
            transform: scaleX(1);
          }
          50% {
            left: calc(100% - 96px);
            transform: scaleX(-1);
          }
          97% {
            left: 1%;
            transform: scaleX(-1);
          }
          100% {
            left: 1%;
            transform: scaleX(1);
          }
        }
        .bob-walker {
          position: absolute;
          bottom: 0;
          animation: bobPatrol 16s linear infinite;
        }
      `}</style>

      <div className="bob-walker">
        <video
          src="/bob.mp4"
          autoPlay
          loop
          muted
          playsInline
          aria-label="Bob the TradeLink assistant"
          className="h-28 w-auto object-contain mix-blend-multiply"
        />
      </div>
    </div>
  );
}

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrade, setSelectedTrade] = useState("All");
  const [workers, setWorkers] = useState<WorkerProfile[]>(DEMO_WORKERS);
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const client = supabase;
    let isMounted = true;

    async function loadVerifiedPros() {
      try {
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
        console.error("Error loading verified pros:", err);
      }
    }

    loadVerifiedPros();
    return () => {
      isMounted = false;
    };
  }, []);

  const trades = [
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

  const filteredExamples = DEMO_JOBS.filter((job) => {
    const matchesTrade =
      selectedTrade === "All" ||
      job.trade.toLowerCase().includes(selectedTrade.toLowerCase());
    const matchesQuery =
      !searchQuery.trim() ||
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.trade.toLowerCase().includes(searchQuery.toLowerCase());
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
      allWorkerTrades.some((t) => t.toLowerCase().includes(selectedTrade.toLowerCase()));

    const q = searchQuery.toLowerCase().trim();
    const matchesQuery =
      !q ||
      fullName.toLowerCase().includes(q) ||
      allWorkerTrades.some((t) => t.toLowerCase().includes(q)) ||
      serviceArea.toLowerCase().includes(q) ||
      langs.toLowerCase().includes(q) ||
      bio.toLowerCase().includes(q);

    return matchesTrade && matchesQuery;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-14">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-white to-slate-100 border border-slate-300 rounded-3xl px-6 py-12 sm:py-16 text-center shadow-sm space-y-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F44] max-w-3xl mx-auto">
          Hire local tradespeople the easy way.
        </h1>

        <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
          TradeLink helps you find the perfect person for any job, with the ability to message, track, and pay all on one platform.
        </p>

        {/* Search Bar with Looping Video Bob */}
        <div className="max-w-3xl mx-auto pt-1">
          <WalkingBob />

          <div className="relative z-10 max-w-2xl mx-auto flex flex-col sm:flex-row items-stretch sm:items-center bg-white border border-slate-300 rounded-2xl p-1.5 shadow-sm focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 transition">
            <div className="flex items-center flex-1 px-3 py-2">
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
                placeholder="Search by trade, area, or language..."
                className="w-full text-sm text-[#0B1F44] placeholder-slate-400 focus:outline-none bg-transparent"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="text-xs text-slate-400 hover:text-slate-600 px-2"
                >
                  Clear
                </button>
              )}
            </div>
            <Link
              href="/jobs/new"
              className="bg-[#0B1F44] text-white font-semibold text-sm px-6 py-3 rounded-xl hover:bg-blue-800 transition text-center shrink-0 shadow-sm"
            >
              Find Help
            </Link>
          </div>

          {/* Quick Trade Filter Bubbles */}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {trades.map((trade) => (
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
                {trade}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-1">
          <Link
            href="/workers"
            className="text-sm font-semibold text-blue-700 hover:text-[#0B1F44] transition"
          >
            Are you a skilled tradesperson? Open Pro Portal &rarr;
          </Link>
        </div>
      </section>

      {/* Featured Verified Workers */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">Featured Verified Pros</h2>
            <p className="text-sm text-slate-500">
              Click any pro&apos;s card to view all their trades &amp; hourly wages, or open their full profile &amp; reviews
            </p>
          </div>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            Match with a Pro &rarr;
          </Link>
        </div>

        {filteredWorkers.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            No verified pros match your current search filter.
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6 items-start">
            {filteredWorkers.map((worker) => {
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
                  {/* Top Row: Profile Picture + Name + 5-Star Rating Sticker */}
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
                            Verified
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        Location: <strong className="font-semibold">{worker.service_area}</strong>
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        Languages:{" "}
                        <strong className="font-semibold text-slate-700">
                          {worker.languages || "English, Hebrew"}
                        </strong>
                      </p>
                    </div>
                  </div>

                  {/* Trades List */}
                  <div className="flex flex-wrap gap-1.5">
                    {rates.map((r) => (
                      <span
                        key={r.trade}
                        className="text-xs font-semibold bg-slate-100 border border-slate-200 text-[#0B1F44] px-2.5 py-1 rounded-lg"
                      >
                        {r.trade}
                      </span>
                    ))}
                  </div>

                  {/* Expandable Trades & Hourly Wages Only */}
                  {isExpanded ? (
                    <div className="pt-3 border-t border-slate-200 space-y-3">
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          Trades &amp; Hourly Wages
                        </p>
                        <div className="divide-y divide-slate-200">
                          {rates.map((r) => (
                            <div
                              key={r.trade}
                              className="py-1.5 flex items-center justify-between text-xs"
                            >
                              <span className="font-semibold text-[#0B1F44]">{r.trade}</span>
                              <span className="font-extrabold text-blue-700">
                                ${r.hourly_rate}/hr
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <p className="text-xs text-slate-500">
                        Experience: <strong>{worker.years_experience} years</strong>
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
                          See Reviews ({reviewCount}) &rarr;
                        </Link>
                        <Link
                          href="/jobs/new"
                          onClick={(e) => e.stopPropagation()}
                          className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 transition"
                        >
                          Request Pro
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
                        See Reviews ({reviewCount})
                      </Link>
                      <span className="font-semibold text-blue-700">
                        Trades &amp; rates &darr;
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Popular Repair Examples */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">Popular Repair Projects</h2>
            <p className="text-sm text-slate-500">Examples of how homeowners use TradeLink</p>
          </div>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            + Request a Repair
          </Link>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {filteredExamples.map((job) => (
            <div
              key={job.id}
              className="bg-white border border-slate-300 hover:border-blue-400 rounded-2xl p-6 shadow-sm transition space-y-3"
            >
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="bg-slate-100 border border-slate-200 text-[#0B1F44] font-semibold px-2.5 py-1 rounded-md">
                  {job.trade}
                </span>
                <span className="text-slate-500">Sample Project</span>
              </div>
              <h3 className="text-lg font-bold text-[#0B1F44]">{job.title}</h3>
              <p className="text-sm text-slate-600">{job.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
