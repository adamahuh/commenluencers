import { get, rpc } from "../api.js";
import { COPY, say } from "../copy.js";
import { loadItems, kindTag, embedUrl, thumbUrl } from "../items.js";
import { visitorKey, getNick, setNick } from "../visitor.js";
import { esc, avatar } from "../util.js";
import { toast } from "../toast.js";
import { generateNick } from "../names.js";

const REFRESH_MS = 15000;

export async function itemView(app, id, signal) {
  app.innerHTML = `<div class="wrap"><p class="tag pad">Loading…</p></div>`;
  let items;
  try {
    items = await loadItems();
  } catch {
    app.innerHTML = `<div class="wrap"><div class="err pad">Couldn't load this. Refresh and try again.</div></div>`;
    return;
  }
  if (signal.aborted) return;
  const idx = items.findIndex((i) => i.id === id);
  if (idx < 0) {
    app.innerHTML = `<section class="hero"><div class="wrap"><h1>${COPY.gone}</h1><div class="cta"><a class="btn" href="#/">Back to the wall</a></div></div></section>`;
    return;
  }
  const it = items[idx];
  const next = items[(idx + 1) % items.length];
  const key = visitorKey();

  const media =
    it.kind === "video"
      ? `<div class="player ${it.provider}" id="player">
           <button type="button" class="cover" id="cover" aria-label="Play video: ${esc(it.title)}"${thumbUrl(it) ? ` style="background-image:url('${thumbUrl(it)}')"` : ""}>
             <span class="play">${COPY.play}</span>${it.sensitivity === "mild" ? `<span class="loud">${COPY.loud}</span>` : ""}
           </button>
         </div>`
      : "";

  app.innerHTML = `
    <section class="ihead"><div class="wrap">
      <div class="crumbs"><a class="back" href="#/">← wall</a><a class="back" href="#/i/${next.id}">next ${next.kind} →</a></div>
      <div class="tag">${kindTag(it)}</div>
      <h1 class="ih1">${esc(it.title)}</h1>
      ${it.blurb ? `<p class="sub">${esc(it.blurb)}</p>` : ""}
      ${media}
      <form class="cform" id="cform" novalidate>
        <label class="lbl" for="nick">your nickname</label>
        <div class="nickrow">
          <input id="nick" name="nick" maxlength="24" autocomplete="nickname" required placeholder="${COPY.nickPlaceholder}" value="${esc(getNick())}">
          <button type="button" class="btn alt gen" id="gen" aria-label="Generate a random nickname">${COPY.generate}</button>
        </div>
        <label class="lbl" for="body">your comment</label>
        <textarea id="body" name="body" maxlength="280" rows="3" placeholder="${COPY.placeholder}"></textarea>
        <div class="frow"><span class="tag" id="count">0/280</span><button class="btn" id="send" type="submit">${COPY.submit}</button></div>
        <p class="ferr" id="ferr" role="alert"></p>
      </form>
    </div></section>
    <div class="wrap">
      <div class="bar"><h2>The comments</h2><span class="tag" id="ccount"></span></div>
      <div class="thread" id="thread" aria-live="polite"></div>
      <div class="cta pad"><a class="btn alt" href="#/i/${next.id}">next ${next.kind} →</a></div>
    </div>`;

  const thread = app.querySelector("#thread");
  const form = app.querySelector("#cform");
  const nick = app.querySelector("#nick");
  const body = app.querySelector("#body");
  const count = app.querySelector("#count");
  const ferr = app.querySelector("#ferr");
  const send = app.querySelector("#send");
  const revealed = new Set();

  const cover = app.querySelector("#cover");
  if (cover) {
    cover.addEventListener("click", () => {
      const p = app.querySelector("#player");
      p.innerHTML = `<iframe src="${embedUrl(it)}" title="${esc(it.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    });
  }

  body.addEventListener("input", () => (count.textContent = `${body.value.length}/280`));
  app.querySelector("#gen").addEventListener("click", () => {
    nick.value = generateNick();
    ferr.textContent = "";
    nick.focus();
  });

  async function loadThread() {
    try {
      const [cards, reacted, mine] = await Promise.all([
        get(`comment_cards?item_id=eq.${encodeURIComponent(id)}&select=id,nickname,body,masked,status,fire,lol,created_at&order=fire.desc,created_at.desc`),
        rpc("my_reactions", { p_item: id, p_key: key }),
        rpc("my_comments", { p_item: id, p_key: key }),
      ]);
      if (signal.aborted) return;
      paint(cards, reacted, mine);
    } catch {
      if (!signal.aborted) thread.innerHTML = `<div class="err">Couldn't load the comments. Refresh and try again.</div>`;
    }
  }

  function paint(cards, reacted, mine) {
    const on = new Set(reacted.map((r) => `${r.comment_id}:${r.kind}`));
    const own = new Set(mine.map((m) => m.comment_id));
    // Spotlight rule matches the database: most fire (>= 1), earliest wins ties, eligible comments only.
    const eligible = cards.filter((c) => c.status === "ok" && !c.masked && c.fire > 0);
    eligible.sort((a, b) => b.fire - a.fire || a.created_at.localeCompare(b.created_at));
    const topId = eligible[0]?.id;

    app.querySelector("#ccount").textContent = cards.length ? `${cards.length} comment${cards.length === 1 ? "" : "s"}` : "";
    thread.innerHTML = cards.length
      ? cards
          .map((c) => {
            const isMine = own.has(c.id);
            const hidden = c.status === "blurred" && !revealed.has(c.id);
            const text = hidden ? `<button type="button" class="reveal" data-reveal="${c.id}">${COPY.flagged}</button>` : esc(c.body);
            const acts = isMine
              ? `<span class="tag">🔥 ${c.fire} · 😂 ${c.lol}</span>`
              : `<button type="button" class="react" data-act="fire" data-id="${c.id}" aria-pressed="${on.has(`${c.id}:fire`)}" aria-label="Fire this comment">🔥 <b>${c.fire}</b></button>
                 <button type="button" class="react lol" data-act="lol" data-id="${c.id}" aria-pressed="${on.has(`${c.id}:lol`)}" aria-label="This is funny">😂 <b>${c.lol}</b></button>
                 <button type="button" class="rep" data-act="report" data-id="${c.id}" aria-label="Report this comment">${COPY.report}</button>`;
            return `<article class="cmt${c.id === topId ? " top" : ""}">
              <div class="who">${avatar(c.nickname)}<span class="nick">@${esc(c.nickname)}</span>${isMine ? `<span class="tag">you</span>` : ""}${c.id === topId ? `<span class="crown inline">${COPY.spotlight}</span>` : ""}</div>
              <p class="cbody">${text}</p>${c.masked ? `<span class="tag">${COPY.censored}</span>` : ""}
              <div class="acts">${acts}</div></article>`;
          })
          .join("")
      : `<div class="card empty"><p class="quote">${COPY.threadEmpty}</p></div>`;
  }

  thread.addEventListener("click", async (e) => {
    const rv = e.target.closest("[data-reveal]");
    if (rv) {
      revealed.add(rv.dataset.reveal);
      loadThread();
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    b.disabled = true;
    try {
      if (b.dataset.act === "report") {
        await rpc("report_comment", { p_comment: b.dataset.id, p_key: key });
        toast(COPY.reported);
      } else {
        await rpc("toggle_reaction", { p_comment: b.dataset.id, p_key: key, p_kind: b.dataset.act });
      }
    } catch (err) {
      toast(say(err.message));
    }
    await loadThread();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    ferr.textContent = "";
    const n = nick.value.trim();
    const t = body.value.trim();
    if (!n) {
      ferr.textContent = COPY.needNick;
      nick.focus();
      return;
    }
    if (!t) return (ferr.textContent = "say something first.");
    send.disabled = true;
    try {
      await rpc("post_comment", { p_item: id, p_key: key, p_nickname: n, p_body: t });
      setNick(n);
      body.value = "";
      count.textContent = "0/280";
      toast(COPY.posted);
      await loadThread();
    } catch (err) {
      ferr.textContent = say(err.message);
    } finally {
      send.disabled = false;
    }
  });

  await loadThread();
  const timer = setInterval(loadThread, REFRESH_MS);
  signal.addEventListener("abort", () => clearInterval(timer));
}
