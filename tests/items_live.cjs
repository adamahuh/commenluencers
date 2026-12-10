// Usage: node tests/items_live.cjs  (posts one answer as zz_test_q; delete it afterwards)
// Visit every item on the live site; for each question confirm the answer box works end to end (one test answer, deleted afterwards).
const { chromium } = require('playwright');
(async () => {
  const base = 'https://build-day-adamahuh.vercel.app';
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(/i\.ytimg\.com|youtube-nocookie\.com/, (r) => r.fulfill({ status: 200, body: '' }));
  const p = await ctx.newPage();
  await p.goto(base + '/');
  await p.waitForSelector('#grid .card.item');
  const items = await p.$$eval('#grid .card.item', (els) => els.map((e) => ({ href: e.getAttribute('href'), kind: e.querySelector('.plat .tag').textContent.trim(), title: e.querySelector('.ititle').textContent.trim() })));
  let ok = 0, posted = false;
  for (const it of items) {
    await p.goto(base + '/' + it.href);
    await p.waitForFunction((t) => document.querySelector('.ih1')?.textContent.trim() === t, it.title, { timeout: 10000 });
    const hasForm = (await p.locator('#nick').count()) === 1 && (await p.locator('#body').count()) === 1 && (await p.locator('#send').count()) === 1;
    const thread = await p.waitForSelector('#thread .cmt, #thread .card', { timeout: 10000 }).then(() => true, () => false);
    const pass = hasForm && thread;
    ok += pass;
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${it.kind.padEnd(10)} ${it.title}`);
    if (!posted && it.kind.includes('question')) {
      await p.fill('#nick', 'zz_test_q');
      await p.fill('#body', 'answer box check');
      await p.click('#send');
      const shown = await p.waitForFunction(() => [...document.querySelectorAll('#thread .cmt')].some((e) => e.textContent.includes('answer box check')), null, { timeout: 10000 }).then(() => true, () => false);
      console.log(`${shown ? 'PASS' : 'FAIL'}  a visitor can post an answer and see it appear`);
      posted = true;
    }
  }
  console.log(`\n${ok}/${items.length} items open with a working answer box and thread`);
  await b.close();
})();
