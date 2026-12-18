"use client";

import { useEffect, useState } from "react";
import { signPhotoUrls } from "@/lib/photos";

export default function ChatImage({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    signPhotoUrls([path]).then((u) => {
      if (live) setUrl(u[path] || null);
    });
    return () => {
      live = false;
    };
  }, [path]);

  if (!url) return <div className="w-40 h-28 rounded-xl bg-black/10 animate-pulse" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="" className="max-w-[220px] max-h-60 rounded-xl object-cover" />
    </a>
  );
}
