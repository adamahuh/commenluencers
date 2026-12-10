import { esc } from "../util.js";

// Honest placeholder for screens that land in later batches.
export function soon(app, { tag, title, line, pink = false }) {
  app.innerHTML = `
    <section class="hero ${pink ? "pinkh" : ""}"><div class="wrap">
      <div class="tag">${esc(tag)}</div>
      <h1>${esc(title)}</h1>
      <p class="sub">${esc(line)}</p>
      <div class="cta"><a class="btn" href="#/">Back to the wall</a></div>
    </div></section>`;
}
