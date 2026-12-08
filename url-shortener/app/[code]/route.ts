import { NextResponse, after, type NextRequest } from "next/server";
import { deviceFromUserAgent, enqueueClick } from "@/lib/analytics";
import { cacheLink, getCachedLink, type CachedLink } from "@/lib/links";
import { supabase } from "@/lib/supabase";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  let link: CachedLink | null = null;

  try {
    link = await getCachedLink(code);
  } catch (error) {
    // Cache outages must degrade to a database lookup, never to a broken redirect.
    console.error("Link cache lookup failed", error);
  }

  if (!link) {
    const { data, error } = await supabase
      .from("links")
      .select("id, target_url, expires_at")
      .eq("code", code)
      .maybeSingle();
    if (error) {
      console.error("Link lookup failed", error);
      return new NextResponse("Service unavailable", { status: 503 });
    }
    if (data) {
      link = { id: data.id, targetUrl: data.target_url, expiresAt: data.expires_at };
      void cacheLink(code, link).catch((cacheError) => console.error("Link cache write failed", cacheError));
    }
  }

  if (!link) return new NextResponse("Not found", { status: 404 });
  if (link.expiresAt && new Date(link.expiresAt) <= new Date()) {
    return new NextResponse("This link has expired", { status: 410 });
  }

  const userAgent = req.headers.get("user-agent");
  after(async () => {
    // Best-effort queueing happens after the 302 has been sent. The scheduled worker inserts batches.
    await enqueueClick({
      link_id: link.id,
      referrer: req.headers.get("referer"),
      user_agent: userAgent,
      device: deviceFromUserAgent(userAgent),
      country:
        req.headers.get("x-vercel-ip-country") ?? req.headers.get("cf-ipcountry"),
    }).catch((error) => console.error("Click queue failed", error));
  });

  return NextResponse.redirect(link.targetUrl, 302);
}
