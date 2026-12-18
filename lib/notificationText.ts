import { translate, type Lang } from "@/lib/translate";

const MESSAGES: Record<string, string> = {
  new_quote: "{name} sent a quote for “{job}”",
  new_message: "New message from {name} about “{job}”",
  hired: "You were hired for “{job}”",
  removed: "You're no longer assigned to “{job}”",
  completed: "“{job}” was marked as completed",
  job_updated: "The homeowner updated “{job}”",
  job_cancelled: "The homeowner cancelled “{job}”",
};

export type NotificationContent = {
  type: string;
  job_title: string | null;
  actor_name: string | null;
};

export function notificationText(n: NotificationContent, lang: Lang): string {
  return translate(lang, MESSAGES[n.type] || "Update on “{job}”", {
    name: n.actor_name || translate(lang, "Someone"),
    job: n.job_title || translate(lang, "your job"),
  });
}

/** Where a notification leads: the job card on the homeowner dashboard or the pro portal. */
export function notificationPath(jobId: string | null, isPro: boolean): string {
  const path = isPro ? "/workers" : "/dashboard";
  return jobId ? `${path}#job-${jobId}` : path;
}
