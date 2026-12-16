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
  const [displayName, setDisplayName] = useState<string>("");
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobs, setJobs] = useState<JobItem[]>([]);

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      if (!isSupabaseConfigured || !supabase) {
        setDisplayName("Friend");
        setJobsLoading(false);
        return;
      }

      // Read local session instantly (0ms network wait)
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

      // Fetch from "repair_jobs" (not "jobs")
      const { data: jobData, error } = await supabase
        .from("repair_jobs")
        .select("id, title, trade, service_area, status, created_at")
        .eq("homeowner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (error) {
        console.error("Error fetching user repair_jobs:", error);
      }

      if (isMounted) {
        if (jobData) setJobs(jobData);
        setJobsLoading(false);
      }
    }

    loadDashboard();
    return () => {
      isMounted = false;
    };
  }, [router]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      {/* Instant Personal Greeting Banner */}
      <section className="bg-gradient-to-r from-[#0B1F44] to-blue-800 text-white rounded-3xl p-8 shadow-sm space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {displayName ? `Hi, ${displayName}, how can I help you?` : "Welcome back, how can I help you?"}
        </h1>
        <p className="text-blue-100 text-sm">
          Manage your repair requests, chat with pros, and track your active jobs all in one place.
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

      {/* Your Active Jobs with Non-Blocking Skeleton */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0B1F44]">Your Repair Requests</h2>
          <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
            + New Request
          </Link>
        </div>

        {jobsLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-14 bg-slate-100 rounded-xl" />
            <div className="h-14 bg-slate-100 rounded-xl" />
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
                  {job.status || "open"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
