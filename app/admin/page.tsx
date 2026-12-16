"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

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
  age?: number;
  phone?: string;
  languages?: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  trade_rates?: TradeRate[];
  id_document_url?: string;
  selfie_url?: string;
  is_verified: boolean;
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [workers, setWorkers] = useState<AdminWorker[]>([]);
  const [signedDocs, setSignedDocs] = useState<
    Record<string, { idUrl?: string; selfieUrl?: string }>
  >({});
  const [loadingDocsId, setLoadingDocsId] = useState<string | null>(null);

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

  async function inspectWorkerDocs(worker: AdminWorker) {
    if (!supabase) return;
    if (signedDocs[worker.id]) {
      setSignedDocs((prev) => {
        const copy = { ...prev };
        delete copy[worker.id];
        return copy;
      });
      return;
    }

    setLoadingDocsId(worker.id);
    let idUrl: string | undefined;
    let selfieUrl: string | undefined;

    if (worker.id_document_url) {
      const { data } = await supabase.storage
        .from("worker-verification")
        .createSignedUrl(worker.id_document_url, 300);
      idUrl = data?.signedUrl;
    }

    if (worker.selfie_url) {
      const { data } = await supabase.storage
        .from("worker-verification")
        .createSignedUrl(worker.selfie_url, 300);
      selfieUrl = data?.signedUrl;
    }

    setSignedDocs((prev) => ({
      ...prev,
      [worker.id]: { idUrl, selfieUrl },
    }));
    setLoadingDocsId(null);
  }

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
          Inspect worker ID photos &amp; selfies, approve verified pros, and monitor all repair requests.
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
        <h2 className="text-xl font-bold text-[#0B1F44]">Tradespeople Applications &amp; Verification</h2>
        {workers.length === 0 ? (
          <p className="text-sm text-slate-500">No tradespeople registered yet.</p>
        ) : (
          <div className="divide-y divide-slate-200">
            {workers.map((worker) => {
              const docs = signedDocs[worker.id];
              const rates =
                Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0
                  ? worker.trade_rates
                  : [{ trade: worker.trade, hourly_rate: worker.hourly_rate }];

              return (
                <div key={worker.id} className="py-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-[#0B1F44]">{worker.full_name}</p>
                        {worker.age && (
                          <span className="text-xs bg-slate-100 px-2 py-0.5 rounded-md text-slate-700">
                            Age {worker.age}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {worker.service_area} &bull; {worker.years_experience} yrs exp
                        {worker.phone ? ` • Phone: ${worker.phone}` : ""}
                        {worker.languages ? ` • Languages: ${worker.languages}` : ""}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rates.map((r) => (
                          <span
                            key={r.trade}
                            className="text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-md"
                          >
                            {r.trade}: ${r.hourly_rate}/hr
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(worker.id_document_url || worker.selfie_url) && (
                        <button
                          type="button"
                          onClick={() => inspectWorkerDocs(worker)}
                          className="text-xs font-semibold px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-[#0B1F44] hover:border-blue-500 transition"
                        >
                          {loadingDocsId === worker.id
                            ? "Loading Photos..."
                            : docs
                            ? "Hide Photos"
                            : "View ID & Selfie"}
                        </button>
                      )}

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
                  </div>

                  {/* Signed ID Document & Selfie Preview */}
                  {docs && (
                    <div className="grid sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-[#0B1F44]">Government ID / Driver&apos;s License</p>
                        {docs.idUrl ? (
                          <a href={docs.idUrl} target="_blank" rel="noreferrer">
                            <img
                              src={docs.idUrl}
                              alt={`${worker.full_name} ID`}
                              className="w-full h-48 object-contain bg-white border border-slate-300 rounded-xl"
                            />
                          </a>
                        ) : (
                          <p className="text-xs text-slate-500">No ID photo uploaded.</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-[#0B1F44]">Applicant Selfie Photo</p>
                        {docs.selfieUrl ? (
                          <a href={docs.selfieUrl} target="_blank" rel="noreferrer">
                            <img
                              src={docs.selfieUrl}
                              alt={`${worker.full_name} Selfie`}
                              className="w-full h-48 object-contain bg-white border border-slate-300 rounded-xl"
                            />
                          </a>
                        ) : (
                          <p className="text-xs text-slate-500">No selfie uploaded.</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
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
