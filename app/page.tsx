"use client";

import { useState } from "react";
import Link from "next/link";
import { DEMO_JOBS, DEMO_WORKERS } from "@/lib/demoData";
import { isSupabaseConfigured } from "@/lib/supabase";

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
        @keyframes bobStep {
          0%, 100% {
            transform: translateY(0px) rotate(-1.5deg);
          }
          50% {
            transform: translateY(-5px) rotate(1.5deg);
          }
        }
        .bob-walker {
          position: absolute;
          bottom: 0;
          animation: bobPatrol 16s ease-in-out infinite;
        }
        .bob-stride {
          animation: bobStep 0.55s ease-in-out infinite;
          transform-origin: bottom center;
        }
      `}</style>

      <div className="bob-walker">
        <img
          src="/bob.png"
          alt="Bob the TradeLink assistant"
          className="h-28 w-auto object-contain mix-blend-multiply bob-stride"
        />
      </div>
    </div>
  );
}

export default function HomePage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTrade, setSelectedTrade] = useState("All");

  const trades = ["All", "Plumbing", "Electrical", "Carpentry", "HVAC", "General Repair"];

  const filteredJobs = DEMO_JOBS.filter((job) => {
    const matchesTrade =
      selectedTrade === "All" ||
      job.trade.toLowerCase().includes(selectedTrade.toLowerCase());
    const matchesQuery =
      !searchQuery.trim() ||
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.trade.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.service_area.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTrade && matchesQuery;
  });

  const filteredWorkers = DEMO_WORKERS.filter((worker) => {
    const matchesTrade =
      selectedTrade === "All" ||
      worker.trade.toLowerCase().includes(selectedTrade.toLowerCase());
    const matchesQuery =
      !searchQuery.trim() ||
      worker.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      worker.trade.toLowerCase().includes(searchQuery.toLowerCase()) ||
      worker.service_area.toLowerCase().includes(searchQuery.toLowerCase()) ||
      worker.bio.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTrade && matchesQuery;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-14">
      {!isSupabaseConfigured && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] px-4 py-3 rounded-xl text-sm">
          <strong>Preview Mode:</strong> Showing sample listings and verified workers. Connect{" "}
          <code className="bg-blue-100 px-1.5 py-0.5 rounded text-blue-900">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="bg-blue-100 px-1.5 py-0.5 rounded text-blue-900">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel to enable live accounts, jobs, and messaging.
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-gradient-to-b from-white to-slate-100 border border-slate-300 rounded-3xl px-6 py-12 sm:py-16 text-center shadow-sm space-y-6">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F44] max-w-3xl mx-auto">
          Hire local tradespeople the easy way.
        </h1>

        <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
          TradeLink helps you find the perfect person for any job, with the ability to message, track, and pay all on one platform.
        </p>

        {/* Search Bar with 3D Walking Bob */}
        <div className="max-w-2xl mx-auto pt-1">
          <WalkingBob />

          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center bg-white border border-slate-300 rounded-2xl p-1.5 shadow-sm focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-100 transition">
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
                placeholder="Search plumbing, electrical, leaky faucet, or area..."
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

          {/* Quick Trade Filter Pills */}
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {trades.map((trade) => (
              <button
                key={trade}
                type="button"
                onClick={() => setSelectedTrade(trade)}
                className={`text-xs font-medium px-3 py-1.5 rounded-full border transition ${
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

        {/* Secondary Action Link */}
        <div className="pt-1">
          <Link
            href="/login"
            className="text-sm font-semibold text-blue-700 hover:text-[#0B1F44] transition"
          >
            Are you a skilled tradesperson? Create an Account &rarr;
          </Link>
        </div>
      </section>

      {/* Open Repair Requests */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">Open Repair Requests</h2>
            <p className="text-sm text-slate-500">Recent homeowner jobs looking for local pros</p>
          </div>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            + Find Help
          </Link>
        </div>

        {filteredJobs.length === 0 ? (
          <div className="bg-white border border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
            No open repair requests match &ldquo;{searchQuery}&rdquo;. Try clearing your filter or{" "}
            <Link href="/jobs/new" className="text-blue-700 font-semibold hover:underline">
              post a new request
            </Link>
            .
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {filteredJobs.map((job) => (
              <div
                key={job.id}
                className="bg-white border border-slate-300 hover:border-blue-400 rounded-2xl p-6 shadow-sm transition space-y-3"
              >
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="bg-slate-100 border border-slate-200 text-[#0B1F44] font-semibold px-2.5 py-1 rounded-md">
                    {job.trade}
                  </span>
                  <span className="text-slate-500">Area: {job.service_area}</span>
                </div>
                <h3 className="text-lg font-bold text-[#0B1F44]">{job.title}</h3>
                <p className="text-sm text-slate-600">{job.description}</p>
                <div className="pt-3 flex items-center justify-between text-xs text-slate-500 border-t border-slate-200">
                  <span className="capitalize">Mode: {job.match_mode.replace("_", " ")}</span>
                  <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-semibold uppercase">
                    {job.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Featured Verified Workers */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-[#0B1F44]">Featured Verified Pros</h2>
            <p className="text-sm text-slate-500">Background-reviewed local specialists ready to help</p>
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
          <div className="grid md:grid-cols-3 gap-6">
            {filteredWorkers.map((worker) => (
              <div
                key={worker.id}
                className="bg-white border border-slate-300 hover:border-blue-400 rounded-2xl p-6 shadow-sm transition space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold bg-blue-50 border border-blue-200 text-blue-800 px-2.5 py-1 rounded-full">
                    Verified {worker.trade}
                  </span>
                  <span className="text-sm font-bold text-[#0B1F44]">${worker.hourly_rate}/hr</span>
                </div>
                <h3 className="text-lg font-bold text-[#0B1F44]">{worker.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {worker.years_experience} yrs exp &bull; {worker.service_area}
                </p>
                <p className="text-sm text-slate-600">{worker.bio}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
