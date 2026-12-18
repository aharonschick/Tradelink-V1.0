"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { DEMO_WORKERS } from "@/lib/demoData";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

type TradeRate = {
  trade: string;
  hourly_rate: number;
};

type WorkerProfile = {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  languages?: string;
  avatar_url?: string;
  bio: string;
  is_verified?: boolean;
  average_rating?: number;
  review_count?: number;
  trade_rates?: TradeRate[];
};

type ReviewItem = {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
};

export default function WorkerDetailPage() {
  const { t } = useLanguage();
  const params = useParams();
  const workerId = typeof params?.id === "string" ? params.id : "";

  const [loading, setLoading] = useState(true);
  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);

  useEffect(() => {
    let isMounted = true;

    async function loadWorkerAndReviews() {
      if (!workerId) {
        setLoading(false);
        return;
      }

      // Check demo workers first as instant fallback
      const demoMatch = DEMO_WORKERS.find((w) => w.id === workerId);
      if (demoMatch && isMounted) {
        setWorker(demoMatch);
      }

      if (!isSupabaseConfigured || !supabase) {
        setLoading(false);
        return;
      }

      const [workerRes, reviewsRes] = await Promise.all([
        supabase.from("worker_profiles").select("*").eq("id", workerId).maybeSingle(),
        supabase
          .from("job_reviews")
          .select("id, rating, comment, created_at")
          .eq("worker_id", workerId)
          .order("created_at", { ascending: false }),
      ]);

      if (isMounted) {
        if (workerRes.data) {
          setWorker(workerRes.data);
        }
        if (reviewsRes.data) {
          setReviews(reviewsRes.data);
        }
        setLoading(false);
      }
    }

    loadWorkerAndReviews();
    return () => {
      isMounted = false;
    };
  }, [workerId]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
        {t("Loading pro profile & reviews...")}
      </div>
    );
  }

  if (!worker) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#0B1F44]">{t("Tradesperson Not Found")}</h1>
        <p className="text-sm text-slate-600">{t("This pro profile may no longer be available.")}</p>
        <Link
          href="/"
          className="inline-block bg-[#0B1F44] text-white text-sm font-semibold px-5 py-2.5 rounded-xl"
        >
          {t("← Back to Home")}
        </Link>
      </div>
    );
  }

  const rates: TradeRate[] =
    Array.isArray(worker.trade_rates) && worker.trade_rates.length > 0
      ? worker.trade_rates
      : [{ trade: worker.trade, hourly_rate: worker.hourly_rate }];

  const totalReviews = reviews.length > 0 ? reviews.length : Number(worker.review_count || 0);
  const averageRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : Number(worker.average_rating || 0);

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div>
        <Link href="/" className="text-sm font-semibold text-blue-700 hover:underline">
          {t("← Back to All Pros")}
        </Link>
      </div>

      {/* Main Worker Profile Header Card */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {worker.avatar_url ? (
              <img
                src={worker.avatar_url}
                alt={worker.full_name}
                className="w-20 h-20 rounded-2xl object-cover border border-slate-300 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-[#0B1F44] text-white flex items-center justify-center text-2xl font-extrabold shrink-0">
                {(worker.full_name || "P").charAt(0).toUpperCase()}
              </div>
            )}

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F44]">
                  {worker.full_name}
                </h1>
                {worker.is_verified !== false && (
                  <span className="text-xs font-bold bg-blue-50 border border-blue-200 text-blue-700 px-2.5 py-0.5 rounded-full">
                    {t("Verified Pro")}
                  </span>
                )}
              </div>

              <p className="text-sm text-slate-600">
                {t("Location:")}{" "}<strong>{worker.service_area}</strong>{" "}{t("•")}{" "}
                <strong>{worker.years_experience}</strong>{" "}{t("yrs experience")}
              </p>
              <p className="text-xs text-slate-500">
                {t("Languages:")}{" "}<strong className="text-slate-700">{worker.languages || "English, Hebrew"}</strong>
              </p>
            </div>
          </div>

          {/* 5-Star Summary Sticker */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl px-5 py-3.5 text-center shrink-0">
            {totalReviews > 0 ? (
              <>
                <div className="flex items-center justify-center gap-1 text-xl font-extrabold text-[#0B1F44]">
                  <span className="text-amber-500">★</span>
                  <span>{averageRating.toFixed(1)}</span>
                  <span className="text-xs font-normal text-slate-500">/ 5</span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {t("Based on")}{" "}{totalReviews} {totalReviews === 1 ? t("review") : t("reviews")}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-bold text-[#0B1F44]">{t("No Reviews Yet")}</p>
                <p className="text-xs text-slate-500 mt-0.5">{t("Verified TradeLink Pro")}</p>
              </>
            )}
          </div>
        </div>

        {/* Bio */}
        {worker.bio && (
          <div className="pt-4 border-t border-slate-200 space-y-1.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">{t("About")}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{worker.bio}</p>
          </div>
        )}

        {/* All Trades & Hourly Wages Table */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {t("Trades & Hourly Wages")}
          </h2>
          <div className="grid sm:grid-cols-2 gap-3">
            {rates.map((r) => (
              <div
                key={r.trade}
                className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between"
              >
                <span className="font-bold text-sm text-[#0B1F44]">{r.trade}</span>
                <span className="font-extrabold text-sm text-blue-700">${r.hourly_rate}{t("/hr")}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2">
          <Link
            href="/jobs/new"
            className="inline-block bg-[#0B1F44] text-white text-sm font-semibold px-6 py-3 rounded-xl hover:bg-blue-800 transition shadow-sm"
          >
            {t("Request a Repair with")}{" "}{worker.full_name}{" "}{t("→")}
          </Link>
        </div>
      </section>

      {/* Homeowner Reviews Section */}
      <section className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#0B1F44]">
            {t("Homeowner Reviews (")}{totalReviews})
          </h2>
        </div>

        {reviews.length === 0 ? (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-sm text-slate-500">
            {t("No written reviews yet. Hire")}{" "}{worker.full_name}{" "}{t("for a job to leave the first 5-star review!")}
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {reviews.map((rev) => (
              <div key={rev.id} className="py-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-amber-500 text-base font-bold">
                    {"★".repeat(rev.rating)}
                    <span className="text-slate-300">{"★".repeat(5 - rev.rating)}</span>
                    <span className="text-xs font-semibold text-[#0B1F44] ml-1.5">
                      {rev.rating}.0 / 5.0
                    </span>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(rev.created_at).toLocaleDateString()}
                  </span>
                </div>
                {rev.comment && (
                  <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
