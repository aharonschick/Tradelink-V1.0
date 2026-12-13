"use client";

import { useState } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function NewJobPage() {
  const [title, setTitle] = useState("");
  const [trade, setTrade] = useState("Plumbing");
  const [serviceArea, setServiceArea] = useState("");
  const [description, setDescription] = useState("");
  const [matchMode, setMatchMode] = useState("bidding");
  const [bobPrompt, setBobPrompt] = useState("");
  const [bobLoading, setBobLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  async function askBob() {
    if (!bobPrompt.trim()) return;
    setBobLoading(true);
    setStatusMessage("");
    try {
      const res = await fetch("/api/bob", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ issue: bobPrompt, trade }),
      });
      const data = await res.json();
      if (data.suggestion) {
        setDescription((prev) => (prev ? `${prev}\n\n${data.suggestion}` : data.suggestion));
      } else {
        setStatusMessage(data.error || "Bob is unavailable right now.");
      }
    } catch {
      setStatusMessage("Could not reach Bob assistant.");
    } finally {
      setBobLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isSupabaseConfigured || !supabase) {
      setStatusMessage("Preview mode: Configure Supabase keys to save live repair jobs.");
      return;
    }
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setStatusMessage("Please sign in first before posting a repair job.");
      return;
    }

    const { error } = await supabase.from("repair_jobs").insert({
      homeowner_id: user.id,
      title,
      trade,
      service_area: serviceArea,
      description,
      match_mode: matchMode,
    });

    if (error) {
      setStatusMessage(`Error: ${error.message}`);
    } else {
      setStatusMessage("Repair job posted successfully!");
      setTitle("");
      setDescription("");
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Post a Repair Job</h1>
        <p className="text-slate-600 mt-1">
          Enter a general service area only—never include your street address in public listings.
        </p>
      </div>

      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-amber-950">Bob — Repair-Scope Assistant</h2>
          <span className="text-xs text-amber-800">Planning guidance only</span>
        </div>
        <p className="text-sm text-amber-900">
          Describe what is broken in plain words. Bob will draft a work scope, follow-up questions, and a non-binding estimate range into your job description for you to edit.
        </p>
        <div className="flex gap-2">
          <input
            type="text"
            value={bobPrompt}
            onChange={(e) => setBobPrompt(e.target.value)}
            placeholder="e.g., Water heater pilot light won't stay lit and tank is 12 years old"
            className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={askBob}
            disabled={bobLoading}
            className="bg-amber-600 text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-amber-700 disabled:opacity-50"
          >
            {bobLoading ? "Drafting..." : "Ask Bob"}
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-sm">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Job Title</label>
          <input
            required
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Replace leaking bathroom faucet"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Trade Category</label>
            <select
              value={trade}
              onChange={(e) => setTrade(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option>Plumbing</option>
              <option>Electrical</option>
              <option>Carpentry</option>
              <option>HVAC</option>
              <option>General Repair</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              General Service Area (No street address)
            </label>
            <input
              required
              type="text"
              value={serviceArea}
              onChange={(e) => setServiceArea(e.target.value)}
              placeholder="e.g., Northside / Downtown"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Matching Preference</label>
          <select
            value={matchMode}
            onChange={(e) => setMatchMode(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="bidding">Invite verified workers to bid</option>
            <option value="auto_experience">Auto-match: prioritize most experience</option>
            <option value="auto_rate">Auto-match: prioritize lowest hourly rate</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Work Scope &amp; Details</label>
          <textarea
            required
            rows={6}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe the repair needed, access notes, and preferred timing..."
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-slate-100 text-slate-800 text-sm">{statusMessage}</div>
        )}

        <button
          type="submit"
          className="w-full bg-slate-900 text-white font-semibold py-3 rounded-xl hover:bg-slate-800 transition"
        >
          Publish Repair Request
        </button>
      </form>
    </div>
  );
}
