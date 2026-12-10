import { get, rpc } from "./api.js";

const FIELDS = "id,kind,title,blurb,provider,media_id,sensitivity,sort";

// Balance: one list that alternates video, question, video, question…
export function interleave(items) {
  const v = items.filter((i) => i.kind === "video");
  const q = items.filter((i) => i.kind === "question");
  const out = [];
  for (let i = 0; i < Math.max(v.length, q.length); i++) {
    if (v[i]) out.push(v[i]);
    if (q[i]) out.push(q[i]);
  }
  return out;
}

export async function loadItems() {
  return interleave(await get(`items?select=${FIELDS}&order=sort`));
}

export const kindTag = (it) => (it.kind === "video" ? "▶ video" : "? question");

// "Feed the void": the item with the fewest comments (first in the balanced order on ties).
export async function quietestItemId() {
  const [items, spots] = await Promise.all([loadItems(), rpc("spotlights")]);
  const counts = new Map(spots.map((s) => [s.item_id, s.comments]));
  let best = null;
  for (const it of items) {
    const n = counts.get(it.id) ?? 0;
    if (best === null || n < best.n) best = { id: it.id, n };
  }
  return best && best.id;
}

export function embedUrl(it) {
  if (it.provider === "youtube") return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(it.media_id)}?autoplay=1&playsinline=1&rel=0`;
  if (it.provider === "tiktok") return `https://www.tiktok.com/embed/v2/${encodeURIComponent(it.media_id)}`;
  return "";
}

export function thumbUrl(it) {
  return it.provider === "youtube" ? `https://i.ytimg.com/vi/${encodeURIComponent(it.media_id)}/hqdefault.jpg` : "";
}
