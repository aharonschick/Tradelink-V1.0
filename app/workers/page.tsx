"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

type WorkerProfile = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  bio: string;
  is_verified: boolean;
};

type JobRow = {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  urgency?: string;
  preferred_time?: string;
  description: string;
  match_mode: string;
  status: string;
  assigned_worker_id?: string | null;
  created_at: string;
};

type MessageItem = {
  id: string;
  job_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

export default function WorkerPortalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [myBidJobIds, setMyBidJobIds] = useState<Set<string>>(new Set());

  // Onboarding form state
  const [fullName, setFullName] = useState("");
  const [trade, setTrade] = useState("Plumbing");
  const [serviceArea, setServiceArea] = useState("");
  const [hourlyRate, setHourlyRate] = useState("75");
  const [yearsExp, setYearsExp] = useState("5");
  const [bio, setBio] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Bid state
  const [activeBidJobId, setActiveBidJobId] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState("");
  const [bidNote, setBidNote] = useState("");
  const [submittingBid, setSubmittingBid] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Messaging state
  const [openChatJobId, setOpenChatJobId] = useState<string | null>(null);
  const [messagesByJob, setMessagesByJob] = useState<Record<string, MessageItem[]>>({});
  const [newMessageText, setNewMessageText] = useState<Record<string, string>>({});
  const [sendingMsg, setSendingMsg] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function initWorkerPortal() {
      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.push("/login");
        return;
      }

      const uid = session.user.id;
      if (isMounted) {
        setUserId(uid);
        setFullName(session.user.user_metadata?.full_name || "");
      }

      const { data: wp } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("id", uid)
        .maybeSingle();

      if (isMounted && wp) {
        setProfile(wp);

        const [openJobsRes, assignedJobsRes, bidsRes] = await Promise.all([
          supabase
            .from("repair_jobs")
            .select("*")
            .eq("status", "open")
            .order("created_at", { ascending: false }),
          supabase
            .from("repair_jobs")
            .select("*")
            .eq("assigned_worker_id", uid)
            .order("created_at", { ascending: false }),
          supabase.from("job_bids").select("job_id").eq("worker_id", uid),
        ]);

        if (isMounted) {
          const mergedMap = new Map<string, JobRow>();
          (assignedJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
          (openJobsRes.data || []).forEach((j) => mergedMap.set(j.id, j));
          setJobs(Array.from(mergedMap.values()));

          if (bidsRes.data) {
            setMyBidJobIds(new Set(bidsRes.data.map((b) => b.job_id)));
          }
        }
      }

      if (isMounted) setLoading(false);
    }

    initWorkerPortal();
    return () => {
      isMounted = false;
    };
  }, [router]);

  async function handleCreateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setSavingProfile(true);
    setBanner(null);

    const payload = {
      id: userId,
      full_name: fullName.trim(),
      trade,
      service_area: serviceArea.trim(),
      hourly_rate: Number(hourlyRate) || 65,
      years_experience: Number(yearsExp) || 1,
      bio: bio.trim(),
      is_verified: false,
    };

    const { data, error } = await supabase
      .from("worker_profiles")
      .upsert(payload)
      .select()
      .single();

    setSavingProfile(false);

    if (error) {
      setBanner(`Error saving pro profile: ${error.message}`);
    } else if (data) {
      setProfile(data);
      const { data: jobsData } = await supabase
        .from("repair_jobs")
        .select("*")
        .eq("status", "open")
        .order("created_at", { ascending: false });
      if (jobsData) setJobs(jobsData);
    }
  }

  async function handleSendBid(e: React.FormEvent, jobId: string) {
    e.preventDefault();
    if (!supabase || !userId) return;
    setSubmittingBid(true);
    setBanner(null);

    const { error } = await supabase.from("job_bids").insert({
      job_id: jobId,
      worker_id: userId,
      amount: Number(bidAmount),
      note: bidNote.trim(),
      status: "pending",
    });

    setSubmittingBid(false);

    if (error) {
      setBanner(`Could not submit quote: ${error.message}`);
    } else {
      setMyBidJobIds((prev) => new Set(prev).add(jobId));
      setActiveBidJobId(null);
      setBidAmount("");
      setBidNote("");
      setBanner("Quote submitted! You can now message the homeowner on that job.");
    }
  }

  async function toggleMessages(jobId: string) {
    if (openChatJobId === jobId) {
      setOpenChatJobId(null);
      return;
    }

    setOpenChatJobId(jobId);
    if (!supabase) return;

    const { data } = await supabase
      .from("job
