"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { TIME_WINDOWS, todayISO } from "@/lib/jobSchedule";
import AddressFields from "@/components/AddressFields";
import {
  EMPTY_ADDRESS,
  cleanAddress,
  formatAddress,
  readHomeAddress,
  type HomeAddress,
} from "@/lib/address";
import { useLanguage } from "@/lib/i18n";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

type WorkerOption = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  languages?: string;
  avatar_url?: string;
  bio: string;
  is_verified: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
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

function buildFallbackScope(issue: string, trade: string, t: (text: string) => string) {
  return [
    `${t("Summary")} (${t(trade)}): ${issue.trim()}`,
    "",
    t("Suggested Scope of Work:"),
    t("• Inspect the affected area and diagnose the root cause before starting repairs."),
    t("• Provide a clear breakdown of required replacement parts and labor."),
    t("• Complete the repair to code, test operation, and clean up the work area."),
    "",
    t("Helpful Details for Your Pro:"),
    t("• Approximate age of the fixture/system and when the issue started."),
    t("• Any shut-off valve, breaker panel, or parking/access instructions."),
  ].join("\n");
}

function getWorkerRateForTrade(worker: WorkerOption, targetTrade: string): number {
  if (Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0) {
    const match = worker.trade_rates.find(
      (tr) => tr.trade.toLowerCase() === targetTrade.toLowerCase()
    );
    if (match) return Number(match.hourly_rate) || worker.hourly_rate;
  }
  return worker.hourly_rate;
}

function workerOffersTrade(worker: WorkerOption, targetTrade: string): boolean {
  if (Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0) {
    return worker.trade_rates.some(
      (tr) => tr.trade.toLowerCase() === targetTrade.toLowerCase()
    );
  }
  return (worker.trade || "").toLowerCase() === targetTrade.toLowerCase();
}

export default function NewJobPage() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [trade, setTrade] = useState("Plumbing");
  const [serviceArea, setServiceArea] = useState("");
  const [urgency, setUrgency] = useState("standard");
  const [scheduledDate, setScheduledDate] = useState("");
  const [preferredTime, setPreferredTime] = useState("Flexible / Any time");
  const [propertyType, setPropertyType] = useState("Apartment / Condo");
  const [materialsProvided, setMaterialsProvided] = useState("Pro supplies parts");
  const [description, setDescription] = useState("");
  const [homeAddress, setHomeAddress] = useState<HomeAddress | null>(null);
  const [useHomeAddress, setUseHomeAddress] = useState(true);
  const [otherAddress, setOtherAddress] = useState<HomeAddress>(EMPTY_ADDRESS);
  const [saveAsHome, setSaveAsHome] = useState(true);

  // 3 clean modes: "auto_select" | "search_workers" | "bidding"
  const [matchMode, setMatchMode] = useState<"auto_select" | "search_workers" | "bidding">("bidding");
  const [savedPriority, setSavedPriority] = useState<string>("experience");

  // Worker search list for "search_workers" and "auto_select"
  const [availableWorkers, setAvailableWorkers] = useState<WorkerOption[]>([]);
  const [workerSearch, setWorkerSearch] = useState("");
  const [workerSort, setWorkerSort] = useState<"rating" | "price_low" | "experience">("rating");
  const [selectedWorkerId, setSelectedWorkerId] = useState<string>("");

  const [bobPrompt, setBobPrompt] = useState("");
  const [bobLoading, setBobLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    const date = new URLSearchParams(window.location.search).get("date");
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= todayISO()) {
      setScheduledDate(date);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    const client = supabase;

    async function loadInitialContext() {
      const {
        data: { session },
      } = await client.auth.getSession();

      if (session?.user?.user_metadata?.auto_select_priority) {
        setSavedPriority(session.user.user_metadata.auto_select_priority);
      }
      if (session?.user?.user_metadata?.service_area) {
        setServiceArea(session.user.user_metadata.service_area);
      }
      const savedAddress = readHomeAddress(session?.user?.user_metadata);
      setHomeAddress(savedAddress);
      if (savedAddress && !session?.user?.user_metadata?.service_area) {
        setServiceArea(savedAddress.city);
      }

      const { data: workers } = await client
        .from("worker_profiles")
        .select("*")
        .eq("is_verified", true);

      if (workers) {
        setAvailableWorkers(workers);
      }
    }

    loadInitialContext();
  }, []);

  async function askBob() {
    if (!bobPrompt.trim()) return;
    setBobLoading(true);
    setStatusMessage(null);
    try {
      const accessToken = supabase
        ? (await supabase.auth.getSession()).data.session?.access_token
        : undefined;
      const res = await fetch("/api/bob", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ issue: bobPrompt, trade, lang }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.suggestion) {
          setDescription((prev) => (prev ? `${prev}\n\n${data.suggestion}` : data.suggestion));
          if (!title.trim()) setTitle(bobPrompt.trim().slice(0, 60));
          setBobLoading(false);
          return;
        }
      }
      const draft = buildFallbackScope(bobPrompt, trade, t);
      setDescription((prev) => (prev ? `${prev}\n\n${draft}` : draft));
      if (!title.trim()) setTitle(bobPrompt.trim().slice(0, 60));
    } catch {
      const draft = buildFallbackScope(bobPrompt, trade, t);
      setDescription((prev) => (prev ? `${prev}\n\n${draft}` : draft));
      if (!title.trim()) setTitle(bobPrompt.trim().slice(0, 60));
    } finally {
      setBobLoading(false);
    }
  }

  function pickAutoSelectWorker(workers: WorkerOption[]): WorkerOption | null {
    const tradeMatches = workers.filter((w) => workerOffersTrade(w, trade));
    const pool = tradeMatches.length > 0 ? tradeMatches : workers;
    if (pool.length === 0) return null;

    const sorted = [...pool].sort((a, b) => {
      if (savedPriority === "lowest_rate") {
        return getWorkerRateForTrade(a, trade) - getWorkerRateForTrade(b, trade);
      }
      if (savedPriority === "verified_first") {
        if (a.is_verified !== b.is_verified) return a.is_verified ? -1 : 1;
        return (b.years_experience || 0) - (a.years_experience || 0);
      }
      return (b.years_experience || 0) - (a.years_experience || 0);
    });

    return sorted[0];
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setStatusMessage({
        type: "error",
        text: t("Preview mode: Configure Supabase keys in Vercel to save live repair jobs."),
      });
      return;
    }

    if (matchMode === "search_workers" && !selectedWorkerId) {
      setStatusMessage({
        type: "error",
        text: t("Please select a tradesperson from the search list below, or switch matching mode."),
      });
      return;
    }

    setSubmitting(true);

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      setSubmitting(false);
      setStatusMessage({
        type: "error",
        text: t("Please sign in or create an account first before posting a repair request."),
      });
      return;
    }

    const jobAddress = cleanAddress(useHomeAddress && homeAddress ? homeAddress : otherAddress);
    if (!jobAddress.street || !jobAddress.city) {
      setSubmitting(false);
      setStatusMessage({ type: "error", text: t("Please enter the job address.") });
      return;
    }

    let assignedWorkerId: string | null = null;
    let initialStatus = "open";

    if (matchMode === "auto_select") {
      const autoMatched = pickAutoSelectWorker(availableWorkers);
      if (autoMatched) {
        assignedWorkerId = autoMatched.id;
        initialStatus = "in_progress";
      }
    } else if (matchMode === "search_workers" && selectedWorkerId) {
      assignedWorkerId = selectedWorkerId;
      initialStatus = "in_progress";
    }

    const { data: createdJob, error } = await supabase
      .from("repair_jobs")
      .insert({
      homeowner_id: session.user.id,
      assigned_worker_id: assignedWorkerId,
      title: title.trim(),
      trade,
      service_area: serviceArea.trim(),
      urgency,
      scheduled_date: scheduledDate || null,
      preferred_time: preferredTime.trim() || "Flexible / Any time",
      property_type: propertyType,
      materials_provided: materialsProvided,
      description: description.trim(),
      match_mode: matchMode,
      status: initialStatus,
      })
      .select("id")
      .single();

    let addressError: string | null = null;
    if (!error && createdJob) {
      const { error: addrErr } = await supabase
        .from("job_addresses")
        .insert({ job_id: createdJob.id, ...jobAddress });
      addressError = addrErr?.message || null;
      if (!homeAddress && saveAsHome) {
        await supabase.auth.updateUser({ data: { home_address: jobAddress } });
      }
    }

    setSubmitting(false);

    if (error) {
      setStatusMessage({ type: "error", text: t("Could not publish job: {error}", { error: error.message }) });
    } else if (addressError) {
      setStatusMessage({
        type: "error",
        text: t("Job published, but the address could not be saved ({error}). You can add it by editing the job on your dashboard.", { error: addressError }),
      });
    } else {
      setStatusMessage({
        type: "success",
        text: assignedWorkerId
          ? t("Matched with a pro! Taking you to your dashboard to message them...")
          : t("Repair request published! Taking you to your dashboard..."),
      });
      router.push("/dashboard");
      router.refresh();
    }
  }

  // Keep the public service area in sync with the job address city unless the user typed their own.
  function syncServiceArea(fromCity: string, toCity: string) {
    const current = serviceArea.trim();
    if (!current || current === fromCity.trim() || current === homeAddress?.city.trim()) {
      setServiceArea(toCity);
    }
  }

  function selectAddressMode(useHome: boolean) {
    setUseHomeAddress(useHome);
    if (!homeAddress) return;
    if (useHome) syncServiceArea(otherAddress.city, homeAddress.city);
    else if (otherAddress.city.trim()) syncServiceArea(homeAddress.city, otherAddress.city);
  }

  function handleOtherAddressChange(next: HomeAddress) {
    if (next.city !== otherAddress.city) syncServiceArea(otherAddress.city, next.city);
    setOtherAddress(next);
  }

  const filteredWorkers = availableWorkers.filter((w) => {
    const matchesTrade = workerOffersTrade(w, trade);
    const q = workerSearch.toLowerCase().trim();
    const matchesQuery =
      !q ||
      w.full_name.toLowerCase().includes(q) ||
      w.service_area.toLowerCase().includes(q) ||
      (w.languages || "").toLowerCase().includes(q) ||
      w.bio.toLowerCase().includes(q);
    return matchesTrade && matchesQuery;
  });

  const sortedWorkers = [...filteredWorkers].sort((a, b) => {
    if (workerSort === "price_low") {
      return getWorkerRateForTrade(a, trade) - getWorkerRateForTrade(b, trade);
    }
    if (workerSort === "experience") {
      return (b.years_experience || 0) - (a.years_experience || 0);
    }
    return (
      Number(b.average_rating || 0) - Number(a.average_rating || 0) ||
      Number(b.review_count || 0) - Number(a.review_count || 0)
    );
  });

  const priorityLabels: Record<string, string> = {
    experience: "Most Experienced",
    lowest_rate: "Best Hourly Rate",
    verified_first: "Verified Specialist",
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#0B1F44]">{t("Find Help for a Repair")}</h1>
        <p className="text-slate-600 mt-1 text-sm">
          {t("Public listings only show the general area. Your exact address is shared only with the pro you hire.")}
        </p>
      </div>

      {/* Bob Repair-Scope Assistant Card */}
      <div className="bg-gradient-to-br from-blue-50 to-slate-100 border border-blue-200 rounded-3xl p-6 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-[#0B1F44] flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            {t("Bob — Repair-Scope Assistant")}
          </h2>
          <span className="text-xs font-medium text-blue-800 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full">
            {t("Planning guidance")}
          </span>
        </div>
        <p className="text-sm text-slate-700">
          {t("Describe what needs fixing in plain words. Bob will draft a clear work scope and checklist into your job description below.")}
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={bobPrompt}
            onChange={(e) => setBobPrompt(e.target.value)}
            maxLength={2000}
            placeholder={t("e.g., Kitchen sink pipe is dripping underneath the cabinet")}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={askBob}
            disabled={bobLoading}
            className="bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-800 transition disabled:opacity-50 shrink-0 shadow-sm"
          >
            {bobLoading ? t("Drafting...") : t("Ask Bob")}
          </button>
        </div>
      </div>

      {/* Repair Request Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 space-y-6 shadow-sm">
        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Job Title")}</label>
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("e.g., Replace leaking bathroom faucet")}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Trade Category")}</label>
            <select
              value={trade}
              onChange={(e) => {
                setTrade(e.target.value);
                setSelectedWorkerId("");
              }}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
            >
              {ALL_TRADES.map((tradeName) => (
                <option key={tradeName} value={tradeName}>
                  {t(tradeName)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">
              {t("General Service Area (No street address)")}
            </label>
            <input
              required
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder={t("e.g., Rehavia / City Center")}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Job Address")}</label>
          <p className="text-xs text-slate-500 mb-2">{t("Private. Only shared with the pro you hire.")}</p>
          {homeAddress && (
            <div className="space-y-2 mb-2">
              <label className="flex items-start gap-2 text-sm text-[#0B1F44] cursor-pointer">
                <input
                  type="radio"
                  name="job-address"
                  checked={useHomeAddress}
                  onChange={() => selectAddressMode(true)}
                  className="mt-1"
                />
                <span>
                  <span className="font-semibold">{t("My home address")}</span>
                  <span className="block text-xs text-slate-500">{formatAddress(homeAddress)}</span>
                </span>
              </label>
              <label className="flex items-center gap-2 text-sm text-[#0B1F44] cursor-pointer">
                <input
                  type="radio"
                  name="job-address"
                  checked={!useHomeAddress}
                  onChange={() => selectAddressMode(false)}
                />
                <span className="font-semibold">{t("A different address")}</span>
              </label>
            </div>
          )}
          {(!homeAddress || !useHomeAddress) && (
            <AddressFields
              value={otherAddress}
              onChange={handleOtherAddressChange}
              inputClassName="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          )}
          {!homeAddress && (
            <label className="flex items-center gap-2 text-xs text-slate-600 mt-2 cursor-pointer">
              <input type="checkbox" checked={saveAsHome} onChange={(e) => setSaveAsHome(e.target.checked)} />
              {t("Save as my home address for next time")}
            </label>
          )}
        </div>

        {/* Urgency & Preferred Timing */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Level of Urgency")}</label>
            <select
              value={urgency}
              onChange={(e) => setUrgency(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="standard">{t("Standard (Within a week)")}</option>
              <option value="urgent">{t("Urgent (Within 24–48 hours)")}</option>
              <option value="emergency">{t("Emergency (Same-day / Immediate)")}</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Preferred Date & Time")}</label>
            <div className="flex gap-2">
              <input
                required
                type="date"
                min={todayISO()}
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                aria-label={t("Preferred date")}
                className="flex-1 min-w-0 rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
              />
              <select
                value={preferredTime}
                onChange={(e) => setPreferredTime(e.target.value)}
                aria-label={t("Preferred time window")}
                className="flex-1 min-w-0 rounded-xl border border-slate-300 px-2 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
              >
                {TIME_WINDOWS.map((w) => (
                  <option key={w} value={w}>
                    {t(w)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Property Type & Materials */}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Property Type")}</label>
            <select
              value={propertyType}
              onChange={(e) => setPropertyType(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="Apartment / Condo">{t("Apartment / Condo")}</option>
              <option value="Private House">{t("Private House")}</option>
              <option value="Office / Commercial">{t("Office / Commercial")}</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Parts & Materials")}</label>
            <select
              value={materialsProvided}
              onChange={(e) => setMaterialsProvided(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
            >
              <option value="Pro supplies parts">{t("Pro supplies parts")}</option>
              <option value="I already have the parts">{t("I already have the parts")}</option>
              <option value="Need pro advice first">{t("Need pro advice first")}</option>
            </select>
          </div>
        </div>

        {/* 3 Matching Mode Options */}
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-[#0B1F44]">{t("How would you like to find a pro?")}</label>

          <div className="grid sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => setMatchMode("auto_select")}
              className={`text-left p-4 rounded-2xl border transition ${
                matchMode === "auto_select"
                  ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                  : "bg-white border-slate-300 hover:border-blue-400"
              }`}
            >
              <p className="text-sm font-bold text-[#0B1F44]">{t("Auto-Select a Pro")}</p>
              <p className="text-xs text-slate-600 mt-1">
                {t("Let TradeLink immediately match you using your saved priority")}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMatchMode("search_workers")}
              className={`text-left p-4 rounded-2xl border transition ${
                matchMode === "search_workers"
                  ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                  : "bg-white border-slate-300 hover:border-blue-400"
              }`}
            >
              <p className="text-sm font-bold text-[#0B1F44]">{t("Search Workers")}</p>
              <p className="text-xs text-slate-600 mt-1">
                {t("Browse verified {trade} pros and pick your favorite", { trade: t(trade).toLowerCase() })}
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMatchMode("bidding")}
              className={`text-left p-4 rounded-2xl border transition ${
                matchMode === "bidding"
                  ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700"
                  : "bg-white border-slate-300 hover:border-blue-400"
              }`}
            >
              <p className="text-sm font-bold text-[#0B1F44]">{t("Have Workers Bid")}</p>
              <p className="text-xs text-slate-600 mt-1">
                {t("Receive competitive quotes from local pros and choose one")}
              </p>
            </button>
          </div>

          {matchMode === "auto_select" && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <p className="text-slate-700">
                {t("Your current Auto-Select priority is set to")}{" "}
                <strong className="text-[#0B1F44]">{t(priorityLabels[savedPriority] || "Most Experienced")}</strong>.
              </p>
              <Link href="/settings" className="text-blue-700 font-semibold hover:underline shrink-0">
                {t("Customize in Settings →")}
              </Link>
            </div>
          )}

          {matchMode === "search_workers" && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={workerSearch}
                  onChange={(e) => setWorkerSearch(e.target.value)}
                  placeholder={t("Filter verified {trade} pros by name, area, or language...", { trade: t(trade) })}
                  className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#0B1F44]"
                />
                <select
                  value={workerSort}
                  onChange={(e) => setWorkerSort(e.target.value as typeof workerSort)}
                  aria-label={t("Sort pros")}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                >
                  <option value="rating">{t("Top rated")}</option>
                  <option value="price_low">{t("Lowest price")}</option>
                  <option value="experience">{t("Most experienced")}</option>
                </select>
              </div>

              {sortedWorkers.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  {t("No verified {trade} pros found matching your filter. Try “Have Workers Bid” to reach all local pros!", { trade: t(trade) })}
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {sortedWorkers.map((worker) => {
                    const isSelected = selectedWorkerId === worker.id;
                    const rateForTrade = getWorkerRateForTrade(worker, trade);
                    const reviewCount = Number(worker.review_count || 0);
                    const avgRating = Number(worker.average_rating || 0);

                    return (
                      <div
                        key={worker.id}
                        onClick={() => setSelectedWorkerId(worker.id)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition flex items-center justify-between gap-3 ${
                          isSelected
                            ? "bg-blue-50 border-blue-700"
                            : "bg-white border-slate-200 hover:border-blue-400"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {worker.avatar_url ? (
                            <img
                              src={worker.avatar_url}
                              alt={worker.full_name}
                              className="w-11 h-11 rounded-xl object-cover border border-slate-300 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-xl bg-[#0B1F44] text-white flex items-center justify-center text-sm font-extrabold shrink-0">
                              {(worker.full_name || "P").charAt(0).toUpperCase()}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-bold text-[#0B1F44] truncate">
                                {worker.full_name}
                              </p>
                              {reviewCount > 0 && (
                                <span className="text-[11px] font-bold text-[#0B1F44] bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full shrink-0">
                                  ★ {avgRating.toFixed(1)} ({reviewCount})
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500 truncate">
                              {worker.years_experience}{" "}{t("yrs exp •")}{" "}{worker.service_area}
                              {worker.languages ? ` • ${worker.languages}` : ""}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-sm font-extrabold text-[#0B1F44]">
                            ${rateForTrade}{t("/hr")}
                          </p>
                          <span
                            className={`inline-block mt-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                              isSelected
                                ? "bg-blue-700 text-white"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {isSelected ? t("Selected") : t("Select Pro")}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">{t("Work Scope & Details")}</label>
          <textarea
            required
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("Describe the repair needed, symptoms, and any helpful context...")}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
          />
        </div>

        {statusMessage && (
          <div
            className={`p-3.5 rounded-xl text-sm border ${
              statusMessage.type === "error"
                ? "bg-red-50 border-red-200 text-red-800"
                : "bg-blue-50 border-blue-200 text-[#0B1F44] font-medium"
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[#0B1F44] text-white font-semibold py-3.5 rounded-xl hover:bg-blue-800 transition shadow-sm disabled:opacity-60"
        >
          {submitting ? t("Publishing Repair Request...") : t("Publish Repair Request")}
        </button>
      </form>
    </div>
  );
}
