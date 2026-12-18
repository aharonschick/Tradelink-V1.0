"use client";

import { useEffect } from "react";

export type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

declare global {
  interface Window {
    tradelinkInstallPrompt?: InstallPromptEvent | null;
  }
}

export const INSTALL_PROMPT_EVENT = "tradelink-install-prompt";

/** Registers the service worker and keeps the browser's install prompt for the "Install app" button. */
export default function AppRuntime() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    function onPrompt(e: Event) {
      e.preventDefault();
      window.tradelinkInstallPrompt = e as InstallPromptEvent;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    }
    function onInstalled() {
      window.tradelinkInstallPrompt = null;
      window.dispatchEvent(new Event(INSTALL_PROMPT_EVENT));
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}
