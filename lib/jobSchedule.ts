import { dateLocale, translate, type Lang } from "@/lib/i18n";

export const TIME_WINDOWS = [
  "Morning (8am–12pm)",
  "Afternoon (12pm–4pm)",
  "Evening (4pm–8pm)",
  "Flexible / Any time",
];

export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

// Parses "YYYY-MM-DD" as a local date (new Date("YYYY-MM-DD") would be UTC).
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function formatScheduledDate(value?: string | null, lang: Lang = "en"): string {
  if (!value) return translate(lang, "No date set");
  return parseISODate(value).toLocaleDateString(dateLocale(lang), {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
