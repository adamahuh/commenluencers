// No accounts: a random secret key and a nickname, kept in this browser. Only the key's hash reaches the database.
const KEY = "cl_key";
const NICK = "cl_nick";
let cached = null;

export function visitorKey() {
  if (cached) return cached;
  try {
    cached = localStorage.getItem(KEY);
  } catch {
    cached = null;
  }
  if (!cached || cached.length < 32) {
    const a = new Uint8Array(32);
    crypto.getRandomValues(a);
    cached = [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
    try {
      localStorage.setItem(KEY, cached);
    } catch {
      /* private mode: key lives for this page only */
    }
  }
  return cached;
}

export function getNick() {
  try {
    return localStorage.getItem(NICK) || "";
  } catch {
    return "";
  }
}

export function setNick(n) {
  try {
    localStorage.setItem(NICK, n);
  } catch {
    /* ignore */
  }
}
