"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export default function DashboardPage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    async function loadUser() {
      if (!isSupabaseConfigured || !supabase) return;
      const { data } = await supabase.auth.getUser();
      setUserEmail(data.user?.email ?? null);
    }
    loadUser();
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Marketplace Dashboard</h1>
          <p className="text-sm text-slate-600">
            {userEmail ? `Signed in as ${userEmail}` : "Sign in to manage jobs, bids, and private messages."}
          </p>
        </div>
        <Link
          href="/jobs/new"
          className="bg-amber-600 text-white text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-amber-700"
        >
          + Post Repair Job
        </Link>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <h2 className="font-bold text-lg text-slate-900">Active Jobs &amp; Bids</h2>
          <p className="text-sm text-slate-600">
            Once connected to Supabase and signed in, your posted repair jobs, incoming bids, and assigned worker threads appear here.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <h2 className="font-bold text-lg text-slate-900">Worker Verification Status</h2>
          <p className="text-sm text-slate-600">
            New worker profiles start unverified until approved by a platform operator in Supabase SQL Editor.
          </p>
        </div>
      </div>
    </div>
  );
}
