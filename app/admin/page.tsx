"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { formatScheduledDate } from "@/lib/jobSchedule";
import { dateLocale, useLanguage } from "@/lib/i18n";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

type AdminUserAccount = {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "pro" | "homeowner" | string;
  phone: string;
  service_area: string;
  is_verified: boolean;
  created_at: string;
};

type AdminJob = {
  id: string;
  homeowner_id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  scheduled_date?: string | null;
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
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<AdminUserAccount[]>([]);
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [workers, setWorkers] = useState<AdminWorker[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // User search & role filter state
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<"all" | "pro" | "homeowner">("all");
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null);

  // Worker ID / Selfie inspection state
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

      const [accountsRes, jobsRes, workersRes] = await Promise.all([
        supabase.rpc("admin_list_users"),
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
        if (accountsRes.data) setAccounts(accountsRes.data);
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

  async function handleDeleteUserAccount(account: AdminUserAccount) {
    if (!supabase) return;
    const confirmed = window.confirm(
      t("Permanently delete {name} ({email}) and all of their jobs, bids, and messages?", { name: account.full_name ?? "", email: account.email ?? "" })
    );
    if (!confirmed) return;

    setDeletingUserId(account.id);
    setBanner(null);

    const { error } = await supabase.rpc("admin_delete_user", {
      target_user_id: account.id,
    });

    setDeletingUserId(null);

    if (error) {
      setBanner(t("Could not delete account: {error}", { error: error.message }));
    } else {
      setAccounts((prev) => prev.filter((a) => a.id !== account.id));
      setWorkers((prev) => prev.filter((w) => w.id !== account.id));
      setJobs((prev) => prev.filter((j) => j.homeowner_id !== account.id));
      setBanner(t("Deleted account for {name} ({email}).", { name: account.full_name ?? "", email: account.email ?? "" }));
    }
  }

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
      setAccounts((prev) =>
        prev.map((a) => (a.id === worker.id ? { ...a, is_verified: nextStatus } : a))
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
    if (!window.confirm(t("Delete this repair request permanently?"))) return;

    const { error } = await supabase.from("repair_jobs").delete().eq("id", jobId);
    if (!error) {
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    }
  }

  if (loading || !authorized) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Verifying admin access...")}
      </div>
    );
  }

  const filteredAccounts = accounts.filter((acc) => {
    const matchesRole =
      userRoleFilter === "all" || acc.role === userRoleFilter;

    const q = userSearch.toLowerCase().trim();
    const matchesQuery =
      !q ||
      (acc.full_name || "").toLowerCase().includes(q) ||
      (acc.email || "").toLowerCase().includes(q) ||
      (acc.phone || "").toLowerCase().includes(q) ||
      (acc.service_area || "").toLowerCase().includes(q);

    return matchesRole && matchesQuery;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <section className="bg-[#0B1F44] text-white rounded-3xl p-8 shadow-sm">
        <h1 className="text-3xl font-extrabold">{t("TradeLink Admin Console")}</h1>
        <p className="text-blue-100 text-sm mt-1">
          {t("Search & manage all homeowner and pro accounts, inspect worker ID photos, and monitor repair requests.")}
        </p>
      </section>

      {banner && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
          {banner}
        </div>
      )}

      {/* Summary Stats */}
      <section className="grid sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">{t("Total Accounts")}</p>
          <p className="text-3xl font-extrabold text-[#0B1F44] mt-1">{accounts.length}</p>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">{t("Registered Pros")}</p>
          <p className="text-3xl font-extrabold text-blue-700 mt-1">{workers.length}</p>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">{t("Total Jobs")}</p>
          <p className="text-3xl font-extrabold text-[#0B1F44] mt-1">{jobs.length}</p>
        </div>
        <div className="bg-white border border-slate-300 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold text-slate-500 uppercase">{t("Pending Jobs")}</p>
          <p className="text-3xl font-extrabold text-emerald-700 mt-1">
            {jobs.filter((j) => j.status === "open").length}
          </p>
        </div>
      </section>

      {/* Searchable All Pro & Homeowner Accounts Directory */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#0B1F44]">
              {t("All Pro & Homeowner Accounts ({count})", { count: filteredAccounts.length })}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t("Search by name, email, phone, or neighborhood and remove accounts if needed.")}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-semibold self-start">
            {(["all", "pro", "homeowner"] as const).map((roleTab) => (
              <button
                key={roleTab}
                type="button"
                onClick={() => setUserRoleFilter(roleTab)}
                className={`px-3 py-1.5 rounded-lg capitalize transition ${
                  userRoleFilter === roleTab
                    ? "bg-white text-[#0B1F44] shadow-sm"
                    : "text-slate-600 hover:text-[#0B1F44]"
                }`}
              >
                {roleTab === "all" ? t("All") : roleTab === "pro" ? t("Pros") : t("Homeowners")}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          value={userSearch}
          onChange={(e) => setUserSearch(e.target.value)}
          placeholder={t("Search accounts by name, email, phone number, or service area...")}
          className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-[#0B1F44]"
        />

        {filteredAccounts.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            {t("No user accounts match your current search filter.")}
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredAccounts.map((acc) => (
              <div
                key={acc.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-sm text-[#0B1F44]">{acc.full_name}</p>
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                        acc.role === "admin"
                          ? "bg-purple-50 text-purple-700 border-purple-200"
                          : acc.role === "pro"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {acc.role}
                    </span>
                    {acc.role === "pro" && acc.is_verified && (
                      <span className="text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full">
                        {t("ID Verified")}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    {acc.email}
                    {acc.phone ? ` • Phone: ${acc.phone}` : ""}
                    {acc.service_area ? ` • Area: ${acc.service_area}` : ""}
                    {acc.created_at
                      ? ` • ${t("Joined {date}", { date: new Date(acc.created_at).toLocaleDateString(dateLocale(lang)) })}`
                      : ""}
                  </p>
                </div>

                {acc.role !== "admin" && (
                  <button
                    type="button"
                    disabled={deletingUserId === acc.id}
                    onClick={() => handleDeleteUserAccount(acc)}
                    className="self-start sm:self-center text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3.5 py-2 rounded-xl transition disabled:opacity-50"
                  >
                    {deletingUserId === acc.id ? t("Deleting...") : t("Delete Account")}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Worker Verification Management */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
        <h2 className="text-xl font-bold text-[#0B1F44]">{t("Tradespeople Applications & ID Verification")}</h2>
        {workers.length === 0 ? (
          <p className="text-sm text-slate-500">{t("No tradespeople registered yet.")}</p>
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
                            {t("Age")}{" "}{worker.age}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {worker.service_area}{" "}{t("•")}{" "}{worker.years_experience}{" "}{t("yrs exp")}
                        {worker.phone ? ` • Phone: ${worker.phone}` : ""}
                        {worker.languages ? ` • Languages: ${worker.languages}` : ""}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {rates.map((r) => (
                          <span
                            key={r.trade}
                            className="text-[11px] font-semibold bg-blue-50 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-md"
                          >
                            {t(r.trade)}: ${r.hourly_rate}{t("/hr")}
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
                            ? t("Loading Photos...")
                            : docs
                            ? t("Hide Photos")
                            : t("View ID & Selfie")}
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
                        {worker.is_verified ? t("Verified (Click to Revoke)") : t("Approve & Verify Pro")}
                      </button>
                    </div>
                  </div>

                  {docs && (
                    <div className="grid sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-2xl p-4">
                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-[#0B1F44]">{t("Government ID / Driver's License")}</p>
                        {docs.idUrl ? (
                          <a href={docs.idUrl} target="_blank" rel="noreferrer">
                            <img
                              src={docs.idUrl}
                              alt={`${worker.full_name} ID`}
                              className="w-full h-48 object-contain bg-white border border-slate-300 rounded-xl"
                            />
                          </a>
                        ) : (
                          <p className="text-xs text-slate-500">{t("No ID photo uploaded.")}</p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-bold text-[#0B1F44]">{t("Applicant Selfie Photo")}</p>
                        {docs.selfieUrl ? (
                          <a href={docs.selfieUrl} target="_blank" rel="noreferrer">
                            <img
                              src={docs.selfieUrl}
                              alt={`${worker.full_name} Selfie`}
                              className="w-full h-48 object-contain bg-white border border-slate-300 rounded-xl"
                            />
                          </a>
                        ) : (
                          <p className="text-xs text-slate-500">{t("No selfie uploaded.")}</p>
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
        <h2 className="text-xl font-bold text-[#0B1F44]">{t("All Repair Requests")}</h2>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">{t("No repair requests found.")}</p>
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
                    {t(job.trade)}{" "}{t("•")}{" "}{job.service_area}
                    {job.scheduled_date ? ` • ${formatScheduledDate(job.scheduled_date)}` : ""}
                    {job.property_type ? ` • ${job.property_type}` : ""}
                    {job.materials_provided ? ` • ${job.materials_provided}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Select
                    value={job.status || "open"}
                    onChange={(v) => updateJobStatus(job.id, v)}
                    className="text-xs font-semibold border border-slate-300 rounded-lg px-2.5 py-1.5 text-[#0B1F44]"
                    options={[
                      { value: "open", label: t("pending") },
                      { value: "in_progress", label: t("in_progress") },
                      { value: "completed", label: t("completed") },
                      { value: "closed", label: t("closed") },
                    ]}
                  />
                  <button
                    type="button"
                    onClick={() => deleteJob(job.id)}
                    className="text-xs font-semibold text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg transition"
                  >
                    {t("Delete")}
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
