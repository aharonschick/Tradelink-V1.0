"use client";

import { useEffect, useState } from "react";
import Select from "@/components/Select";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import JobCalendar from "@/components/JobCalendar";
import { TIME_WINDOWS, formatScheduledDate } from "@/lib/jobSchedule";
import AddressFields from "@/components/AddressFields";
import {
  EMPTY_ADDRESS,
  cleanAddress,
  formatAddress,
  toAddressMap,
  type HomeAddress,
} from "@/lib/address";
import JobPhotos from "@/components/JobPhotos";
import PhotoInput from "@/components/PhotoInput";
import ChatImage from "@/components/ChatImage";
import { JOB_PHOTOS_BUCKET, photoProblem, uploadChatPhoto, uploadJobPhotos } from "@/lib/photos";
import { useLanguage, type Vars } from "@/lib/i18n";
import {
  getWorkerRateForTrade,
  pickAutoSelectWorker,
  workerOffersTrade,
  type MatchMode,
  type WorkerOption,
} from "@/lib/matching";

interface WorkerSummary {
  id: string;
  full_name: string;
  trade: string;
  hourly_rate: number;
  years_experience: number;
  is_verified: boolean;
}

interface BidItem {
  id: string;
  job_id: string;
  worker_id: string;
  amount: number;
  note: string;
  status: string;
  created_at: string;
  worker?: WorkerSummary;
}

interface ReviewItem {
  id: string;
  job_id: string;
  worker_id: string;
  rating: number;
  comment: string;
  created_at: string;
}

interface MessageItem {
  id: string;
  job_id: string;
  sender_id: string;
  worker_id?: string | null;
  image_path?: string | null;
  body: string;
  created_at: string;
}

interface JobItem {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  scheduled_date?: string | null;
  preferred_time?: string;
  property_type?: string;
  materials_provided?: string;
  match_mode?: string;
  description?: string;
  photos?: string[] | null;
  status: string;
  assigned_worker_id?: string | null;
  created_at: string;
}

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

function getUrgencyVisuals(level?: string) {
  if (level === "emergency") {
    return {
      border: "border-l-4 border-l-red-600 border-slate-300",
      badge: "bg-red-50 border-red-200 text-red-700",
      dot: "bg-red-600 animate-ping",
      label: "Emergency",
    };
  }
  if (level === "urgent") {
    return {
      border: "border-l-4 border-l-amber-500 border-slate-300",
      badge: "bg-amber-50 border-amber-200 text-amber-800",
      dot: "bg-amber-500",
      label: "Urgent",
    };
  }
  return {
    border: "border-l-4 border-l-[#0B1F44] border-slate-300",
    badge: "bg-slate-100 border-slate-200 text-slate-700",
    dot: "bg-blue-600",
    label: "Standard",
  };
}

function formatTimeAgo(t: (text: string, vars?: Vars) => string, isoDate?: string) {
  if (!isoDate) return t("Recently");
  const diffMins = Math.max(1, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (diffMins < 60) return t("{n}m ago", { n: diffMins });
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return t("{n}h ago", { n: diffHours });
  return t("{n}d ago", { n: Math.floor(diffHours / 24) });
}

function ProfileLink({
  href,
  className,
  children,
}: {
  href: string | null;
  className: string;
  children: React.ReactNode;
}) {
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <div className="space-y-1">{children}</div>
  );
}

export default function DashboardPage() {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const [userId, setUserId] = useState<string>("");
  const [displayName, setDisplayName] = useState<string>("");
  const [showCalendar, setShowCalendar] = useState(false);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobs, setJobs] = useState<JobItem[]>([]);
  const [jobAddresses, setJobAddresses] = useState<Record<string, HomeAddress>>({});
  const [editAddress, setEditAddress] = useState<HomeAddress>(EMPTY_ADDRESS);
  const [workersById, setWorkersById] = useState<Record<string, WorkerSummary>>({});
  const [bidsByJob, setBidsByJob] = useState<Record<string, BidItem[]>>({});
  const [reviewsByJob, setReviewsByJob] = useState<Record<string, ReviewItem>>({});
  const [acceptingBidId, setAcceptingBidId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Review form state
  const [reviewingJobId, setReviewingJobId] = useState<string | null>(null);
  const [ratingValue, setRatingValue] = useState<number>(5);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [submittingReview, setSubmittingReview] = useState(false);

  // Edit Job state
  const [editingJobId, setEditingJobId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    trade: "Plumbing",
    service_area: "",
    urgency: "standard",
    scheduled_date: "",
    preferred_time: "",
    property_type: "Apartment / Condo",
    materials_provided: "Pro supplies parts",
    description: "",
    photos: [] as string[],
    match_mode: "bidding" as MatchMode,
    worker_id: "",
  });
  const [expandedJobIds, setExpandedJobIds] = useState<Set<string>>(new Set());
  const [verifiedWorkers, setVerifiedWorkers] = useState<WorkerOption[] | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Messaging state
  const [openChatJobId, setOpenChatJobId] = useState<string | null>(null);
  const [messagesByJob, setMessagesByJob] = useState<Record<string, MessageItem[]>>({});
  const [newMessageText, setNewMessageText] = useState<Record<string, string>>({});
  const [sendingMsg, setSendingMsg] = useState(false);
  const [editPhotoFiles, setEditPhotoFiles] = useState<File[]>([]);
  const [chatProByJob, setChatProByJob] = useState<Record<string, string>>({});

  useEffect(() => {
    let isMounted = true;

    async function loadDashboard() {
      if (!isSupabaseConfigured || !supabase) {
        setDisplayName("");
        setJobsLoading(false);
        return;
      }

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
      if (isMounted) {
        setUserId(user.id);
        setDisplayName(fallbackName);
      }

      const { data: jobData, error: jobsError } = await supabase
        .from("repair_jobs")
        .select("*")
        .eq("homeowner_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (jobsError && isMounted) {
        setStatusBanner(t("Could not load your jobs: {error}", { error: jobsError.message }));
      }

      const loadedJobs: JobItem[] = jobData || [];
      if (isMounted) setJobs(loadedJobs);

      if (loadedJobs.length > 0) {
        const jobIds = loadedJobs.map((j) => j.id);
        const { data: addressRows } = await supabase
          .from("job_addresses")
          .select("job_id, street, city, zip")
          .in("job_id", jobIds);
        if (isMounted && addressRows) setJobAddresses(toAddressMap(addressRows));
        const [bidsRes, reviewsRes] = await Promise.all([
          supabase
            .from("job_bids")
            .select("*")
            .in("job_id", jobIds)
            .order("created_at", { ascending: false }),
          supabase.from("job_reviews").select("*").in("job_id", jobIds),
        ]);

        const bidsData = bidsRes.data || [];
        const reviewsData = reviewsRes.data || [];

        const workerIdSet = new Set<string>();
        loadedJobs.forEach((j) => {
          if (j.assigned_worker_id) workerIdSet.add(j.assigned_worker_id);
        });
        bidsData.forEach((b) => workerIdSet.add(b.worker_id));

        const workerMap: Record<string, WorkerSummary> = {};
        if (workerIdSet.size > 0) {
          const { data: workersData } = await supabase
            .from("worker_profiles")
            .select("id, full_name, trade, hourly_rate, years_experience, is_verified")
            .in("id", Array.from(workerIdSet));

          (workersData || []).forEach((w) => {
            workerMap[w.id] = w;
          });
        }

        const groupedBids: Record<string, BidItem[]> = {};
        bidsData.forEach((b) => {
          const enriched: BidItem = {
            ...b,
            worker: workerMap[b.worker_id],
          };
          if (!groupedBids[b.job_id]) groupedBids[b.job_id] = [];
          groupedBids[b.job_id].push(enriched);
        });

        const reviewMap: Record<string, ReviewItem> = {};
        reviewsData.forEach((r) => {
          reviewMap[r.job_id] = r;
        });

        if (isMounted) {
          setWorkersById(workerMap);
          setBidsByJob(groupedBids);
          setReviewsByJob(reviewMap);
        }
      }

      if (isMounted) setJobsLoading(false);
    }

    loadDashboard();
    return () => {
      isMounted = false;
    };
  }, [router]);

  useEffect(() => {
    function openJobFromHash() {
      const match = window.location.hash.match(/^#job-(.+)$/);
      if (!match) return;
      const jobId = match[1];
      toggleExpanded(jobId, true);
      window.setTimeout(() => {
        document.getElementById(`job-${jobId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 50);
    }
    if (!jobsLoading && jobs.length > 0) openJobFromHash();
    window.addEventListener("hashchange", openJobFromHash);
    return () => window.removeEventListener("hashchange", openJobFromHash);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs.length, jobsLoading]);

  function toggleExpanded(jobId: string, open?: boolean) {
    setExpandedJobIds((prev) => {
      const next = new Set(prev);
      if (open ?? !next.has(jobId)) next.add(jobId);
      else next.delete(jobId);
      return next;
    });
  }

  function startEditing(job: JobItem) {
    setEditPhotoFiles([]);
    if (editingJobId === job.id) {
      setEditingJobId(null);
      return;
    }
    setEditAddress(jobAddresses[job.id] || EMPTY_ADDRESS);
    setEditingJobId(job.id);
    setEditForm({
      title: job.title || "",
      trade: job.trade || "Plumbing",
      service_area: job.service_area || "",
      urgency: job.urgency || "standard",
      scheduled_date: job.scheduled_date || "",
      preferred_time: job.preferred_time || "",
      property_type: job.property_type || "Apartment / Condo",
      materials_provided: job.materials_provided || "Pro supplies parts",
      description: job.description || "",
      photos: job.photos || [],
      match_mode: (job.match_mode as MatchMode) || "bidding",
      worker_id: job.assigned_worker_id || "",
    });
    if (verifiedWorkers === null && supabase) {
      supabase
        .from("worker_profiles")
        .select("*")
        .eq("is_verified", true)
        .then(({ data }) => setVerifiedWorkers(data || []));
    }
  }

  async function handleSaveEdit(e: React.FormEvent, jobId: string) {
    e.preventDefault();
    if (!supabase) return;
    setSavingEdit(true);
    setStatusBanner(null);

    const address = cleanAddress(editAddress);
    const hasAddress = !!(address.street || address.city || address.zip);
    if (hasAddress && (!address.street || !address.city)) {
      setSavingEdit(false);
      setStatusBanner(t("Enter both a street and a city for the job address, or clear all address fields."));
      return;
    }

    const job = jobs.find((j) => j.id === jobId);
    let pros = verifiedWorkers;
    const currentWorkerId = job?.assigned_worker_id || null;
    const editsMatching = job?.status !== "completed";
    const modeChanged = editsMatching && editForm.match_mode !== (job?.match_mode || "bidding");
    let nextWorkerId = currentWorkerId;
    if (!editsMatching) {
      // Matching can't change once a job is done.
    } else if (editForm.match_mode === "search_workers") {
      if (!editForm.worker_id) {
        setSavingEdit(false);
        setStatusBanner(t("Pick a pro for this job, or choose another way to find one."));
        return;
      }
      const proChanged =
        editForm.worker_id !== currentWorkerId || editForm.trade !== (job?.trade || "");
      if (
        proChanged &&
        !(pros || []).some((w) => w.id === editForm.worker_id && workerOffersTrade(w, editForm.trade))
      ) {
        setSavingEdit(false);
        setStatusBanner(t("Pick a pro who offers {trade}.", { trade: t(editForm.trade) }));
        return;
      }
      nextWorkerId = editForm.worker_id;
    } else if (modeChanged && editForm.match_mode === "auto_select") {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const priority = session?.user?.user_metadata?.auto_select_priority || "experience";
      if (pros === null) {
        const { data, error: prosError } = await supabase
          .from("worker_profiles")
          .select("*")
          .eq("is_verified", true);
        if (prosError) {
          setSavingEdit(false);
          setStatusBanner(t("Could not load pros. Please try again."));
          return;
        }
        pros = data || [];
        setVerifiedWorkers(pros);
      }
      nextWorkerId = pickAutoSelectWorker(pros, editForm.trade, priority)?.id || null;
    } else if (modeChanged && editForm.match_mode === "bidding") {
      nextWorkerId = null;
    }
    const assignment =
      nextWorkerId !== currentWorkerId
        ? { assigned_worker_id: nextWorkerId, status: nextWorkerId ? "in_progress" : "open" }
        : {};

    let photos = editForm.photos;
    let photoError: string | undefined;
    if (editPhotoFiles.length > 0) {
      const uploaded = await uploadJobPhotos(jobId, editPhotoFiles);
      photos = [...photos, ...uploaded.paths];
      photoError = uploaded.error;
    }

    const updates = {
      ...assignment,
      photos,
      ...(editsMatching ? { match_mode: editForm.match_mode } : {}),
      title: editForm.title.trim(),
      trade: editForm.trade,
      service_area: editForm.service_area.trim(),
      urgency: editForm.urgency,
      scheduled_date: editForm.scheduled_date || null,
      preferred_time: editForm.preferred_time.trim() || "Flexible / Any time",
      property_type: editForm.property_type,
      materials_provided: editForm.materials_provided,
      description: editForm.description.trim(),
    };

    const { error } = await supabase
      .from("repair_jobs")
      .update(updates)
      .eq("id", jobId);

    let addressError: string | null = null;
    if (!error && hasAddress) {
      const { error: addrErr } = await supabase
        .from("job_addresses")
        .upsert({ job_id: jobId, ...address });
      if (addrErr) addressError = addrErr.message;
      else setJobAddresses((prev) => ({ ...prev, [jobId]: address }));
    } else if (!error && jobAddresses[jobId]) {
      const { error: addrErr } = await supabase.from("job_addresses").delete().eq("job_id", jobId);
      if (addrErr) addressError = addrErr.message;
      else
        setJobAddresses((prev) => {
          const next = { ...prev };
          delete next[jobId];
          return next;
        });
    }

    setSavingEdit(false);

    if (error) {
      setStatusBanner(t("Could not update job: {error}", { error: error.message }));
    } else {
      if ("assigned_worker_id" in assignment) {
        await supabase.from("job_bids").update({ status: "pending" }).eq("job_id", jobId);
        setBidsByJob((prev) => ({
          ...prev,
          [jobId]: (prev[jobId] || []).map((b) => ({ ...b, status: "pending" })),
        }));
      }
      const removedPhotos = (jobs.find((j) => j.id === jobId)?.photos || []).filter(
        (p) => !photos.includes(p)
      );
      if (removedPhotos.length > 0) {
        await supabase.storage.from(JOB_PHOTOS_BUCKET).remove(removedPhotos);
      }
      setEditPhotoFiles([]);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...updates } : j)));
      const newPro = nextWorkerId && pros?.find((w) => w.id === nextWorkerId);
      if (newPro) setWorkersById((prev) => ({ ...prev, [newPro.id]: newPro }));
      setEditingJobId(null);
      setStatusBanner(
        addressError
          ? t("Job updated, but the address could not be saved: {error}", { error: addressError })
          : photoError
            ? t("Job updated, but some photos could not be uploaded: {error}", { error: photoError })
            : t("Repair request updated!")
      );
    }
  }

  async function handleDeleteJob(jobId: string) {
    if (!supabase) return;
    if (!window.confirm(t("Are you sure you want to delete this repair request?"))) return;

    // Storage policies check job ownership, so photos must be removed while the job still exists.
    const photos = jobs.find((j) => j.id === jobId)?.photos || [];
    if (photos.length > 0) await supabase.storage.from(JOB_PHOTOS_BUCKET).remove(photos);
    const { error } = await supabase.from("repair_jobs").delete().eq("id", jobId);
    if (error) {
      setStatusBanner(t("Could not delete job: {error}", { error: error.message }));
    } else {
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      setStatusBanner(t("Repair request deleted."));
    }
  }

  async function handleSubmitReview(e: React.FormEvent, job: JobItem) {
    e.preventDefault();
    if (!supabase || !userId || !job.assigned_worker_id) return;

    setSubmittingReview(true);
    setStatusBanner(null);

    const { data: reviewRow, error } = await supabase
      .from("job_reviews")
      .insert({
        job_id: job.id,
        worker_id: job.assigned_worker_id,
        homeowner_id: userId,
        rating: ratingValue,
        comment: reviewComment.trim(),
      })
      .select()
      .single();

    if (error) {
      setSubmittingReview(false);
      setStatusBanner(t("Could not submit review: {error}", { error: error.message }));
      return;
    }

    await supabase
      .from("repair_jobs")
      .update({ status: "completed" })
      .eq("id", job.id);

    setSubmittingReview(false);

    if (reviewRow) {
      setReviewsByJob((prev) => ({ ...prev, [job.id]: reviewRow }));
    }
    setJobs((prev) =>
      prev.map((j) => (j.id === job.id ? { ...j, status: "completed" } : j))
    );
    setReviewingJobId(null);
    setReviewComment("");
    setRatingValue(5);
    setStatusBanner(t("Thank you! Your 5-star rating and review have been added to the pro's profile."));
  }

  async function toggleMessages(jobId: string) {
    if (openChatJobId === jobId) {
      setOpenChatJobId(null);
      return;
    }

    setOpenChatJobId(jobId);
    if (!supabase) return;

    const { data } = await supabase
      .from("job_messages")
      .select("id, job_id, sender_id, worker_id, body, image_path, created_at")
      .eq("job_id", jobId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessagesByJob((prev) => ({ ...prev, [jobId]: data }));
    }
  }

  async function handleSendPhoto(jobId: string, workerId: string | undefined | null, file: File) {
    if (!supabase || !userId || !workerId) return;
    const problem = photoProblem(file);
    if (problem) {
      window.alert(t(problem));
      return;
    }
    setSendingMsg(true);
    const uploaded = await uploadChatPhoto(jobId, workerId, file);
    if (!uploaded.path) {
      setSendingMsg(false);
      window.alert(t("Could not send photo: {error}", { error: uploaded.error || "" }));
      return;
    }
    const { data, error } = await supabase
      .from("job_messages")
      .insert({
        job_id: jobId,
        sender_id: userId,
        worker_id: workerId,
        body: "",
        image_path: uploaded.path,
      })
      .select()
      .single();
    setSendingMsg(false);
    if (error) {
      window.alert(t("Could not send photo: {error}", { error: error.message }));
    } else if (data) {
      setMessagesByJob((prev) => ({ ...prev, [jobId]: [...(prev[jobId] || []), data] }));
    }
  }

  async function handleSendMessage(e: React.FormEvent, jobId: string, workerId?: string) {
    e.preventDefault();
    const text = (newMessageText[jobId] || "").trim();
    if (!supabase || !userId || !text || !workerId) return;

    setSendingMsg(true);
    const { data, error } = await supabase
      .from("job_messages")
      .insert({
        job_id: jobId,
        sender_id: userId,
        worker_id: workerId,
        body: text,
      })
      .select()
      .single();

    setSendingMsg(false);

    if (!error && data) {
      setMessagesByJob((prev) => ({
        ...prev,
        [jobId]: [...(prev[jobId] || []), data],
      }));
      setNewMessageText((prev) => ({ ...prev, [jobId]: "" }));
    }
  }

  async function handleAcceptBid(jobId: string, bid: BidItem) {
    if (!supabase) return;
    setAcceptingBidId(bid.id);
    setStatusBanner(null);

    try {
      const { error: acceptError } = await supabase
        .from("job_bids")
        .update({ status: "accepted" })
        .eq("id", bid.id);

      if (acceptError) {
        setStatusBanner(t("Could not accept quote: {error}", { error: acceptError.message }));
        setAcceptingBidId(null);
        return;
      }

      await supabase
        .from("job_bids")
        .update({ status: "declined" })
        .eq("job_id", jobId)
        .neq("id", bid.id);

      const { error: jobUpdateError } = await supabase
        .from("repair_jobs")
        .update({
          assigned_worker_id: bid.worker_id,
          status: "in_progress",
        })
        .eq("id", jobId);

      if (!jobUpdateError) {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId
              ? { ...j, assigned_worker_id: bid.worker_id, status: "in_progress" }
              : j
          )
        );
        setBidsByJob((prev) => ({
          ...prev,
          [jobId]: (prev[jobId] || []).map((b) => ({
            ...b,
            status: b.id === bid.id ? "accepted" : "declined",
          })),
        }));
        setStatusBanner(
          t("Quote accepted! {name} is now assigned. Open Messages below to coordinate arrival.", { name: bid.worker?.full_name || t("Your pro") })
        );
      }
    } finally {
      setAcceptingBidId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <section className="bg-gradient-to-r from-[#0B1F44] to-blue-800 text-white rounded-3xl p-8 shadow-sm space-y-1.5">
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
          {displayName ? t("Hi, {name}, how can I help you?", { name: displayName }) : t("Welcome back, how can I help you?")}
        </h1>
        <p className="text-blue-100 text-sm">
          {t("Manage your repair requests, review quotes, message pros, and leave 5-star reviews.")}
        </p>
      </section>

      <section className="grid sm:grid-cols-2 gap-5">
        <Link
          href="/jobs/new"
          className="bg-white border border-slate-300 hover:border-blue-600 rounded-2xl p-6 shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0B1F44] group-hover:text-blue-700 transition">
              {t("Find Help for a Repair")}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {t("Set your timing, urgency, and choose Auto-Select, Search, or Bidding.")}
            </p>
          </div>
          <span className="bg-[#0B1F44] text-white w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0">
            +
          </span>
        </Link>

        <Link
          href="/settings"
          className="bg-white border border-slate-300 hover:border-blue-600 rounded-2xl p-6 shadow-sm transition flex items-center justify-between group"
        >
          <div>
            <h2 className="text-lg font-bold text-[#0B1F44] group-hover:text-blue-700 transition">
              {t("Auto-Select Preferences")}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {t("Customize whether TradeLink prioritizes experience, rate, or verification.")}
            </p>
          </div>
          <span className="bg-slate-100 border border-slate-300 text-[#0B1F44] w-10 h-10 rounded-xl flex items-center justify-center font-bold shrink-0">
            {t("→")}
          </span>
        </Link>
      </section>

      {statusBanner && (
        <div className="bg-blue-50 border border-blue-200 text-[#0B1F44] text-sm font-medium p-4 rounded-2xl">
          {statusBanner}
        </div>
      )}

      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0B1F44]">{t("Your Repair Requests")}</h2>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setShowCalendar((v) => !v)}
              className="text-sm font-semibold text-blue-700 hover:underline"
            >
              {showCalendar ? t("Hide calendar") : t("View calendar")}
            </button>
            <Link href="/jobs/new" className="text-sm font-semibold text-blue-700 hover:underline">
              {t("+ New Request")}
            </Link>
          </div>
        </div>

        {showCalendar && (
          <JobCalendar
            jobs={jobs}
            title={t("Your Repair Calendar")}
            emptyText="Click today or a future day to post a job for that date."
            onDayClick={(date) => router.push(`/jobs/new?date=${date}`)}
            onJobClick={(jobId) => toggleExpanded(jobId, true)}
          />
        )}

        {jobsLoading ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-24 bg-slate-100 rounded-2xl" />
            <div className="h-24 bg-slate-100 rounded-2xl" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-8 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {t("You haven't posted any repair requests yet.")}
            </p>
            <Link
              href="/jobs/new"
              className="inline-block bg-[#0B1F44] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-800 transition"
            >
              {t("Find Help Now")}
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {jobs.map((job) => {
              const jobBids = bidsByJob[job.id] || [];
              const assignedPro = job.assigned_worker_id
                ? workersById[job.assigned_worker_id]
                : undefined;
              const existingReview = reviewsByJob[job.id];
              const isChatOpen = openChatJobId === job.id;
              const isEditing = editingJobId === job.id;
              const isExpanded = expandedJobIds.has(job.id);
              const isReviewing = reviewingJobId === job.id;
              const chatPros: { id: string; name: string }[] = [];
              if (assignedPro) chatPros.push({ id: assignedPro.id, name: assignedPro.full_name });
              jobBids.forEach((b) => {
                if (!chatPros.some((p) => p.id === b.worker_id)) {
                  chatPros.push({ id: b.worker_id, name: b.worker?.full_name || t("Local Tradesperson") });
                }
              });
              const jobMessages = messagesByJob[job.id] || [];
              const activePro =
                chatPros.find((p) => p.id === chatProByJob[job.id]) || chatPros[0];
              const thread = activePro
                ? jobMessages.filter((m) => m.worker_id === activePro.id)
                : [];
              const canMessageActivePro =
                !!activePro &&
                (!job.assigned_worker_id ||
                  job.status === "open" ||
                  activePro.id === job.assigned_worker_id);
              const urg = getUrgencyVisuals(job.urgency);

              return (
                <div
                  key={job.id}
                  id={`job-${job.id}`}
                  className={`scroll-mt-24 border rounded-2xl p-5 sm:p-6 space-y-4 bg-white shadow-sm hover:shadow-md transition ${urg.border}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleExpanded(job.id)}
                    aria-expanded={isExpanded}
                    className="w-full text-left space-y-2.5 group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-[#0B1F44] text-white text-xs font-bold px-3 py-1 rounded-lg">
                          {t(job.trade)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase px-2.5 py-1 rounded-lg border ${urg.badge}`}
                        >
                          <span className={`w-2 h-2 rounded-full ${urg.dot}`} />
                          {t(urg.label)}
                        </span>
                        <span className="bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold uppercase px-3 py-1 rounded-lg">
                          {t(!job.status || job.status === "open" ? "pending" : job.status)}
                        </span>
                      </div>
                      <span className="shrink-0 w-8 h-8 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center text-blue-700 group-hover:border-blue-400 transition">
                        <svg
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          aria-hidden="true"
                          className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                        >
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold text-[#0B1F44] leading-snug">{job.title}</h3>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                      <span>
                        <span className="font-semibold text-[#0B1F44]">
                          {formatScheduledDate(job.scheduled_date, lang)}
                        </span>
                        {job.preferred_time ? ` · ${t(job.preferred_time)}` : ""}
                      </span>
                      {assignedPro ? (
                        <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold px-2.5 py-0.5 rounded-full">
                          {t("Assigned:")}{" "}{assignedPro.full_name}
                        </span>
                      ) : (
                        <span className="font-semibold text-blue-800">
                          {jobBids.length === 0
                            ? t("No quotes yet")
                            : jobBids.length === 1
                            ? t("1 quote")
                            : t("{n} quotes", { n: jobBids.length })}
                        </span>
                      )}
                      <span className="text-slate-400">
                        {t("Posted")}{" "}{formatTimeAgo(t, job.created_at)}
                      </span>
                    </div>
                  </button>

                  {isExpanded && (
                    <>

                  {!isEditing && jobAddresses[job.id] && (
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-[#0B1F44]">{t("Address:")}</span>{" "}
                      {formatAddress(jobAddresses[job.id])}{" "}
                      <span className="text-slate-400">{t("· only shared with your hired pro")}</span>
                    </p>
                  )}

                  {/* 2x2 Visual Spec Grid */}
                  {!isEditing && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F3F2EE]/80 border border-slate-200/80 rounded-xl p-3.5 text-xs">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t("Location")}
                        </p>
                        <p className="font-bold text-[#0B1F44] truncate mt-0.5">
                          {job.service_area}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t("Scheduled")}
                        </p>
                        <p className="font-bold text-[#0B1F44] truncate mt-0.5">
                          {formatScheduledDate(job.scheduled_date, lang)}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">{t(job.preferred_time || "Flexible")}</p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t("Property")}
                        </p>
                        <p className="font-semibold text-slate-700 truncate mt-0.5">
                          {t(job.property_type || "Apartment / Condo")}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {t("Materials")}
                        </p>
                        <p className="font-semibold text-slate-700 truncate mt-0.5">
                          {t(job.materials_provided || "Pro supplies parts")}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Inline Edit Form */}
                  {isEditing ? (
                    <form
                      onSubmit={(e) => handleSaveEdit(e, job.id)}
                      className="bg-slate-50 border border-blue-300 rounded-2xl p-4 sm:p-5 space-y-4"
                    >
                      <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
                        {t("Editing Repair Request")}
                      </p>

                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                          {t("Job Title")}
                        </label>
                        <input
                          required
                          type="text"
                          value={editForm.title}
                          onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Trade")}
                          </label>
                          <Select
                            value={editForm.trade}
                            onChange={(v) => setEditForm({ ...editForm, trade: v })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F44]"
                            options={ALL_TRADES.map((tradeName) => ({ value: tradeName, label: t(tradeName) }))}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Service Area")}
                          </label>
                          <input
                            required
                            type="text"
                            value={editForm.service_area}
                            onChange={(e) =>
                              setEditForm({ ...editForm, service_area: e.target.value })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                          {t("Job Address")}{" "}
                          <span className="font-normal text-slate-500">
                            {t("(private, only shared with your hired pro)")}
                          </span>
                        </label>
                        <AddressFields
                          value={editAddress}
                          onChange={setEditAddress}
                          required={false}
                          inputClassName="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                        />
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Urgency")}
                          </label>
                          <Select
                            value={editForm.urgency}
                            onChange={(v) => setEditForm({ ...editForm, urgency: v })}
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F44]"
                            options={[
                              { value: "standard", label: t("Standard (Within a week)") },
                              { value: "urgent", label: t("Urgent (Within 24–48 hours)") },
                              { value: "emergency", label: t("Emergency (Same-day / Immediate)") },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Preferred Date & Time")}
                          </label>
                          <div className="flex gap-2">
                            <input
                              required
                              type="date"
                              value={editForm.scheduled_date}
                              onChange={(e) =>
                                setEditForm({ ...editForm, scheduled_date: e.target.value })
                              }
                              aria-label={t("Preferred date")}
                              className="flex-1 min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                            />
                            <Select
                              value={editForm.preferred_time}
                              onChange={(v) =>
                                setEditForm({ ...editForm, preferred_time: v })
                              }
                              aria-label={t("Preferred time window")}
                              className="flex-1 min-w-0 rounded-xl border border-slate-300 px-2 py-2 text-sm text-[#0B1F44]"
                              options={(TIME_WINDOWS.includes(editForm.preferred_time) || !editForm.preferred_time
                                ? TIME_WINDOWS
                                : [editForm.preferred_time, ...TIME_WINDOWS]
                              ).map((w) => ({ value: w, label: t(w) }))}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Property Type")}
                          </label>
                          <Select
                            value={editForm.property_type}
                            onChange={(v) =>
                              setEditForm({ ...editForm, property_type: v })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F44]"
                            options={[
                              { value: "Apartment / Condo", label: t("Apartment / Condo") },
                              { value: "Private House", label: t("Private House") },
                              { value: "Office / Commercial", label: t("Office / Commercial") },
                            ]}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                            {t("Parts & Materials")}
                          </label>
                          <Select
                            value={editForm.materials_provided}
                            onChange={(v) =>
                              setEditForm({ ...editForm, materials_provided: v })
                            }
                            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F44]"
                            options={[
                              { value: "Pro supplies parts", label: t("Pro supplies parts") },
                              { value: "I already have the parts", label: t("I already have the parts") },
                              { value: "Need pro advice first", label: t("Need pro advice first") },
                            ]}
                          />
                        </div>
                      </div>

                      {job.status !== "completed" && (
                        <div className="space-y-2">
                          <label className="block text-xs font-semibold text-[#0B1F44]">
                            {t("How would you like to find a pro?")}
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {(
                              [
                                ["auto_select", "Auto-Select a Pro"],
                                ["search_workers", "Search Workers"],
                                ["bidding", "Have Workers Bid"],
                              ] as const
                            ).map(([mode, label]) => (
                              <button
                                key={mode}
                                type="button"
                                aria-pressed={editForm.match_mode === mode}
                                onClick={() => setEditForm({ ...editForm, match_mode: mode })}
                                className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                                  editForm.match_mode === mode
                                    ? "bg-blue-50 border-blue-700 ring-1 ring-blue-700 text-[#0B1F44]"
                                    : "bg-white border-slate-300 text-slate-600 hover:border-blue-400"
                                }`}
                              >
                                {t(label)}
                              </button>
                            ))}
                          </div>
                          {editForm.match_mode === "search_workers" &&
                            (verifiedWorkers === null ? (
                              <p className="text-xs text-slate-500">{t("Loading pros...")}</p>
                            ) : (
                              (() => {
                                const pros = verifiedWorkers.filter(
                                  (w) => workerOffersTrade(w, editForm.trade)
                                );
                                return pros.length === 0 ? (
                                  <p className="text-xs text-slate-500">
                                    {t("No verified {trade} pros yet. Try letting pros bid.", {
                                      trade: t(editForm.trade),
                                    })}
                                  </p>
                                ) : (
                                  <Select
                                    value={editForm.worker_id}
                                    onChange={(v) => setEditForm({ ...editForm, worker_id: v })}
                                    aria-label={t("Choose a pro")}
                                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F44]"
                                    options={[
                                      ...(pros.some((w) => w.id === editForm.worker_id)
                                        ? []
                                        : [{ value: editForm.worker_id, label: t("Choose a pro") }]),
                                      ...pros.map((w) => ({
                                        value: w.id,
                                        label: `${w.full_name} · $${getWorkerRateForTrade(w, editForm.trade)}/${t("hr")}${
                                          Number(w.review_count || 0) > 0
                                            ? ` · ★ ${Number(w.average_rating || 0).toFixed(1)}`
                                            : ""
                                        }`,
                                      })),
                                    ]}
                                  />
                                );
                              })()
                            ))}
                          {editForm.match_mode === "auto_select" &&
                            editForm.match_mode !== (job.match_mode || "bidding") && (
                              <p className="text-xs text-slate-500">
                                {t("We'll match the best pro using your Auto-Select priority when you save.")}
                              </p>
                            )}
                          {assignedPro &&
                            (editForm.match_mode !== (job.match_mode || "bidding") ||
                              (editForm.match_mode === "search_workers" &&
                                editForm.worker_id !== job.assigned_worker_id)) && (
                              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                                {t("Saving this change removes {name} from this job.", {
                                  name: assignedPro.full_name,
                                })}
                              </p>
                            )}
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                          {t("Work Scope & Details")}
                        </label>
                        <textarea
                          required
                          rows={4}
                          value={editForm.description}
                          onChange={(e) =>
                            setEditForm({ ...editForm, description: e.target.value })
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-[#0B1F44]"
                        />
                      </div>

                      <PhotoInput
                        existing={editForm.photos}
                        onRemoveExisting={(path) =>
                          setEditForm({ ...editForm, photos: editForm.photos.filter((p) => p !== path) })
                        }
                        files={editPhotoFiles}
                        onFilesChange={setEditPhotoFiles}
                        labelClassName="block text-xs font-semibold text-[#0B1F44] mb-1"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteJob(job.id)}
                          className="text-xs font-semibold text-red-700 hover:bg-red-50 px-3 py-2 rounded-xl transition"
                        >
                          {t("Delete Request")}
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingJobId(null)}
                            className="text-xs font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 px-4 py-2 rounded-xl transition"
                          >
                            {t("Cancel")}
                          </button>
                          <button
                            type="submit"
                            disabled={savingEdit}
                            className="bg-[#0B1F44] text-white text-xs font-semibold px-5 py-2 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
                          >
                            {savingEdit ? t("Saving...") : t("Save Changes")}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <>
                      {job.description && (
                        <p className="text-sm text-slate-700 whitespace-pre-line">
                          {job.description}
                        </p>
                      )}

                      {job.photos && job.photos.length > 0 && <JobPhotos paths={job.photos} />}

                      {/* Submitted 5-Star Review Display */}
                      {existingReview && (
                        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-1">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold text-[#0B1F44]">{t("Your Review")}</p>
                            <div className="flex items-center gap-1 text-amber-500 text-sm font-bold">
                              {"★".repeat(existingReview.rating)}
                              <span className="text-slate-300">
                                {"★".repeat(5 - existingReview.rating)}
                              </span>
                              <span className="text-xs text-[#0B1F44] ml-1">
                                ({existingReview.rating}/5)
                              </span>
                            </div>
                          </div>
                          {existingReview.comment && (
                            <p className="text-xs text-slate-700">{existingReview.comment}</p>
                          )}
                        </div>
                      )}

                      {/* Leave a 5-Star Review Form */}
                      {isReviewing && job.assigned_worker_id && (
                        <form
                          onSubmit={(e) => handleSubmitReview(e, job)}
                          className="bg-amber-50/40 border border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3"
                        >
                          <p className="text-xs font-bold uppercase tracking-wider text-[#0B1F44]">
                            {t("Rate {name} & Complete Job", { name: assignedPro?.full_name || t("Your Pro") })}
                          </p>

                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setRatingValue(star)}
                                className={`text-2xl transition ${
                                  star <= ratingValue
                                    ? "text-amber-400 scale-110"
                                    : "text-slate-300 hover:text-amber-300"
                                }`}
                                aria-label={t("Rate {n} stars", { n: star })}
                              >
                                ★
                              </button>
                            ))}
                            <span className="text-xs font-semibold text-slate-600 ml-2">
                              {ratingValue}{" "}{t("out of 5 stars")}
                            </span>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[#0B1F44] mb-1">
                              {t("Written Review")}
                            </label>
                            <textarea
                              required
                              rows={3}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              placeholder={t("Share how punctual, polite, and thorough the pro was...")}
                              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F44]"
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setReviewingJobId(null)}
                              className="text-xs font-semibold text-slate-600 bg-white border border-slate-300 px-3.5 py-2 rounded-xl"
                            >
                              {t("Cancel")}
                            </button>
                            <button
                              type="submit"
                              disabled={submittingReview}
                              className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800 disabled:opacity-50"
                            >
                              {submittingReview ? t("Submitting...") : t("Submit Rating & Complete")}
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Worker Bids Section */}
                      {jobBids.length === 0 && !assignedPro ? (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-500">
                          {t("Waiting for local pros to review your scope and submit quotes.")}
                        </div>
                      ) : (
                        jobBids.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              {t("Quotes from Local Pros")}
                            </p>
                            {jobBids.map((bid) => {
                              const isAccepted =
                                bid.status === "accepted" || job.assigned_worker_id === bid.worker_id;
                              const isDeclined = bid.status === "declined";

                              return (
                                <div
                                  key={bid.id}
                                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                                    isAccepted
                                      ? "bg-emerald-50/70 border-emerald-300"
                                      : "bg-slate-50 border-slate-200"
                                  }`}
                                >
                                  <ProfileLink
                                    href={bid.worker ? `/workers/${bid.worker_id}` : null}
                                    className="group/pro block space-y-1 rounded-lg -m-1 p-1 hover:bg-white/70 transition"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-bold text-sm text-[#0B1F44]">
                                        <span className="group-hover/pro:underline">
                                          {bid.worker?.full_name || t("Local Tradesperson")}
                                        </span>
                                      </span>
                                      {bid.worker?.is_verified && (
                                        <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full">
                                          {t("Verified Pro")}
                                        </span>
                                      )}
                                      {bid.worker && (
                                        <span className="text-xs text-slate-500">
                                          • {t("{years} yrs exp (${rate}/hr)", { years: bid.worker.years_experience ?? 0, rate: bid.worker.hourly_rate ?? 0 })}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-sm text-slate-600">{bid.note}</p>
                                    {bid.worker && (
                                      <p className="text-xs font-semibold text-blue-700">
                                        {t("View profile, ratings & reviews")} →
                                      </p>
                                    )}
                                  </ProfileLink>

                                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-200">
                                    <div className="text-left sm:text-right">
                                      <p className="text-xs text-slate-500">{t("Quote")}</p>
                                      <p className="text-lg font-extrabold text-[#0B1F44]">
                                        ${bid.amount}
                                      </p>
                                    </div>

                                    {isAccepted ? (
                                      <span className="bg-emerald-600 text-white text-xs font-semibold px-3.5 py-2 rounded-xl">
                                        {t("Accepted")}
                                      </span>
                                    ) : isDeclined || job.assigned_worker_id ? (
                                      <span className="text-xs font-medium text-slate-400 px-3 py-2">
                                        {t("Not Selected")}
                                      </span>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={acceptingBidId === bid.id}
                                        onClick={() => handleAcceptBid(job.id, bid)}
                                        className="bg-[#0B1F44] text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-blue-800 transition disabled:opacity-50"
                                      >
                                        {acceptingBidId === bid.id ? t("Accepting...") : t("Accept Quote")}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )
                      )}
                    </>
                  )}

                  {/* Action Bar */}
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-slate-500 capitalize">
                      {t("Mode:")}{" "}{t((job.match_mode || "bidding").replace("_", " "))}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {job.assigned_worker_id && !existingReview && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewingJobId(isReviewing ? null : job.id);
                            setRatingValue(5);
                            setReviewComment("");
                          }}
                          className="text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-3.5 py-1.5 rounded-xl transition"
                        >
                          {isReviewing ? t("Close Review") : t("Leave 5-Star Review")}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => startEditing(job)}
                        className="text-xs font-semibold text-[#0B1F44] hover:border-blue-500 bg-white border border-slate-300 px-3.5 py-1.5 rounded-xl transition"
                      >
                        {isEditing ? t("Close Editor") : t("Edit Job")}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleMessages(job.id)}
                        className="text-xs font-semibold text-blue-700 hover:text-[#0B1F44] bg-white border border-slate-300 px-3.5 py-1.5 rounded-xl transition"
                      >
                        {isChatOpen ? t("Hide Messages") : t("Messages")}
                      </button>
                    </div>
                  </div>

                  {isChatOpen && (
                    <div className="bg-slate-50 border border-slate-300 rounded-2xl p-4 space-y-3">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {t("Private chats with pros")}
                      </p>

                      {chatPros.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          {t("No pros to message yet. Each pro who sends a quote gets their own private chat here.")}
                        </p>
                      ) : (
                        <>
                      <div className="flex flex-wrap gap-2" role="tablist">
                        {chatPros.map((pro) => {
                          const isActive = activePro?.id === pro.id;
                          const count = jobMessages.filter((m) => m.worker_id === pro.id).length;
                          return (
                            <button
                              key={pro.id}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => setChatProByJob((prev) => ({ ...prev, [job.id]: pro.id }))}
                              className={`inline-flex items-center gap-2 rounded-full border pl-1 pr-3 py-1 text-xs font-semibold transition ${
                                isActive
                                  ? "bg-[#0B1F44] border-[#0B1F44] text-white"
                                  : "bg-white border-slate-300 text-[#0B1F44] hover:border-blue-400"
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold ${
                                  isActive ? "bg-white text-[#0B1F44]" : "bg-[#0B1F44] text-white"
                                }`}
                              >
                                {pro.name.charAt(0).toUpperCase()}
                              </span>
                              {pro.name}
                              {pro.id === job.assigned_worker_id && (
                                <span className={isActive ? "text-emerald-300" : "text-emerald-700"}>
                                  · {t("Hired")}
                                </span>
                              )}
                              {count > 0 && (
                                <span
                                  className={`rounded-full px-1.5 text-[10px] ${
                                    isActive ? "bg-white/20" : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {count}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {activePro && (
                        <p className="text-xs text-slate-600">
                          {t("Chatting with {name}. Only you and {name} can see this chat.", {
                            name: activePro.name,
                          })}
                        </p>
                      )}

                      {thread.length === 0 ? (
                        <p className="text-xs text-slate-500 py-2">
                          {t("No messages yet. Send a note to confirm arrival details or ask a question.")}
                        </p>
                      ) : (
                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {thread.map((msg) => {
                            const isMine = msg.sender_id === userId;
                            return (
                              <div
                                key={msg.id}
                                className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                              >
                                <div
                                  className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                                    isMine
                                      ? "bg-[#0B1F44] text-white"
                                      : "bg-white border border-slate-200 text-[#0B1F44]"
                                  }`}
                                >
                                  {msg.image_path && <ChatImage path={msg.image_path} />}
                                  {msg.body && <p className={msg.image_path ? "mt-1.5" : ""}>{msg.body}</p>}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {!canMessageActivePro ? (
                        <p className="text-xs text-slate-500 pt-1">
                          {t("You hired another pro for this job, so this chat is closed.")}
                        </p>
                      ) : (
                      <form
                        onSubmit={(e) => handleSendMessage(e, job.id, activePro?.id)}
                        className="flex gap-2 pt-1"
                      >
                        <label
                          title={t("Send a photo")}
                          aria-label={t("Send a photo")}
                          className={`shrink-0 w-9 h-9 rounded-xl border border-slate-300 bg-white text-slate-600 hover:text-blue-700 hover:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500 flex items-center justify-center cursor-pointer transition ${
                            sendingMsg ? "opacity-50 pointer-events-none" : ""
                          }`}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.9a2 2 0 001.7-.9l.8-1.2A2 2 0 0110.1 4h3.8a2 2 0 011.7.9l.8 1.2a2 2 0 001.7.9H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <input
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) handleSendPhoto(job.id, activePro?.id, file);
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={newMessageText[job.id] || ""}
                          onChange={(e) =>
                            setNewMessageText((prev) => ({
                              ...prev,
                              [job.id]: e.target.value,
                            }))
                          }
                          placeholder={t("Write a message to {name}...", { name: activePro?.name || "" })}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#0B1F44]"
                        />
                        <button
                          type="submit"
                          disabled={sendingMsg}
                          className="bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-xl hover:bg-blue-800"
                        >
                          {t("Send")}
                        </button>
                      </form>
                      )}
                        </>
                      )}
                    </div>
                  )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
