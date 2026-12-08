import { NextResponse } from "next/server";
import { z } from "zod";
import { customAlphabet } from "nanoid";
import { invalidateLink } from "@/lib/links";
import { limitLinkCreation } from "@/lib/rate-limit";
import { supabase } from "@/lib/supabase";
import { validateDestination } from "@/lib/url-safety";

const gen = customAlphabet(
  "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  7
);
const reservedCodes = new Set(["api", "favicon.ico", "robots.txt", "sitemap.xml"]);

const schema = z.object({
  url: z.string().trim().min(1).max(2_048),
  alias: z.string().regex(/^[a-zA-Z0-9_-]{3,32}$/).optional(),
  expiresAt: z.string().datetime({ offset: true }).optional(),
});

function requestIp(req: Request) {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: Request) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { url, alias, expiresAt } = parsed.data;
  const origin = new URL(req.url).origin;
  const appHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ?? new URL(origin).hostname;
  const destinationError = validateDestination(url, appHost.replace(/:\d+$/, ""));
  if (destinationError) return NextResponse.json({ error: destinationError }, { status: 400 });
  if (expiresAt && new Date(expiresAt).getTime() <= Date.now()) {
    return NextResponse.json({ error: "Expiry must be in the future" }, { status: 400 });
  }
  if (alias && reservedCodes.has(alias.toLowerCase())) {
    return NextResponse.json({ error: "That alias is reserved" }, { status: 400 });
  }

  let rateLimit;
  try {
    rateLimit = await limitLinkCreation(requestIp(req));
  } catch (error) {
    console.error("Rate limit unavailable", error);
    return NextResponse.json({ error: "Service temporarily unavailable" }, { status: 503 });
  }
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many links created. Try again shortly." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil(rateLimit.retryAfterMs / 1000))) } }
    );
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = alias ?? gen();
    if (reservedCodes.has(code.toLowerCase())) continue;
    const { error } = await supabase
      .from("links")
      .insert({ code, target_url: url, expires_at: expiresAt ?? null });

    if (!error) {
      // Remove a possibly stale value if this code was deleted and later reused.
      void invalidateLink(code).catch((cacheError) => console.error("Cache invalidation failed", cacheError));
      return NextResponse.json({ code, shortUrl: `${origin}/${code}` }, { status: 201 });
    }
    if (error.code !== "23505") {
      console.error("Link insert failed", {
        code: error.code,
        message: error.message,
        details: error.details,
        hint: error.hint,
      });
      return NextResponse.json({ error: "Database error" }, { status: 500 });
    }
    if (alias) {
      return NextResponse.json({ error: "Alias already taken" }, { status: 409 });
    }
  }

  return NextResponse.json({ error: "Couldn't generate a unique code" }, { status: 500 });
}
