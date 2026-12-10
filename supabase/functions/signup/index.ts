// signup: creates an already-confirmed account from a handle + password (no email).
// verify_jwt is off because visitors are signed out; the function validates input and rate-limits itself.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

const HANDLE = /^[a-z0-9_]{3,20}$/;
const RESERVED = new Set([
  "admin", "root", "support", "supabase", "vercel", "cognoscene",
  "commenluencers", "commenluencer", "system", "moderator", "mod", "staff", "official",
]);
// Venue wifi shares one IP, so this is generous. It only stops runaway scripts.
const MAX_SIGNUPS_PER_IP_PER_HOUR = 100;

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "bad_json", message: "Send JSON." });
  }

  const handle = String(body?.handle ?? "").trim().toLowerCase();
  const password = String(body?.password ?? "");
  const displayName = String(body?.display_name ?? "").trim().slice(0, 40);

  if (!HANDLE.test(handle)) {
    return json(422, {
      error: "invalid_handle",
      message: "Handles are 3 to 20 characters: letters, numbers and underscores.",
    });
  }
  if (RESERVED.has(handle)) {
    return json(422, { error: "reserved_handle", message: "That handle is reserved. Pick another." });
  }
  if (password.length < 8 || password.length > 72) {
    return json(422, { error: "invalid_password", message: "Passwords are 8 to 72 characters." });
  }
  if (password.toLowerCase() === handle) {
    return json(422, { error: "invalid_password", message: "Your password can't be your handle." });
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  // Rate limit by hashed IP (the raw IP is never stored).
  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const ipHash = await sha256Hex(ip);
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await admin
    .from("signup_log")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_SIGNUPS_PER_IP_PER_HOUR) {
    return json(429, { error: "rate_limited", message: "Too many sign-ups from here. Try again in a bit." });
  }
  await admin.from("signup_log").insert({ ip_hash: ipHash });

  const { data: existing } = await admin.from("profiles").select("id").eq("handle", handle).maybeSingle();
  if (existing) {
    return json(409, { error: "handle_taken", message: "That handle is taken. Pick another." });
  }

  // The email is synthetic and never mailed (.invalid is reserved and can't receive mail).
  const email = `${handle}@users.commenluencers.invalid`;
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { handle, display_name: displayName || null },
  });

  if (error) {
    const msg = (error.message ?? "").toLowerCase();
    if (msg.includes("already") || msg.includes("duplicate") || msg.includes("database error")) {
      return json(409, { error: "handle_taken", message: "That handle is taken. Pick another." });
    }
    console.error("createUser failed", error.message);
    return json(500, { error: "signup_failed", message: "Couldn't create the account. Try again." });
  }

  return json(200, { ok: true, email });
});
