"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type AdminJob = {
  id: string;
  homeowner_id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  preferred_time?: string;
  property_type?: string;
  materials_provided?: string;
  status: string;
  created_at: string;
};

type AdminWorker = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  is_verified: boolean;
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [workers, setWorkers] = useState<AdminWorker[]>([]);

  useEffect(() => {
    let isMounted = true;

    async function loadAdminData() {
      if (!isSupabaseConfigured || !supabase) {
        router.push("/login");
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.push("/login");
        return;
      }

      const { data: adminRow } = await supabase
        .from("admin_users")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      if (!adminRow) {
        router.push("/dashboard");
        return;
      }

      if (isMounted) setAuthorized(true);

      const [jobsRes, workersRes] = await Promise.all([
        supabase
          .from("repair_jobs")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("worker_profiles")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (isMounted) {
        if (jobsRes.data) setJobs(jobsRes.data);
        if (workersRes.data) setWorkers(workersRes.data);
        setLoading(false);
      }
    }

    loadAdminData();
    return () => {
      isMounted = false;
    };
  }, [router]);

  async function toggleWorkerVerification(worker: AdminWorker) {
    if (!supabase) return;
    const nextStatus = !worker.is_verified;

    const { error } = await supabase
      .from("worker_profiles")
      .update({ is_verified: nextStatus })
      .eq("id", worker.id);

    if (!error) {
      setWorkers((prev) =>
        prev.map((w) => (w.id === worker.id ? { ...w, is_verified: nextStatus } : w))
      );
    }
  }

  async function updateJobStatus(jobId: string, status: string) {
    if (!supabase) return;
    const { error } = await supabase
      .from("repair_jobs")
      .update({ status })
      .eq("id", jobId);

    if (!error) {
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, status } : j)));
    }
  }

  async function deleteJob(jobId: string) {
    if (!supabase) return;
    if (!window.confirm("Delete this repair request permanently?")) return;

    const { error } = await supabase.from("repair_jobs").delete().eq("id", jobId);
    if (!error) {
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    }
  }

  if (loading || !authorized) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        Verifying admin access...
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <section className="bg-[#0B1F44] text-white rounded-3xl p-8 shadow-sm">
        <h1 className="text-3xl font-extrabold">TradeLink Admin Console</h1>
        <p className="text-blue-100 text-sm mt-1">
          Verify tradespeople, monitor all homeowner repair requests, and manage marketplace status.
        </p>
      </section>

      {/* Summary Stats */}
      <section className="grid sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Total Repair Requests</p>
          <p className="text-3xl font-extrabold text-[#0B1F44] mt-1">{jobs.length}</p>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Open Jobs</p>
          <p className="text-3xl font-extrabold text-blue-700 mt-1">
            {jobs.filter((j) => j.status === "open").length}
          </p>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">Registered Pros</p>
          <p className="text-3xl font-extrabold text-[#0B1F44] mt-1">{workers.length}</p>
        </div>
      </section>

      {/* Worker Verification Management */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-[#0B1F44]">Tradespeople Verification</h2>
        {workers.length === 0 ? (
          <p className="text-sm text-slate-500">No tradespeople registered yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {workers.map((worker) => (
              <div
                key={worker.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-[#0B1F44]">{worker.full_name}</p>
                  <p className="text-xs text-slate-500">
                    {worker.trade} &bull; {worker.service_area} &bull; ${worker.hourly_rate}/hr &bull;{" "}
                    {worker.years_experience} yrs exp
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleWorkerVerification(worker)}
                  className={`text-xs font-semibold px-4 py-2 rounded-xl border transition ${
                    worker.is_verified
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                      : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
                  }`}
                >
                  {worker.is_verified ? "Verified (Click to Revoke)" : "Approve & Verify Pro"}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Platform Jobs */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-[#0B1F44]">All Repair Requests</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">No repair requests found.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-bold text-[#0B1F44]">{job.title}</p>
                  <p className="text-xs text-slate-500">
                    {job.trade} &bull; {job.service_area}
                    {job.property_type ? ` • ${job.property_type}` : ""}
                    {job.materials_provided ? ` • ${job.materials_provided}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={job.status || "open"}
                    onChange={(e) => updateJobStatus(job.id, e.target.value)}
                    className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white text-[#0B1F44]"
                  >
                    <option value="open">open</option>
                    <option value="in_progress">in_progress</option>
                    <option value="completed">completed</option>
                    <option value="closed">closed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteJob(job.id)}
                    className="text-xs font-semibold text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
