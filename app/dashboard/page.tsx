"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

interface JobItem {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  status: string;
  created_at: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>("");
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [jobs, setJobs] = useState<JobItem[]>([]);

  useEffect(() => {
    async function loadDashboard() {
      if (!isSupabaseConfigured || !supabase) {
        setDisplayName("Friend");
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUserId(user.id);
      const savedName = user.user_metadata?.full_name?.trim();
      const fallbackName = savedName || (user.email ? user.email.split("@")[0] : "there");
      setDisplayName(fallbackName);
      setNameInput(savedName || "");

      const { data: jobData } = await supabase
        .from("jobs")
        .select("id, title, trade, service_area, status, created_at")
        .eq("homeowner_id", user.id)
        .order("created_at", { ascending: false });

      if (jobData) {
        setJobs(jobData);
      }

      setLoading(false);
    }

    loadDashboard();
  }, [router]);

  async function handleSaveName(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !nameInput.trim()) return;
    setSavingName(true);

    const { error } = await supabase.auth.updateUser({
      data: { full_name: nameInput.trim() },
    });

    setSavingName(false);
    if (!error) {
      setDisplayName(nameInput.trim());
      setEditingName(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-slate-600 text-sm">
        Loading your dashboard...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Personal Greeting Banner */}
      <section className="bg-gradient-to-r from-[#0B1F44] to-blue-800 text-white rounded-3xl p-8 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Hi, {displayName}, how can I help you?
            </h1>
            <p className="text-blue-100 text-sm">
              Manage your repair requests, chat with pros, and track your active jobs all in one place.
            </p>
          </div>

          {userId && (
            <button
              type="button"
              onClick={() => setEditingName(!editingName)}
              className="self-start sm:self-center text-xs bg-white/15 hover:bg-white/25 border border-white/25 text-white px-3.5 py-2 rounded-xl font-medium transition"
            >
              {editingName ? "Cancel" : "Edit Name"}
            </button>
          )}
        </div>

        {editingName && (
          <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row gap-2 pt-2 max-w-md">
            <input
              type="text"
              required
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Enter your name"
              className="flex-1 px-3.5 py-2 rounded-xl text-sm text-[#0B1F44] bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingName}
              className="bg-blue-500 hover:bg-blue-400 text-white font-semibold text-sm px-4 py-2 rounded-xl transition"
            >
              {savingName ? "Saving..." : "Save Name"}
            </button>
          </form>
        )}
      </section>

      {/* Quick Action Cards */}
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
              Browse Open Jobs &amp; Pros
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Search local tradespeople by specialty, rate, or service area.
            </p>
          </div>
          <span className="bg-slate-100 border border-slate-300 text-[#0B1F44] w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0">
            &rarr;
          </span>
        </Link>
      </section>

      {/* Your Active Jobs */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0B1F44]">Your Repair Requests</h2>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            + New Request
          </Link>
        </div>

        {jobs.length === 0 ? (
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
          <div className="divide-y divide-slate-200">
            {jobs.map((job) => (
              <div key={job.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-bold text-[#0B1F44]">{job.title}</h3>
                  <p className="text-xs text-slate-500">
                    {job.trade} &bull; {job.service_area}
                  </p>
                </div>
                <span className="self-start sm:self-center bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold uppercase px-3 py-1 rounded-full">
                  {job.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
