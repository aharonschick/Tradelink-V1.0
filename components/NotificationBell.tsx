"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useLanguage } from "@/lib/i18n";

type NotificationRow = {
  id: string;
  type: string;
  job_id: string | null;
  job_title: string | null;
  actor_name: string | null;
  read_at: string | null;
  created_at: string;
};

const MESSAGES: Record<string, string> = {
  new_quote: "{name} sent a quote for “{job}”",
  new_message: "New message from {name} about “{job}”",
  hired: "You were hired for “{job}”",
  removed: "You're no longer assigned to “{job}”",
  completed: "“{job}” was marked as completed",
  job_updated: "The homeowner updated “{job}”",
  job_cancelled: "The homeowner cancelled “{job}”",
};

const POLL_MS = 30000;

function timeAgo(iso: string, lang: string) {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(seconds, "second");
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(seconds / 3600), "hour");
  return rtf.format(Math.round(seconds / 86400), "day");
}

export default function NotificationBell({ isPro }: { isPro: boolean }) {
  const { t, lang } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    if (!supabase) return;
    const [listRes, countRes] = await Promise.all([
      supabase
        .from("notifications")
        .select("id, type, job_id, job_title, actor_name, read_at, created_at")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null),
    ]);
    if (listRes.data) setItems(listRes.data);
    setUnread(countRes.count ?? 0);
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    const timer = window.setInterval(load, POLL_MS);
    window.addEventListener("focus", load);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, [load]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function markAllRead() {
    if (!supabase) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    setUnread(0);
    await supabase.from("notifications").update({ read_at: now }).is("read_at", null);
  }

  async function openNotification(n: NotificationRow) {
    setOpen(false);
    if (!n.read_at && supabase) {
      const now = new Date().toISOString();
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read_at: now } : x)));
      setUnread((c) => Math.max(0, c - 1));
      await supabase.from("notifications").update({ read_at: now }).eq("id", n.id);
    }
    const path = isPro ? "/workers" : "/dashboard";
    if (!n.job_id) {
      router.push(path);
    } else if (pathname === path) {
      window.location.hash = `job-${n.job_id}`;
    } else {
      router.push(`${path}#job-${n.job_id}`);
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label={t("Notifications")}
        className="relative w-10 h-10 rounded-full border border-slate-300 bg-white text-[#0B1F44] hover:border-blue-400 transition flex items-center justify-center"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 17h5l-1.4-1.4A2 2 0 0118 14.2V11a6 6 0 00-4-5.7V5a2 2 0 10-4 0v.3A6 6 0 006 11v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] bg-white border border-slate-300 rounded-2xl shadow-lg z-30 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
            <p className="text-sm font-bold text-[#0B1F44]">{t("Notifications")}</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs font-semibold text-blue-700 hover:text-[#0B1F44]"
              >
                {t("Mark all as read")}
              </button>
            )}
          </div>
          {items.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-500 text-center">
              {t("You're all caught up. Updates on your jobs will show up here.")}
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className={`w-full text-left px-4 py-3 flex gap-3 hover:bg-blue-50 transition ${
                      n.read_at ? "" : "bg-blue-50/60"
                    }`}
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        n.read_at ? "bg-transparent" : "bg-blue-600"
                      }`}
                    />
                    <span className="flex-1">
                      <span className="block text-xs text-[#0B1F44]">
                        {t(MESSAGES[n.type] || "Update on “{job}”", {
                          name: n.actor_name || t("Someone"),
                          job: n.job_title || t("your job"),
                        })}
                      </span>
                      <span className="block text-[11px] text-slate-500 mt-0.5">
                        {timeAgo(n.created_at, lang)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
