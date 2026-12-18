"use client";

import { useEffect, useState } from "react";
import { signPhotoUrls } from "@/lib/photos";
import { useLanguage } from "@/lib/i18n";

export default function JobPhotos({
  paths,
  size = "md",
  onRemove,
  className = "flex flex-wrap gap-2",
}: {
  paths: string[];
  size?: "sm" | "md";
  onRemove?: (path: string) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [viewing, setViewing] = useState<string | null>(null);
  const key = paths.join("|");

  useEffect(() => {
    if (paths.length === 0) return;
    let live = true;
    signPhotoUrls(paths).then((u) => {
      if (live) setUrls(u);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (!viewing) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setViewing(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewing]);

  if (paths.length === 0) return null;
  const box = size === "sm" ? "w-16 h-16" : "w-24 h-24";

  return (
    <>
      <div className={className}>
        {paths.map((path) => (
          <div key={path} className={`relative ${box} shrink-0`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (urls[path]) setViewing(urls[path]);
              }}
              className={`${box} rounded-xl overflow-hidden border border-slate-200 bg-slate-100 block`}
              aria-label={t("View photo")}
            >
              {urls[path] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={urls[path]} alt="" className="w-full h-full object-cover" />
              )}
            </button>
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(path)}
                aria-label={t("Remove photo")}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#0B1F44] text-white text-xs leading-none flex items-center justify-center shadow"
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>

      {viewing && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setViewing(null);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={viewing} alt="" className="max-h-[90vh] max-w-[90vw] rounded-xl shadow-2xl" />
        </div>
      )}
    </>
  );
}
