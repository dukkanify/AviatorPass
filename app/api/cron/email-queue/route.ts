import { NextResponse } from "next/server";

import { isCronAuthorized } from "@/lib/ops/cron-auth";
import { processEmailQueue } from "@/services/email/queue";
import { logEmailEvent } from "@/services/email/email-log";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isCronAuthorized(request)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const result = await processEmailQueue(15);
  const { upgradeUpcomingPlaceholderMeetings } = await import("@/services/zoom/live-upgrade");
  const zoom = await upgradeUpcomingPlaceholderMeetings().catch((error) => {
    console.error("[cron] upcoming Zoom upgrade failed", error);
    return { upgraded: 0, failed: 1 };
  });
  logEmailEvent("webhook_trigger", { source: "cron.email-queue", ...result, zoom });
  return NextResponse.json({ success: true, data: { ...result, zoom }, error: null });
}

export async function POST(request: Request) {
  return GET(request);
}
