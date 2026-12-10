import { SUPABASE_URL, SUPABASE_KEY } from "./config.js";

const headers = { apikey: SUPABASE_KEY, "Content-Type": "application/json" };

export async function get(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers });
  if (!res.ok) throw new Error(`GET ${path} failed: ${res.status}`);
  return res.json();
}

// Calls a database function. Throws an Error whose message is the server's human-readable message.
export async function rpc(name, body = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, { method: "POST", headers, body: JSON.stringify(body) });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error((data && data.message) || `Something broke (${res.status}). Try again.`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Fire-and-forget insert (used for logo clicks). Never throws.
export async function post(table, row) {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify(row),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}
