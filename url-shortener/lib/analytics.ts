import { redis, redisPipeline } from "@/lib/redis";
import { supabase } from "@/lib/supabase";

const QUEUE_KEY = "analytics:clicks";

export type ClickEvent = {
  link_id: string;
  referrer: string | null;
  user_agent: string | null;
  device: string;
  country: string | null;
};

export function deviceFromUserAgent(userAgent: string | null) {
  if (!userAgent) return "unknown";
  if (/bot|crawler|spider|slurp/i.test(userAgent)) return "bot";
  if (/ipad|tablet/i.test(userAgent)) return "tablet";
  if (/mobi|android|iphone|ipod/i.test(userAgent)) return "mobile";
  return "desktop";
}

/** Queueing is deliberately outside the redirect path; failed telemetry never delays navigation. */
export async function enqueueClick(event: ClickEvent) {
  await redis(["LPUSH", QUEUE_KEY, JSON.stringify(event)]);
}

export async function flushClickBatch(batchSize = 100) {
  const results = await redisPipeline<string>(
    Array.from({ length: batchSize }, () => ["RPOP", QUEUE_KEY])
  );
  if (!results) return { queued: 0, inserted: 0 };

  const events = results.flatMap((value) => {
    if (!value) return [];
    try {
      return [JSON.parse(value) as ClickEvent];
    } catch {
      return [];
    }
  });
  if (!events.length) return { queued: 0, inserted: 0 };

  const { error } = await supabase.from("clicks").insert(events);
  if (error) throw new Error(`Unable to store analytics: ${error.message}`);
  return { queued: events.length, inserted: events.length };
}
