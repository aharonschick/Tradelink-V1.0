"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

const STEP_MS = 4500;

const STEPS = [
  {
    title: "Post your job",
    text: "Describe what needs fixing, pick a date, and Bob helps you write a clear scope.",
  },
  {
    title: "Get quotes from verified pros",
    text: "Every pro is ID-verified. Compare ratings, prices and experience, or let pros bid.",
  },
  {
    title: "Chat and schedule",
    text: "Each pro gets their own private chat with you. Your address is only shared with the pro you hire, and your phone number is never shown.",
  },
  {
    title: "Track it and leave a review",
    text: "Follow the job from open to done, then rate your pro to help your neighbors.",
  },
];

function PostJobPreview() {
  const { t } = useLanguage();
  return (
    <div className="space-y-3">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t("New request")}</div>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1F44]">
        <span className="tl-typing">{t("Leaky kitchen faucet")}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {["Plumbing", "Urgent", "Tomorrow · Morning"].map((chip, i) => (
          <span
            key={chip}
            className="tl-pop rounded-full bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-800"
            style={{ animationDelay: `${1.2 + i * 0.25}s` }}
          >
            {t(chip)}
          </span>
        ))}
      </div>
      <div className="flex items-start gap-2 tl-pop" style={{ animationDelay: "2s" }}>
        <img src="/bob-avatar.webp" alt="" className="w-7 h-7 rounded-full bg-blue-100" />
        <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-3 py-2 text-[11px] text-slate-700">
          {t("I added a scope checklist for your pro.")}
        </div>
      </div>
      <div
        className="tl-pop tl-pulse ml-auto w-fit rounded-xl bg-[#0B1F44] px-4 py-2 text-xs font-bold text-white"
        style={{ animationDelay: "2.6s" }}
      >
        {t("Post job")}
      </div>
    </div>
  );
}

function QuotesPreview() {
  const { t } = useLanguage();
  const pros = [
    { name: "Dana L.", trade: "Plumbing", rate: 85, rating: "4.9" },
    { name: "Yosef M.", trade: "Plumbing", rate: 70, rating: "4.7" },
    { name: "Maria G.", trade: "Plumbing", rate: 95, rating: "5.0" },
  ];
  return (
    <div className="space-y-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t("Quotes")}</div>
      {pros.map((p, i) => (
        <div
          key={p.name}
          className="tl-slide flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2"
          style={{ animationDelay: `${0.2 + i * 0.45}s` }}
        >
          <div className="w-8 h-8 rounded-full bg-[#0B1F44] text-white text-xs font-bold flex items-center justify-center">
            {p.name[0]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1F44]">
              {p.name}
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-1.5 text-[9px] font-bold text-emerald-700">
                ✓ {t("Verified")}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {t(p.trade)} · <span className="text-amber-500">★</span> {p.rating}
            </div>
          </div>
          <div className="text-sm font-extrabold text-[#0B1F44]">${p.rate}/{t("hr")}</div>
        </div>
      ))}
    </div>
  );
}

function ChatPreview() {
  const { t } = useLanguage();
  const messages = [
    { me: false, text: "Hi! I can come tomorrow at 9am." },
    { me: true, text: "Perfect, see you then." },
    { me: false, text: "I'll bring a new cartridge." },
  ];
  return (
    <div className="grid grid-cols-[1fr_auto] gap-3">
      <div className="space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t("Messages")}</div>
        {messages.map((m, i) => (
          <div
            key={m.text}
            className={`tl-pop max-w-[90%] rounded-2xl px-3 py-1.5 text-[11px] ${
              m.me ? "ml-auto rounded-br-sm bg-[#0B1F44] text-white" : "rounded-bl-sm bg-slate-100 text-slate-700"
            }`}
            style={{ animationDelay: `${0.3 + i * 0.7}s` }}
          >
            {t(m.text)}
          </div>
        ))}
      </div>
      <div className="w-24 rounded-xl border border-slate-200 bg-white p-2">
        <div className="grid grid-cols-7 gap-0.5">
          {Array.from({ length: 28 }, (_, i) => (
            <div
              key={i}
              className={`aspect-square rounded-[3px] ${
                i === 17 ? "tl-pop tl-pulse bg-blue-600" : "bg-slate-100"
              }`}
              style={i === 17 ? { animationDelay: "1.6s" } : undefined}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function TrackPreview() {
  const { t } = useLanguage();
  const stages = ["Pending", "In progress", "Completed"];
  return (
    <div className="space-y-4">
      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{t("Job status")}</div>
      <div className="relative h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="tl-fill absolute inset-y-0 left-0 rounded-full bg-emerald-500" />
      </div>
      <div className="flex justify-between text-[11px] font-semibold text-slate-600">
        {stages.map((s, i) => (
          <span key={s} className="tl-pop" style={{ animationDelay: `${i * 0.8}s` }}>
            {t(s)}
          </span>
        ))}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <div className="text-xs font-bold text-[#0B1F44]">{t("Rate Dana L.")}</div>
        <div className="mt-1 flex gap-1 text-lg">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="tl-star text-slate-200" style={{ animationDelay: `${2.4 + i * 0.15}s` }}>
              ★
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const PREVIEWS = [PostJobPreview, QuotesPreview, ChatPreview, TrackPreview];

export default function WelcomePage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [name, setName] = useState("");
  const [step, setStep] = useState(0);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.user) {
        router.replace("/login");
        return;
      }
      setName((session.user.user_metadata?.full_name || "").split(" ")[0]);
    });
  }, [router]);

  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(id);
  }, [step, paused]);

  async function finish(href: string) {
    setLeaving(true);
    if (supabase) await supabase.auth.updateUser({ data: { welcome_seen: true } });
    router.push(href);
  }

  const Preview = PREVIEWS[step];

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 sm:py-14 space-y-10">
      <div className="text-center space-y-2">
        <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-blue-100 text-[#0B1F44] px-2.5 py-1 rounded-full">
          {t("Welcome to TradeLink")}
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B1F44]">
          {name ? t("You're all set, {name}!", { name }) : t("You're all set!")}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
          {t("TradeLink connects you with verified local pros for repairs and home services. Here's how it works.")}
        </p>
      </div>

      <div className="grid md:grid-cols-[1fr_1.1fr] gap-6 items-center">
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => {
                  setStep(i);
                  setPaused(true);
                }}
                className={`w-full text-left rounded-2xl border p-4 transition ${
                  i === step
                    ? "bg-white border-blue-700 shadow-md ring-1 ring-blue-700"
                    : "bg-white/60 border-slate-200 hover:border-blue-300"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-extrabold ${
                      i === step ? "bg-[#0B1F44] text-white" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#0B1F44]">{t(s.title)}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{t(s.text)}</p>
                  </div>
                </div>
                {i === step && !paused && (
                  <div className="mt-3 h-1 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      key={step}
                      className="tl-progress h-full bg-blue-600"
                      style={{ animationDuration: `${STEP_MS}ms` }}
                    />
                  </div>
                )}
              </button>
            </li>
          ))}
        </ol>

        <div className="rounded-3xl border border-slate-300 bg-white shadow-xl overflow-hidden">
          <div className="flex items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-4 py-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-300" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
            <span className="ml-3 flex-1 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[10px] text-slate-400">
              tradelink.app
            </span>
          </div>
          <div key={step} className="tl-fade bg-[#F3F2EE]/60 p-5 min-h-[260px]">
            <Preview />
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          disabled={leaving}
          onClick={() => finish("/jobs/new")}
          className="w-full sm:w-auto bg-[#0B1F44] text-white font-semibold px-6 py-3 rounded-xl hover:bg-blue-800 transition shadow-sm disabled:opacity-60 text-sm"
        >
          {t("Post my first job")}
        </button>
        <button
          type="button"
          disabled={leaving}
          onClick={() => finish("/dashboard")}
          className="w-full sm:w-auto bg-white border border-slate-300 text-[#0B1F44] font-semibold px-6 py-3 rounded-xl hover:border-blue-400 transition text-sm disabled:opacity-60"
        >
          {t("Go to my dashboard")}
        </button>
      </div>
    </div>
  );
}
