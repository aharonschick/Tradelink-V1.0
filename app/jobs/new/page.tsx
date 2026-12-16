"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

function buildFallbackScope(issue: string, trade: string) {
  return [
    `Summary (${trade}): ${issue.trim()}`,
    "",
    "Suggested Scope of Work:",
    "• Inspect the affected area and diagnose the root cause before starting repairs.",
    "• Provide a clear breakdown of required replacement parts and labor.",
    "• Complete the repair to code, test operation, and clean up the work area.",
    "",
    "Helpful Details for Your Pro:",
    "• Approximate age of the fixture/system and when the issue started.",
    "• Any shut-off valve, breaker panel, or parking/access instructions.",
    "• Preferred days and time windows for the visit.",
  ].join("\n");
}

export default function NewJobPage() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [trade, setTrade] = useState("Plumbing");
  const [serviceArea, setServiceArea] = useState("");
  const [description, setDescription] = useState("");
  const [matchMode, setMatchMode] = useState("bidding");
  const [bobPrompt, setBobPrompt] = useState("");
  const [bobLoading, setBobLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  async function askBob() {
    if (!bobPrompt.trim()) return;
    setBobLoading(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/bob", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issue: bobPrompt, trade }),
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
      // Smart fallback if /api/bob is not connected to an AI key yet
      const draft = buildFallbackScope(bobPrompt, trade);
      setDescription((prev) => (prev ? `${prev}\n\n${draft}` : draft));
      if (!title.trim()) setTitle(bobPrompt.trim().slice(0, 60));
    } catch {
      const draft = buildFallbackScope(bobPrompt, trade);
      setDescription((prev) => (prev ? `${prev}\n\n${draft}` : draft));
      if (!title.trim()) setTitle(bobPrompt.trim().slice(0, 60));
    } finally {
      setBobLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    if (!isSupabaseConfigured || !supabase) {
      setStatusMessage({
        type: "error",
        text: "Preview mode: Configure Supabase keys in Vercel to save live repair jobs.",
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
        text: "Please sign in or create an account first before posting a repair request.",
      });
      return;
    }

    const { error } = await supabase.from("repair_jobs").insert({
      homeowner_id: session.user.id,
      title: title.trim(),
      trade,
      service_area: serviceArea.trim(),
      description: description.trim(),
      match_mode: matchMode,
      status: "open",
    });

    setSubmitting(false);

    if (error) {
      setStatusMessage({ type: "error", text: `Could not publish job: ${error.message}` });
    } else {
      setStatusMessage({ type: "success", text: "Repair request published! Taking you to your dashboard..." });
      router.push("/dashboard");
      router.refresh();
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-[#0B1F44]">Find Help for a Repair</h1>
        <p className="text-slate-600 mt-1 text-sm">
          Enter a general service area only—never include your street address in public listings.
        </p>
      </div>

      {/* Bob Repair-Scope Assistant Card */}
      <div className="bg-gradient-to-br from-blue-50 to-slate-100 border border-blue-200 rounded-3xl p-6 space-y-3 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-[#0B1F44] flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
            Bob — Repair-Scope Assistant
          </h2>
          <span className="text-xs font-medium text-blue-800 bg-white border border-blue-200 px-2.5 py-0.5 rounded-full">
            Planning guidance
          </span>
        </div>
        <p className="text-sm text-slate-700">
          Describe what needs fixing in plain words. Bob will draft a clear work scope and checklist into your job description below.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <input
            type="text"
            value={bobPrompt}
            onChange={(e) => setBobPrompt(e.target.value)}
            placeholder="e.g., Kitchen sink pipe is dripping underneath the cabinet"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
          />
          <button
            type="button"
            onClick={askBob}
            disabled={bobLoading}
            className="bg-blue-700 text-white px-5 py-2.5 rounded-xl text-sm font-semibold hover:bg-blue-800 transition disabled:opacity-50 shrink-0 shadow-sm"
          >
            {bobLoading ? "Drafting..." : "Ask Bob"}
          </button>
        </div>
      </div>

      {/* Repair Request Form */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 space-y-5 shadow-sm">
        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Job Title</label>
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Replace leaking bathroom faucet"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Trade Category</label>
            <select
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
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
              General Service Area (No street address)
            </label>
            <input
              required
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder="e.g., Northside / Downtown"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Matching Preference</label>
          <select
            value={matchMode}
            onChange={(e) => setMatchMode(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#0B1F44] bg-white focus:outline-none focus:border-blue-600"
          >
            <option value="bidding">Invite verified workers to bid</option>
            <option value="auto_experience">Auto-match: prioritize most experience</option>
            <option value="auto_rate">Auto-match: prioritize lowest hourly rate</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#0B1F44] mb-1">Work Scope &amp; Details</label>
          <textarea
            required
            rows={6}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the repair needed, access notes, and preferred timing..."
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
          {submitting ? "Publishing Repair Request..." : "Publish Repair Request"}
        </button>
      </form>
    </div>
  );
}
