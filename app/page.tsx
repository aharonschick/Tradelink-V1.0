import Link from "next/link";
import { DEMO_JOBS, DEMO_WORKERS } from "@/lib/demoData";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function HomePage() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-12 space-y-16">
      {!isSupabaseConfigured && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm">
          <strong>Preview Mode:</strong> Showing sample listings and verified workers. Connect{" "}
          <code className="bg-amber-100 px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="bg-amber-100 px-1 rounded">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel to enable live accounts, jobs, and messaging.
        </div>
      )}

      <section className="text-center max-w-3xl mx-auto space-y-6">
        <span className="inline-block bg-amber-100 text-amber-800 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full">
          Homeowner &amp; Skilled Trade Marketplace
        </span>
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
          Hire verified local tradespeople on your terms.
        </h1>
        <p className="text-lg text-slate-600">
          Post a repair job with help from Bob (our repair-scope assistant), choose a verified pro directly, auto-match by experience or hourly rate, or invite competitive bids.
        </p>
        <div className="flex flex-wrap justify-center gap-4 pt-2">
          <Link
            href="/jobs/new"
            className="bg-amber-600 text-white font-semibold px-6 py-3 rounded-xl hover:bg-amber-700 transition"
          >
            Post a Repair Job
          </Link>
          <Link
            href="/workers"
            className="bg-white border border-slate-300 text-slate-800 font-semibold px-6 py-3 rounded-xl hover:bg-slate-50 transition"
          >
            Browse Verified Workers
          </Link>
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">Open Repair Requests</h2>
          <Link href="/jobs/new" className="text-sm font-semibold text-amber-700 hover:underline">
            + New Request
          </Link>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {DEMO_JOBS.map((job) => (
            <div key={job.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between text-xs font-medium">
                <span className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md">{job.trade}</span>
                <span className="text-slate-500">Area: {job.service_area}</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{job.title}</h3>
              <p className="text-sm text-slate-600">{job.description}</p>
              <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                <span>Mode: {job.match_mode.replace("_", " ")}</span>
                <span className="text-emerald-700 font-semibold uppercase">{job.status}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-slate-900">Featured Verified Workers</h2>
          <Link href="/workers" className="text-sm font-semibold text-amber-700 hover:underline">
            View Full Directory &rarr;
          </Link>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {DEMO_WORKERS.map((worker) => (
            <div key={worker.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                  Verified {worker.trade}
                </span>
                <span className="text-sm font-bold text-slate-900">${worker.hourly_rate}/hr</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">{worker.full_name}</h3>
              <p className="text-xs text-slate-500">
                {worker.years_experience} yrs exp &bull; {worker.service_area}
              </p>
              <p className="text-sm text-slate-600">{worker.bio}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
