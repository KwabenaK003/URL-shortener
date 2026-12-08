import { NextResponse } from "next/server";
import { flushClickBatch } from "@/lib/analytics";

async function flush(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    return NextResponse.json(await flushClickBatch());
  } catch (error) {
    console.error("Click batch flush failed", error);
    return new NextResponse("Unable to flush analytics", { status: 503 });
  }
}

export const GET = flush;
export const POST = flush;
