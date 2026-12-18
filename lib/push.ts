import { supabase } from "@/lib/supabase";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

export function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export function isInstalledApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupported() {
  return (
    Boolean(VAPID_PUBLIC_KEY) &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function keyToBytes(base64: string) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

export async function currentPushSubscription() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return (await reg?.pushManager.getSubscription()) || null;
}

/** True only if this device's subscription is saved for the signed-in account. */
export async function pushEnabledForUser() {
  const sub = await currentPushSubscription();
  if (!sub || !supabase) return false;
  const { data } = await supabase
    .from("push_subscriptions")
    .select("endpoint")
    .eq("endpoint", sub.endpoint)
    .maybeSingle();
  return Boolean(data);
}

async function saveSubscription(sub: PushSubscription, lang: string) {
  if (!supabase) return "Supabase is not configured.";
  const json = sub.toJSON();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh,
    p_auth: json.keys?.auth,
    p_lang: lang,
  });
  return error?.message || null;
}

/** Asks for permission and links this device to the signed-in user. Returns an error message or null. */
export async function enablePush(lang: string): Promise<string | null> {
  if (!pushSupported()) return "This browser doesn't support alerts.";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "Alerts are blocked. Allow notifications for this site in your browser settings.";
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ||
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(VAPID_PUBLIC_KEY) }));
  return saveSubscription(sub, lang);
}

/** Keeps alert language in sync with the language chosen on this device. */
export async function updatePushLanguage(lang: string) {
  const sub = await currentPushSubscription();
  if (sub) await saveSubscription(sub, lang);
}

/** Stops alerts on this device (also used on sign-out so the next user doesn't get them). */
export async function disablePush() {
  const reg = pushSupported() ? await navigator.serviceWorker.getRegistration() : undefined;
  (await reg?.getNotifications().catch(() => []))?.forEach((n) => n.close());
  const sub = (await reg?.pushManager.getSubscription()) || null;
  if (!sub) return;
  if (supabase) await supabase.rpc("delete_push_subscription", { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}
