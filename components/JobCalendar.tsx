"use client";

import { useMemo, useState } from "react";
import { parseISODate, toISODate } from "@/lib/jobSchedule";
import { dateLocale, useLanguage } from "@/lib/i18n";

type CalendarJob = {
  id: string;
  title: string;
  status: string;
  scheduled_date?: string | null;
  preferred_time?: string;
};

const MAX_CHIPS_PER_DAY = 2;

function chipColor(status: string) {
  if (status === "completed") return "bg-slate-100 text-slate-500 border-slate-200";
  if (status === "in_progress") return "bg-emerald-50 text-emerald-800 border-emerald-200";
  return "bg-blue-50 text-blue-800 border-blue-200";
}

function firstOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default function JobCalendar({
  jobs,
  title = "Calendar",
  emptyText = "No scheduled jobs yet.",
  onDayClick,
  onJobClick,
}: {
  jobs: CalendarJob[];
  title?: string;
  emptyText?: string;
  onDayClick?: (isoDate: string) => void;
  onJobClick?: (jobId: string) => void;
}) {
  const { t, lang } = useLanguage();
  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) =>
        new Date(2024, 0, 7 + i).toLocaleDateString(dateLocale(lang), { weekday: "short" })
      ),
    [lang]
  );
  const [month, setMonth] = useState(() => {
    const upcoming = jobs
      .map((j) => j.scheduled_date)
      .filter((d): d is string => !!d && d >= toISODate(new Date()))
      .sort()[0];
    return firstOfMonth(upcoming ? parseISODate(upcoming) : new Date());
  });

  const jobsByDay = useMemo(() => {
    const map = new Map<string, CalendarJob[]>();
    jobs.forEach((job) => {
      if (!job.scheduled_date) return;
      map.set(job.scheduled_date, [...(map.get(job.scheduled_date) || []), job]);
    });
    return map;
  }, [jobs]);

  const todayKey = toISODate(new Date());
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [
    ...Array.from({ length: month.getDay() }, () => null),
    ...Array.from(
      { length: daysInMonth },
      (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1)
    ),
  ];

  function shiftMonth(delta: number) {
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  function scrollToJob(jobId: string) {
    onJobClick?.(jobId);
    document.getElementById(`job-${jobId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <section className="bg-white border border-slate-300 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#0B1F44]">{t(title)}</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label={t("Previous month")}
            className="px-2.5 py-1 rounded-lg border border-slate-300 text-sm text-[#0B1F44] hover:border-blue-500"
          >
            {t("←")}
          </button>
          <span className="min-w-[9rem] text-center text-sm font-semibold text-[#0B1F44]">
            {month.toLocaleDateString(dateLocale(lang), { month: "long", year: "numeric" })}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label={t("Next month")}
            className="px-2.5 py-1 rounded-lg border border-slate-300 text-sm text-[#0B1F44] hover:border-blue-500"
          >
            {t("→")}
          </button>
          <button
            type="button"
            onClick={() => setMonth(firstOfMonth(new Date()))}
            className="ml-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold text-blue-700 hover:border-blue-500"
          >
            {t("Today")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {weekdays.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((date, i) => {
          if (!date) return <div key={`blank-${i}`} />;
          const key = toISODate(date);
          const dayJobs = jobsByDay.get(key) || [];
          const isToday = key === todayKey;
          const clickable = !!onDayClick && key >= todayKey;
          return (
            <div
              key={key}
              role={clickable ? "button" : undefined}
              tabIndex={clickable ? 0 : undefined}
              title={clickable ? t("Post a job on this day") : undefined}
              onClick={clickable ? () => onDayClick(key) : undefined}
              onKeyDown={
                clickable
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onDayClick(key);
                      }
                    }
                  : undefined
              }
              className={`group min-h-[4.5rem] rounded-lg border p-1 text-left ${
                isToday ? "border-blue-500 bg-blue-50/40" : "border-slate-200"
              } ${clickable ? "cursor-pointer hover:border-blue-400 hover:bg-blue-50/60" : ""} ${
                onDayClick && !clickable ? "bg-slate-50/60" : ""
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-[11px] font-semibold ${isToday ? "text-blue-700" : "text-slate-500"}`}>
                  {date.getDate()}
                </span>
                {clickable && (
                  <span className="text-[11px] font-bold text-blue-600 opacity-0 group-hover:opacity-100">
                    +
                  </span>
                )}
              </div>
              <div className="space-y-0.5 mt-0.5">
                {dayJobs.slice(0, MAX_CHIPS_PER_DAY).map((job) => (
                  <button
                    key={job.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      scrollToJob(job.id);
                    }}
                    title={`${job.title}${job.preferred_time ? ` — ${job.preferred_time}` : ""}`}
                    className={`block w-full truncate rounded border px-1 py-0.5 text-[10px] font-semibold ${chipColor(job.status)}`}
                  >
                    {job.title}
                  </button>
                ))}
                {dayJobs.length > MAX_CHIPS_PER_DAY && (
                  <div className="text-[10px] text-slate-500 px-1">
                    +{dayJobs.length - MAX_CHIPS_PER_DAY}{" "}{t("more")}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {jobsByDay.size === 0 && <p className="text-xs text-slate-500">{t(emptyText)}</p>}
    </section>
  );
}
