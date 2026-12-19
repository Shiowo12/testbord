import { createClient } from "npm:@supabase/supabase-js@2";
import { buildIcs } from "./ics.js";

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "GET" && req.method !== "HEAD") return text("Niet toegestaan", 405);

  const token = new URL(req.url).searchParams.get("token") ?? "";
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const feed = await admin.from("calendar_feed").select("token").eq("id", 1).single();
  if (feed.error || token.length < 32 || !safeEqual(token, feed.data.token)) {
    return text("Niet gevonden", 404);
  }

  const ev = await admin
    .from("events")
    .select("id,title,notes,date,start_time,end_time,repeat,updated_at")
    .order("date", { ascending: true })
    .limit(2000);
  if (ev.error) return text("Er ging iets mis", 500);

  return new Response(buildIcs(ev.data ?? []), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "no-cache",
      "content-disposition": 'inline; filename="huishoudbord.ics"',
    },
  });
});
