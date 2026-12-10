export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const COLORS = ["#d4ff2a", "#ff3d8b", "#5ee1ff", "#ffb020", "#9b8cff", "#4dff9d"];

// Avatar generated from the handle: initial on a coloured block. No uploads in v1.
export function avatar(handle) {
  let h = 0;
  for (const ch of handle) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const letter = esc((handle.replace(/^demo_/, "")[0] || "?").toUpperCase());
  return `<div class="av" style="background:${COLORS[h % COLORS.length]}" aria-hidden="true">${letter}</div>`;
}
