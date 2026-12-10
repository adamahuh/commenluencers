import { SAY_HI_EMAIL } from "./config.js";
import { post } from "./api.js";
import { quietestItemId } from "./items.js";
import { toast } from "./toast.js";
import { wall } from "./views/wall.js";
import { itemView } from "./views/item.js";
import { soon } from "./views/soon.js";

const app = document.getElementById("app");
const ANCHORS = new Set(["wall", "aura"]); // in-page anchors on the home view, not routes
let current = null;

async function render() {
  const raw = location.hash.replace(/^#/, "");
  if (ANCHORS.has(raw) && current && current.path === "") return; // let the browser scroll

  if (current) current.ac.abort();
  const ac = new AbortController();
  const path = raw.startsWith("/i/") ? "/i/" : ["/live", "/void", "/join"].includes(raw) ? raw : "";
  current = { path, ac };

  document.querySelectorAll("[data-nav]").forEach((a) =>
    a.dataset.nav === path ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")
  );
  if (!ANCHORS.has(raw)) window.scrollTo(0, 0);

  if (path === "/i/") return itemView(app, decodeURIComponent(raw.slice(3)), ac.signal);
  if (path === "/live") return soon(app, { tag: "Live room", title: "Doors open soon.", line: "The big-screen room is next. Hold your hot takes.", pink: true });
  if (path === "/void" || path === "/join") {
    app.innerHTML = `<div class="wrap"><p class="tag pad">Finding the quietest thread…</p></div>`;
    try {
      const id = await quietestItemId();
      if (!ac.signal.aborted && id) location.replace(`#/i/${id}`);
    } catch {
      if (!ac.signal.aborted) app.innerHTML = `<div class="wrap"><div class="err pad">Couldn't find one. Refresh and try again.</div></div>`;
    }
    return;
  }
  await wall(app, ac.signal);
  if (ANCHORS.has(raw)) document.getElementById(raw)?.scrollIntoView();
}

// Logo strip: log the tap, and give the Supabase one a wink. Navigation itself is a normal link.
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-logo]");
  if (!a) return;
  post("logo_clicks", { logo: a.dataset.logo });
  if (a.dataset.logo === "supabase") toast("Psst. This one goes to @cognoscene.");
});

// "Say hi": email draft with the question pre-filled, once an address is set in config.js.
if (SAY_HI_EMAIL) {
  const hi = document.getElementById("say-hi");
  hi.href = `mailto:${SAY_HI_EMAIL}?subject=${encodeURIComponent("Hello from Build Day")}&body=${encodeURIComponent("What's your start-up?\n\n")}`;
  hi.removeAttribute("target");
  hi.removeAttribute("data-logo");
}

window.addEventListener("hashchange", render);
render();
