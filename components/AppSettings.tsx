"use client";

import { useEffect, useState } from "react";
import { INSTALL_PROMPT_EVENT } from "@/components/AppRuntime";
import { useLanguage } from "@/lib/i18n";
import {
  currentPushSubscription,
  disablePush,
  enablePush,
  isInstalledApp,
  isIos,
  pushSupported,
  updatePushLanguage,
} from "@/lib/push";

type Env = { installed: boolean; ios: boolean; push: boolean };

export default function AppSettings() {
  const { t, lang } = useLanguage();
  const [env, setEnv] = useState<Env | null>(null);
  const [canPrompt, setCanPrompt] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setEnv({ installed: isInstalledApp(), ios: isIos(), push: pushSupported() });
    const sync = () => setCanPrompt(Boolean(window.tradelinkInstallPrompt));
    sync();
    window.addEventListener(INSTALL_PROMPT_EVENT, sync);
    currentPushSubscription()
      .then((s) => setSubscribed(Boolean(s)))
      .catch(() => {});
    return () => window.removeEventListener(INSTALL_PROMPT_EVENT, sync);
  }, []);

  useEffect(() => {
    if (subscribed) updatePushLanguage(lang).catch(() => {});
  }, [lang, subscribed]);

  async function install() {
    const prompt = window.tradelinkInstallPrompt;
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    window.tradelinkInstallPrompt = null;
    setCanPrompt(false);
    if (outcome === "accepted") setEnv((e) => (e ? { ...e, installed: true } : e));
  }

  async function toggleAlerts() {
    setBusy(true);
    setMessage(null);
    if (subscribed) {
      await disablePush().catch(() => {});
      setSubscribed(false);
      setMessage(t("Alerts are off on this device."));
    } else {
      const error = await enablePush(lang).catch((e: Error) => e.message);
      if (error) setMessage(t(error));
      else {
        setSubscribed(true);
        setMessage(t("Alerts are on. You'll get a notification on this device when something happens on your jobs."));
      }
    }
    setBusy(false);
  }

  if (!env) return null;

  return (
    <section id="app" className="bg-white border border-slate-300 rounded-3xl p-6 sm:p-8 shadow-sm space-y-5 scroll-mt-24">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-[#0B1F44]">{t("TradeLink App")}</h2>
        <p className="text-xs text-slate-600">
          {t("Install TradeLink on your phone or computer to open it like an app, straight from your home screen.")}
        </p>
      </div>

      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" className="w-12 h-12 rounded-xl shrink-0" />
        <div className="space-y-2 text-sm">
          {env.installed ? (
            <p className="font-semibold text-emerald-700">{t("TradeLink is installed on this device.")}</p>
          ) : canPrompt ? (
            <button
              type="button"
              onClick={install}
              className="bg-[#0B1F44] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-800 transition"
            >
              {t("Install app")}
            </button>
          ) : env.ios ? (
            <ol className="list-decimal pl-4 space-y-1 text-slate-700">
              <li>{t("Open this site in Safari.")}</li>
              <li>{t("Tap the Share button (the square with an arrow).")}</li>
              <li>{t("Choose “Add to Home Screen”, then tap Add.")}</li>
            </ol>
          ) : (
            <p className="text-slate-700">
              {t("Open your browser menu and choose “Install app” or “Add to Home screen”.")}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-slate-200 pt-4 space-y-2">
        <h3 className="text-sm font-bold text-[#0B1F44]">{t("Phone alerts")}</h3>
        <p className="text-xs text-slate-600">
          {t("Get a notification for new quotes, messages and job updates, even when TradeLink is closed.")}
        </p>
        {env.push ? (
          <button
            type="button"
            onClick={toggleAlerts}
            disabled={busy}
            aria-pressed={subscribed}
            className={`text-sm font-semibold px-5 py-2.5 rounded-xl transition disabled:opacity-50 ${
              subscribed
                ? "bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
                : "bg-blue-700 text-white hover:bg-blue-800"
            }`}
          >
            {busy ? t("Saving...") : subscribed ? t("Turn off alerts") : t("Turn on alerts")}
          </button>
        ) : (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {env.ios && !env.installed
              ? t("On iPhone, install the app first (steps above), then open it and turn on alerts here.")
              : t("This browser doesn't support alerts.")}
          </p>
        )}
        {message && <p className="text-xs text-slate-700">{message}</p>}
      </div>
    </section>
  );
}
