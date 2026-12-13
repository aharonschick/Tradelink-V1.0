"use client";

import { useEffect, useState } from "react";
import { DEMO_WORKERS, WorkerProfile } from "@/lib/demoData";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function WorkersDirectoryPage() {
  const [workers, setWorkers] = useState<WorkerProfile[]>(DEMO_WORKERS);
  const [tradeFilter, setTradeFilter] = useState("All");

  useEffect(() => {
    async function loadWorkers() {
      if (!isSupabaseConfigured || !supabase) return;
      const { data } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("is_verified", true)
        .order("years_experience", { ascending: false });
      if (data && data.length > 0) {
        setWorkers(data as WorkerProfile[]);
      }
    }
    loadWorkers();
  }, []);

  const trades = ["All", "Plumbing", "Electrical", "Carpentry", "HVAC", "General Repair"];
  const filtered =
    tradeFilter === "All" ? workers : workers.filter((w) => w.trade.toLowerCase() === tradeFilter.toLowerCase());

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">Verified Worker Directory</h1>
        <p className="text-slate-600">
          Only operator-approved workers appear here and qualify for auto-matching or job bids.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {trades.map((trade) => (
          <button
            key={trade}
            onClick={() => setTradeFilter(trade)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              tradeFilter === trade
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {trade}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        {filtered.map((worker) => (
          <div key={worker.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                Verified {worker.trade}
              </span>
              <span className="font-bold text-slate-900">${worker.hourly_rate}/hr</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">{worker.full_name}</h2>
            <p className="text-xs text-slate-500">
              {worker.years_experience} years experience &bull; {worker.service_area}
            </p>
            <p className="text-sm text-slate-600">{worker.bio}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
