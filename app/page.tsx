"use client";

import { useState } from "react";
import Link from "next/link";
import { DEMO_JOBS, DEMO_WORKERS } from "@/lib/demoData";
import { isSupabaseConfigured } from "@/lib/supabase";

function WalkingBob() {
  return (
    <div className="relative w-full h-24 overflow-hidden pointer-events-none select-none -mb-1.5">
      <style>{`
        @keyframes bobPatrol {
          0% {
            left: 1.5%;
            transform: scaleX(1);
          }
          47% {
            left: calc(100% - 92px);
            transform: scaleX(1);
          }
          50% {
            left: calc(100% - 92px);
            transform: scaleX(-1);
          }
          97% {
            left: 1.5%;
            transform: scaleX(-1);
          }
          100% {
            left: 1.5%;
            transform: scaleX(1);
          }
        }
        @keyframes bobBounce {
          0%, 100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-3.5px);
          }
        }
        @keyframes legSwingLeft {
          0%, 100% {
            transform: rotate(-20deg);
          }
          50% {
            transform: rotate(22deg);
          }
        }
        @keyframes legSwingRight {
          0%, 100% {
            transform: rotate(22deg);
          }
          50% {
            transform: rotate(-20deg);
          }
        }
        @keyframes frontArmSwing {
          0%, 100% {
            transform: rotate(15deg);
          }
          50% {
            transform: rotate(-16deg);
          }
        }
        @keyframes backArmSwing {
          0%, 100% {
            transform: rotate(-18deg);
          }
          50% {
            transform: rotate(18deg);
          }
        }
        .bob-walker {
          position: absolute;
          bottom: 0;
          animation: bobPatrol 16s ease-in-out infinite;
        }
        .bob-body-bounce {
          animation: bobBounce 0.48s ease-in-out infinite;
        }
        .bob-leg-left {
          transform-origin: 44px 62px;
          animation: legSwingLeft 0.48s ease-in-out infinite;
        }
        .bob-leg-right {
          transform-origin: 44px 62px;
          animation: legSwingRight 0.48s ease-in-out infinite;
        }
        .bob-arm-front {
          transform-origin: 43px 39px;
          animation: frontArmSwing 0.48s ease-in-out infinite;
        }
        .bob-arm-back {
          transform-origin: 45px 39px;
          animation: backArmSwing 0.48s ease-in-out infinite;
        }
      `}</style>

      <div className="bob-walker">
        <svg
          width="88"
          height="96"
          viewBox="0 0 88 96"
          fill="none"
          xmlns="http://w3.org"
          className="bob-body-bounce"
          aria-label="Bob the tradesman walking across the search bar"
        >
          <defs>
            <linearGradient id="silverHat" x1="28" y1="6" x2="58" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F8FAFC" />
              <stop offset="50%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
            <linearGradient id="navyShirt" x1="32" y1="34" x2="54" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E3A8A" />
              <stop offset="100%" stopColor="#0B1F44" />
            </linearGradient>
            <linearGradient id="silverBox" x1="28" y1="60" x2="56" y2="76" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="55%" stopColor="#CBD5E1" />
              <stop offset="100%" stopColor="#94A3B8" />
            </linearGradient>
          </defs>

          {/* Back Arm */}
          <g className="bob-arm-back">
            <rect x="42" y="38" width="8" height="17" rx="4" fill="#1E3A8A" stroke="#0B1F44" strokeWidth="1.4" />
            <rect x="42.5" y="51" width="7" height="8" rx="3.5" fill="#FDBA74" stroke="#0B1F44" strokeWidth="1.2" />
          </g>

          {/* Back Leg (Work Pants + Boot) */}
          <g className="bob-leg-right">
            {/* Thigh & Shin */}
            <rect x="39" y="60" width="9.5" height="24" rx="4.5" fill="#1E293B" stroke="#0B1F44" strokeWidth="1.4" />
            {/* Knee Patch */}
            <rect x="40.5" y="70" width="6.5" height="6" rx="1.5" fill="#334155" />
            {/* Work Boot */}
            <path
              d="M38 82H50C53.5 82 55.5 84 55.5 87.5V91H37.5V83.5C37.5 82.6 38 82 38 82Z"
              fill="#0B1F44"
            />
            {/* Silver Steel-Toe Cap & Sole */}
            <path d="M49.5 84.5C52.5 84.5 54.8 86 55 88.5H49.5V84.5Z" fill="#94A3B8" />
            <rect x="37" y="90.5" width="19" height="2.8" rx="1" fill="#64748B" />
          </g>

          {/* Front Leg (Work Pants + Boot) */}
          <g className="bob-leg-left">
            <rect x="40" y="60" width="10" height="24" rx="4.5" fill="#334155" stroke="#0B1F44" strokeWidth="1.4" />
            {/* Reinforced Knee Pad */}
            <rect x="41.5" y="70" width="7" height="6.5" rx="1.5" fill="#475569" stroke="#0B1F44" strokeWidth="1" />
            {/* Work Boot */}
            <path
              d="M39 82H51C54.5 82 56.5 84 56.5 87.5V91H38.5V83.5C38.5 82.6 39 82 39 82Z"
              fill="#0B1F44"
            />
            {/* Boot Laces */}
            <line x1="46.5" y1="83.5" x2="49" y2="83.5" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="47.5" y1="85.5" x2="50" y2="85.5" stroke="#CBD5E1" strokeWidth="1.2" strokeLinecap="round" />
            {/* Silver Steel-Toe Cap & Sole */}
            <path d="M50.5 84.5C53.5 84.5 55.8 86 56 88.5H50.5V84.5Z" fill="#CBD5E1" />
            <rect x="38" y="90.5" width="19" height="2.8" rx="1" fill="#94A3B8" />
          </g>

          {/* Torso: Collared Work Shirt */}
          <rect x="32" y="34" width="24" height="28" rx="7" fill="url(#navyShirt)" stroke="#0B1F44" strokeWidth="1.6" />
          {/* Royal Blue Reflective Chest Stripe */}
          <rect x="32.5" y="43" width="23" height="4" fill="#2563EB" />
          {/* Shirt Collar & Neck */}
          <rect x="40.5" y="29" width="7" height="7" rx="2.5" fill="#FDBA74" />
          <path d="M38.5 34L44 39.5L49.5 34" fill="#CBD5E1" stroke="#0B1F44" strokeWidth="1.2" />
          {/* Chest Pocket + Pen */}
          <rect x="46.5" y="38.5" width="5.5" height="6" rx="1" fill="#1D4ED8" stroke="#0B1F44" strokeWidth="1" />
          <line x1="48.5" y1="36.5" x2="48.5" y2="39.5" stroke="#E2E8F0" strokeWidth="1.4" strokeLinecap="round" />

          {/* Utility Tool Belt */}
          <rect x="31" y="57.5" width="26" height="5" rx="2" fill="#0F172A" stroke="#0B1F44" strokeWidth="1.2" />
          {/* Silver Belt Buckle */}
          <rect x="46.5" y="57" width="5.5" height="6" rx="1.2" fill="#E2E8F0" stroke="#0B1F44" strokeWidth="1.2" />
          {/* Silver Wrench Tucked into Belt */}
          <g transform="translate(33, 52) rotate(-18)">
            <rect x="2" y="4" width="3" height="12" rx="1" fill="#CBD5E1" stroke="#0B1F44" strokeWidth="1" />
            <circle cx="3.5" cy="3.5" r="3" fill="#CBD5E1" stroke="#0B1F44" strokeWidth="1" />
            <rect x="2.3" y="0.5" width="2.4" height="3" fill="#F1F5F9" />
          </g>

          {/* Head & Facial Details */}
          {/* Ear */}
          <circle cx="35.5" cy="22.5" r="2.6" fill="#FDBA74" stroke="#0B1F44" strokeWidth="1.2" />
          {/* Face */}
          <rect x="35.5" y="13" width="17" height="18" rx="8" fill="#FDBA74" stroke="#0B1F44" strokeWidth="1.5" />
          {/* Subtle Jawline Stubble */}
          <path
            d="M36.5 24C37.5 29 41.5 30.8 46.5 30.5C50 30.2 51.8 27.8 52 24.5"
            stroke="#9A3412"
            strokeOpacity="0.35"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          {/* Eyebrow, Eye & Pupil */}
          <path d="M45.5 18.2C47 17.4 49 17.5 50.2 18.3" stroke="#0B1F44" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="48" cy="20.8" r="1.6" fill="#0B1F44" />
          <circle cx="48.5" cy="20.3" r="0.5" fill="#FFFFFF" />
          {/* Safety Glasses */}
          <rect
            x="44.5"
            y="18.8"
            width="8.5"
            height="4.6"
            rx="1.5"
            fill="#DBEAFE"
            fillOpacity="0.45"
            stroke="#1D4ED8"
            strokeWidth="1.1"
          />
          <line x1="36" y1="20.5" x2="44.5" y2="20.5" stroke="#1D4ED8" strokeWidth="1.1" />
          {/* Nose & Friendly Smile */}
          <path d="M52 21.5L54 23.8L51.8 24.6" stroke="#0B1F44" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M45.5 26.8C47.2 28.4 49.6 28.3 51 26.6"
            stroke="#0B1F44"
            strokeWidth="1.4"
            strokeLinecap="round"
          />

          {/* Detailed Ribbed Silver & Blue Hard Hat */}
          <path
            d="M33 15.5C33 8.8 37.8 5 44 5C50.2 5 55 8.8 55 15.5H33Z"
            fill="url(#silverHat)"
            stroke="#0B1F44"
            strokeWidth="1.6"
          />
          {/* Center Top Ridge */}
          <path d="M41.5 5.2C42.5 4.2 45.5 4.2 46.5 5.2L46 14.5H42L41.5 5.2Z" fill="#2563EB" stroke="#0B1F44" strokeWidth="1.1" />
          {/* Hard Hat Brim */}
          <path
            d="M30.5 15.2H58.5C59.5 15.2 60 16 60 16.8C60 17.6 59.2 18.2 58 18.2H31C29.8 18.2 29 17.6 29 16.8C29 16 29.6 15.2 30.5 15.2Z"
            fill="#E2E8F0"
            stroke="#0B1F44"
            strokeWidth="1.4"
          />

          {/* Front Swinging Arm + Detailed Toolbox */}
          <g className="bob-arm-front">
            {/* Rolled-Up Sleeve */}
            <rect x="39" y="37" width="9" height="10" rx="4" fill="#1D4ED8" stroke="#0B1F44" strokeWidth="1.4" />
            <rect x="38.5" y="45" width="10" height="3" rx="1.2" fill="#CBD5E1" stroke="#0B1F44" strokeWidth="1" />
            {/* Forearm & Hand */}
            <rect x="40" y="47.5" width="7" height="11" rx="3.5" fill="#FDBA74" stroke="#0B1F44" strokeWidth="1.3" />

            {/* Heavy-Duty Silver & Navy Toolbox */}
            <g transform="translate(31, 57)">
              {/* Handle */}
              <path d="M8 4V1.5C8 0.7 8.7 0 9.5 0H16.5C17.3 0 18 0.7 18 1.5V4" stroke="#0B1F44" strokeWidth="2" />
              {/* Box Body */}
              <rect
                x="1"
                y="4"
                width="24"
                height="14"
                rx="2.5"
                fill="url(#silverBox)"
                stroke="#0B1F44"
                strokeWidth="1.5"
              />
              {/* Navy Lid & Royal Blue Stripe */}
              <path d="M1.5 6.5C1.5 5 2.5 4 4 4H22C23.5 4 24.5 5 24.5 6.5V9.5H1.5V6.5Z" fill="#0B1F44" />
              <rect x="1.5" y="9.5" width="23" height="2.4" fill="#2563EB" />
              {/* Dual Silver Latches */}
              <rect x="6" y="8" width="3" height="4.5" rx="0.8" fill="#F8FAFC" stroke="#0B1F44" strokeWidth="1" />
              <rect x="17" y="8" width="3" height="4.5" rx="0.8" fill="#F8FAFC" stroke="#0B1F44" strokeWidth="1" />
            </g>
          </g>
        </svg>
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

      {/* Hero Section with Larger Detailed Walking Bob + Search Bar */}
      <section className="bg-gradient-to-b from-white to-slate-100 border border-slate-300 rounded-3xl px-6 py-12 sm:py-16 text-center shadow-sm space-y-6">
        <span className="inline-block bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold uppercase tracking-wider px-3.5 py-1.5 rounded-full">
          Verified Local Trade Marketplace
        </span>

        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F44] max-w-3xl mx-auto">
          Hire verified local tradespeople on your terms.
        </h1>

        <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
          Describe your repair with help from Bob (our repair-scope assistant), auto-match by experience or hourly rate, or invite competitive bids.
        </p>

        {/* Search Bar with Larger Bob Walking on Top */}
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
