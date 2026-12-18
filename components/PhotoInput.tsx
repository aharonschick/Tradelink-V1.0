"use client";

import { useEffect, useMemo, useState } from "react";
import JobPhotos from "@/components/JobPhotos";
import { MAX_JOB_PHOTOS, photoProblem } from "@/lib/photos";
import { useLanguage } from "@/lib/i18n";

export default function PhotoInput({
  existing = [],
  onRemoveExisting,
  files,
  onFilesChange,
  labelClassName = "block text-sm font-semibold text-[#0B1F44] mb-1",
}: {
  existing?: string[];
  onRemoveExisting?: (path: string) => void;
  files: File[];
  onFilesChange: (files: File[]) => void;
  labelClassName?: string;
}) {
  const { t } = useLanguage();
  const [error, setError] = useState("");
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const total = existing.length + files.length;

  function handlePick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    const problem = picked.map(photoProblem).find(Boolean);
    const ok = picked.filter((f) => !photoProblem(f)).slice(0, Math.max(0, MAX_JOB_PHOTOS - total));
    setError(
      problem
        ? t(problem)
        : ok.length < picked.length
          ? t("You can add up to {count} photos.", { count: MAX_JOB_PHOTOS })
          : ""
    );
    if (ok.length) onFilesChange([...files, ...ok]);
  }

  return (
    <div>
      <p className={labelClassName}>{t("Photos (optional)")}</p>
      <div className="flex flex-wrap gap-2">
        <JobPhotos paths={existing} onRemove={onRemoveExisting} className="contents" />
        {previews.map((url, i) => (
          <div key={url} className="relative w-24 h-24 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt="" className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
            <button
              type="button"
              onClick={() => onFilesChange(files.filter((_, j) => j !== i))}
              aria-label={t("Remove photo")}
              className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#0B1F44] text-white text-xs leading-none flex items-center justify-center shadow"
            >
              ×
            </button>
          </div>
        ))}
        {total < MAX_JOB_PHOTOS && (
          <label className="w-24 h-24 shrink-0 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500 text-slate-500 hover:text-blue-700 flex flex-col items-center justify-center gap-1 cursor-pointer transition">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.9a2 2 0 001.7-.9l.8-1.2A2 2 0 0110.1 4h3.8a2 2 0 011.7.9l.8 1.2a2 2 0 001.7.9H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <span className="text-[11px] font-semibold">{t("Add photos")}</span>
            <input type="file" accept="image/*" multiple className="sr-only" onChange={handlePick} />
          </label>
        )}
      </div>
      <p className="text-[11px] text-slate-500 mt-1">
        {t("Photos help pros understand the problem and quote accurately.")}
      </p>
      {error && <p className="text-[11px] text-red-700 mt-1">{error}</p>}
    </div>
  );
}
