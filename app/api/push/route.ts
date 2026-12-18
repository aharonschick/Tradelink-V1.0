import { timingSafeEqual } from "crypto";
import webpush from "web-push";
import { supabase } from "@/lib/supabase";
import { notificationPath, notificationText, type NotificationContent } from "@/lib/notificationText";

export const runtime = "nodejs";

type PushSubscriptionRow = { endpoint: string; p256dh: string; auth: string; lang: string | null };
type PushRequest = {
  notification: NotificationContent & { id: string; job_id: string | null };
  subscriptions: PushSubscriptionRow[];
  is_pro: boolean;
};

// Only browser push services; anything else in the table is never contacted.
const PUSH_HOSTS = /(^|\.)(googleapis\.com|google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

function isPushServiceUrl(endpoint: string) {
  try {
    const u = new URL(endpoint);
    return u.protocol === "https:" && PUSH_HOSTS.test(u.hostname);
  } catch {
    return false;
  }
}

function secretMatches(given: string | null, expected: string) {
  const a = Buffer.from(given || "");
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called by the database (pg_net) whenever a notification is created; see send_push_notification() in schema.sql.
export async function POST(req: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !publicKey || !privateKey) {
    return Response.json({ error: "Push is not configured." }, { status: 503 });
  }
  if (!secretMatches(req.headers.get("x-push-secret"), secret)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { notification, subscriptions, is_pro } = (await req.json()) as PushRequest;
  const origin = new URL(req.url).origin;
  // Push services require an https: or mailto: VAPID subject.
  const subject = origin.startsWith("https:") ? origin : "https://tradelink1-murex.vercel.app";
  webpush.setVapidDetails(subject, publicKey, privateKey);
  const url = notificationPath(notification.job_id, is_pro);

  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    (subscriptions || []).filter((s) => isPushServiceUrl(s.endpoint)).map(async (s) => {
      const body = notificationText(notification, s.lang === "es" ? "es" : "en");
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: "TradeLink", body, url, tag: notification.id }),
          { TTL: 60 * 60 * 24 }
        );
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.endpoint);
      }
    })
  );

  if (gone.length > 0 && supabase) {
    await supabase.rpc("prune_push_subscriptions", { p_secret: secret, p_endpoints: gone });
  }
  return Response.json({ sent });
}
