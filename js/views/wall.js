import { rpc } from "../api.js";
import { COPY } from "../copy.js";
import { loadItems, kindTag } from "../items.js";
import { visitorKey } from "../visitor.js";
import { esc, avatar } from "../util.js";

const REFRESH_MS = 20000;

export async function wall(app, signal) {
  app.innerHTML = `
    <section class="hero"><div class="wrap">
      <div class="tag">Build Day · Live now · no sign-up</div>
      <h1>The comment section<br>is the <span>main stage.</span></h1>
      <p class="sub">Weird videos. Unhinged questions. Drop the best comment, farm aura, and the room crowns the top commenluencer.</p>
      <div class="cta"><a class="btn" href="#/void">Feed the void 💀</a><a class="btn alt" href="#aura">Aura leaderboard</a></div>
    </div></section>
    <div class="wrap" id="wall">
      <div class="bar"><h2>The Spotlight Wall</h2><span class="chip" id="me"></span></div>
      <div class="grid" id="grid" aria-live="polite"><div class="card empty"><span class="tag">Loading the wall…</span></div></div>
      <div class="bar" id="aura"><h2>${COPY.auraTitle}</h2><span class="tag">🔥 from others + 5 per spotlight</span></div>
      <div class="two"><ol id="top"></ol><aside class="funny" id="funny"></aside></div>
    </div>`;

  const grid = app.querySelector("#grid");
  const top = app.querySelector("#top");
  const funny = app.querySelector("#funny");
  const me = app.querySelector("#me");

  async function load() {
    try {
      const [items, spots, board, cooked, mine] = await Promise.all([
        loadItems(),
        rpc("spotlights"),
        rpc("leaderboard", { p_limit: 10 }),
        rpc("most_cooked", { p_limit: 1 }),
        rpc("my_aura", { p_key: visitorKey() }),
      ]);
      if (signal.aborted) return;
      paint(items, spots, board, cooked, mine);
    } catch {
      if (!signal.aborted) grid.innerHTML = `<div class="err">Couldn't load the wall. Refresh and try again.</div>`;
    }
  }

  function paint(items, spots, board, cooked, mine) {
    const byItem = new Map(spots.map((s) => [s.item_id, s]));
    const minCount = Math.min(...items.map((it) => byItem.get(it.id)?.comments ?? 0));

    grid.innerHTML = items
      .map((it) => {
        const s = byItem.get(it.id) || { comments: 0 };
        const dead = s.comments === minCount;
        const head = `<div class="plat"><span class="tag">${kindTag(it)}</span><span class="tag">${dead ? `<span class="dead">${COPY.deadChat}</span>` : `${s.comments} comment${s.comments === 1 ? "" : "s"}`}</span></div>
          <div class="ititle">${esc(it.title)}</div>`;
        if (!s.comment_id) {
          return `<a class="card item empty" href="#/i/${it.id}">${head}<p class="quote">${COPY.deadChatLine}</p></a>`;
        }
        const sticker = s.is_spotlight ? `<span class="crown">${COPY.spotlight}</span>` : "";
        const meta = s.is_spotlight ? `<div class="score">🔥 ${s.fire}</div>` : `<span class="tag">${COPY.fresh}</span>`;
        return `<a class="card item" href="#/i/${it.id}">${sticker}${head}
          <div class="who">${avatar(s.nickname)}<div class="handle">@${esc(s.nickname)}</div></div>
          <p class="quote">“${esc(s.body)}”</p>${meta}</a>`;
      })
      .join("");

    top.innerHTML = board.length
      ? board.map((r) => `<li><span class="n">${r.rank}</span><span class="handle">@${esc(r.nickname)}</span><span class="pts">+${r.aura}<small> aura</small></span></li>`).join("")
      : `<li class="none"><span class="n">–</span><span class="handle">${COPY.auraEmpty}</span><span></span></li>`;

    const c = cooked[0];
    funny.innerHTML = c
      ? `<div class="tag">${COPY.cookedTitle}</div><blockquote>“${esc(c.body)}”</blockquote><div class="by">@${esc(c.nickname)} · on ${esc(c.item_title)} · ${c.lol} 😂</div>`
      : `<div class="tag">${COPY.cookedTitle}</div><blockquote>${COPY.cookedEmpty}</blockquote>`;

    const m = mine[0];
    me.textContent = m ? `your aura: +${m.aura} · #${m.rank}` : COPY.npc;
  }

  await load();
  const timer = setInterval(load, REFRESH_MS);
  signal.addEventListener("abort", () => clearInterval(timer));
}
