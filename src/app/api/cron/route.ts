import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { createRecurring, sendReminders, syncAll } from "@/lib/jobs/daily";
import { getAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Vercel Cron lo llama a diario. Es idempotente: se puede llamar más a menudo (ver README). */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new Response("No autorizado", { status: 401 });
  const started = Date.now();
  const admin = getAdminClient();
  const attempt = async (job: () => Promise<number>) => {
    try {
      return await job();
    } catch (error) {
      // Que falle una parte no impide las demás.
      console.error("[cron]", error);
      return "error" as const;
    }
  };
  const recurring = await attempt(() => createRecurring(admin));
  const reminders = await attempt(() => sendReminders(admin));
  const calendars = await attempt(() => syncAll(admin, started + 50_000));
  const failed = [recurring, reminders, calendars].includes("error");
  return Response.json({ recurring, reminders, calendars }, { status: failed ? 500 : 200 });
}
