// B4/B5 end-to-end: four separate visitors (own browser storage each) against the real Supabase project.
// Usage: node tests/b45.cjs <base-url> [outdir]. Leaves comments with nicknames zz_test_*; delete them afterwards.
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://localhost:8123';
const out = process.argv[3] || '.';
const results = [];
const check = (name, pass, detail = '') => { results.push(pass); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

async function visitor(browser, w = 1280, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await ctx.route(/i\.ytimg\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await ctx.route(/youtube-nocookie\.com|tiktok\.com|instagram\.com|vercel\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' }));
  const page = await ctx.newPage();
  page.errors = [];
  page.on('console', (m) => m.type() === 'error' && !/status of 400/.test(m.text()) && page.errors.push(m.text())); // 400 = expected refusals (rate limit, moderation)
  page.on('pageerror', (e) => page.errors.push(String(e)));
  return { ctx, page };
}
const textOf = (p, sel) => p.locator(sel).first().innerText().catch(() => '');
const waitText = (p, sel, s, t = 8000) => p.waitForFunction(([sel, s]) => [...document.querySelectorAll(sel)].some((e) => e.textContent.toLowerCase().includes(s.toLowerCase())), [sel, s], { timeout: t }).then(() => true, () => false);

(async () => {
  const browser = await chromium.launch();
  const A = await visitor(browser), B = await visitor(browser), C = await visitor(browser), D = await visitor(browser);
  const a = A.page, b = B.page, c = C.page, d = D.page;

  // ----- Wall, fresh state -----
  await a.goto(base + '/');
  await a.waitForSelector('#grid .card.item');
  const kinds = await a.$$eval('#grid .card.item .plat .tag:first-child', (els) => els.map((e) => e.textContent.trim()));
  check('wall: 12 items', kinds.length === 12, String(kinds.length));
  check('balance: videos and questions alternate', kinds.every((k, i) => k.includes(i % 2 === 0 ? 'video' : 'question')), kinds.join(' | ').slice(0, 120));
  check('wall: no sample data banner', (await a.locator('.banner').count()) === 0);
  check('wall: questions show host answers as fresh', await waitText(a, '#grid .card.item', 'fresh'));
  check('wall: quiet items flagged dead chat', await waitText(a, '#grid .dead', 'dead chat'));
  check('leaderboard: empty state in voice', await waitText(a, '#top', "it's giving NPC"));
  check('you: NPC chip', (await textOf(a, '#me')).toLowerCase().includes('npc'));

  // ----- Feed the void -> quietest item (a video) -----
  await a.click('.cta a[href="#/void"]');
  await a.waitForSelector('.ih1');
  const title = await textOf(a, '.ih1');
  check('feed the void: lands on the quietest item', /keyboard cat/i.test(title), title);
  const itemUrl = a.url();
  check('video: blurred cover, no player loaded yet', (await a.locator('#cover').count()) === 1 && (await a.locator('#player iframe').count()) === 0);
  await a.click('#cover');
  const src = await a.getAttribute('#player iframe', 'src');
  check('video: tap loads the privacy-mode embed', (src || '').startsWith('https://www.youtube-nocookie.com/embed/J---aiyznGQ'), src);
  check('balance: next link alternates to a question', (await textOf(a, '.crumbs a:last-child')).toLowerCase().includes('next question'));

  // ----- A comments -----
  await a.fill('#nick', 'zz_test_a');
  await a.fill('#body', 'keyboard cat has more aura than my code');
  await a.click('#send');
  check('comment: A posts with no sign-up', await waitText(a, '#thread .cmt', 'more aura than my code'));
  check('comment: own comment tagged "you", no react buttons', (await a.locator('#thread .cmt .tag', { hasText: 'you' }).count()) === 1 && (await a.locator('#thread .cmt [data-act]').count()) === 0);
  check('toast: posted message in voice', (await a.locator('#toast').innerText()).toLowerCase().includes('farm that aura'));
  await a.fill('#body', 'double post');
  await a.click('#send');
  check('rate limit: brain-rot message', await waitText(a, '#ferr', 'speedrunning'), await textOf(a, '#ferr'));

  // ----- B reacts, tries a reserved name -----
  await b.goto(itemUrl);
  await b.waitForSelector('#thread .cmt [data-act="fire"]');
  await b.click('#thread .cmt [data-act="fire"]');
  check('react: B fires A (count 1, pressed)', await b.waitForFunction(() => { const x = document.querySelector('#thread [data-act="fire"]'); return x && x.getAttribute('aria-pressed') === 'true' && x.textContent.includes('1'); }, null, { timeout: 8000 }).then(() => true, () => false));
  await b.click('#thread .cmt [data-act="lol"]');
  check('react: B lols A', await b.waitForFunction(() => document.querySelector('#thread [data-act="lol"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 8000 }).then(() => true, () => false));
  check('spotlight: MAIN CHARACTER sticker on the thread', await waitText(b, '#thread .cmt.top .crown', 'main character'));
  await b.click('.crumbs a:last-child');
  await b.waitForFunction(() => /question/i.test(document.querySelector('.ihead .tag')?.textContent || '') && document.querySelector('#nick'), null, { timeout: 8000 });
  await b.fill('#nick', 'host');
  await b.fill('#body', 'i am the host');
  await b.click('#send');
  check('reserved nickname "host" refused (in voice)', await waitText(b, '#ferr', "name's cooked"), await textOf(b, '#ferr'));

  // ----- Wall after reactions -----
  await a.goto(base + '/');
  await a.waitForSelector('#grid .card.item');
  check('wall: Keyboard Cat card shows MAIN CHARACTER @zz_test_a', await a.waitForFunction(() => [...document.querySelectorAll('#grid .card.item')].some((e) => /keyboard cat/i.test(e.textContent) && /main character/i.test(e.textContent) && /@zz_test_a/i.test(e.textContent)), null, { timeout: 8000 }).then(() => true, () => false));
  const row = await textOf(a, '#top li');
  check('leaderboard: A is #1 with +6 aura (1 fire + 5 spotlight)', /zz_test_a/i.test(row) && /\+6/.test(row), row.replace(/\s+/g, ' '));
  check('most cooked: shows A\'s comment', await waitText(a, '#funny', 'more aura than my code'));
  check('you: chip shows aura and rank', /\+6.*#1/.test(await textOf(a, '#me')), await textOf(a, '#me'));
  await a.screenshot({ path: `${out}/b5-wall-desktop.png`, fullPage: false });

  // ----- Moderation: swear masked; reports blur -----
  await c.goto(base + '/');
  await c.waitForSelector('#grid .card.item');
  await c.click('#grid .card.item:nth-child(2)');
  await c.waitForSelector('#nick');
  await c.fill('#body', 'this is fucking art');
  await c.click('#send');
  check('name required: posting without a name is stopped (in voice)', await waitText(c, '#ferr', 'you need a name first'), await textOf(c, '#ferr'));
  await c.click('#gen');
  const gen = await c.inputValue('#nick');
  check('generate: random word + digits', /^[a-z]+_\d{3,5}$/.test(gen), gen);
  await c.click('#gen');
  check('generate: a second tap gives a new name', (await c.inputValue('#nick')) !== gen);
  console.log('GENERATED_NICK ' + (await c.inputValue('#nick')));
  await c.click('#send');
  check('moderation: swear masked and tagged censored', await waitText(c, '#thread .cmt', 'this is *** art') && await waitText(c, '#thread .cmt .tag', 'censored'));
  await c.goto(itemUrl);
  await c.waitForSelector('#thread [data-act="report"]');
  await c.click('#thread [data-act="report"]');
  check('report: toast in voice', await waitText(c, '#toast', 'the room will decide'));
  await d.goto(itemUrl);
  await d.waitForSelector('#thread [data-act="report"]');
  await d.click('#thread [data-act="report"]');
  await b.goto(itemUrl);
  await b.reload();
  check('report: 2 reports blur the comment behind a tap', await b.waitForSelector('#thread .reveal', { timeout: 8000 }).then(() => true, () => false));
  await b.click('#thread .reveal');
  check('report: tap reveals the text', await waitText(b, '#thread .cmt', 'more aura than my code'));
  await a.goto(base + '/');
  await a.waitForSelector('#grid .card.item');
  check('blurred comment loses spotlight and aura', await waitText(a, '#top', "it's giving NPC"));

  // ----- Shia: loud label -----
  await d.goto(base + '/');
  await d.waitForSelector('#grid .card.item');
  await d.click('#grid .card.item:has-text("Shia")');
  check('mild video carries the LOUD label', await waitText(d, '#cover .loud', 'loud'));

  // ----- Phone layout -----
  const P = await visitor(browser, 390, 844);
  const p = P.page;
  for (const [name, url] of [['wall', base + '/'], ['item', itemUrl]]) {
    await p.goto(url);
    await p.waitForSelector(name === 'wall' ? '#grid .card.item' : '#thread');
    await p.waitForTimeout(600);
    check(`phone ${name}: no horizontal overflow`, !(await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)));
    const small = await p.evaluate(() => [...document.querySelectorAll('nav a, .btn, .back, .react, .rep, .reveal, #cover, #gen, input, textarea')].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 43.5).map((e) => (e.textContent.trim() || e.id) + ':' + Math.round(e.getBoundingClientRect().height)));
    check(`phone ${name}: tap targets >= 44px`, small.length === 0, small.join(', '));
    await p.screenshot({ path: `${out}/b5-${name}-phone.png`, fullPage: true });
  }

  // ----- Carried over from the B2 checks -----
  const E = await visitor(browser);
  const e = E.page;
  await e.goto(base + '/');
  await e.waitForSelector('#grid .card.item');
  const [pop] = await Promise.all([E.ctx.waitForEvent('page'), e.click('[data-logo=supabase]')]);
  check('easter egg: supabase wordmark opens @cognoscene', pop.url().startsWith('https://instagram.com/cognoscene'), pop.url());
  check('easter egg: wink toast', (await e.locator('#toast').innerText()).toLowerCase().includes('@cognoscene'));
  await pop.close();
  await e.focus('.brand'); await e.keyboard.press('Tab');
  check('keyboard: focus ring visible', (await e.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)) === 'solid');
  const rm = await browser.newContext({ reducedMotion: 'reduce' });
  const rp = await rm.newPage(); await rp.goto(base + '/');
  check('reduced motion: live dot still', (await rp.evaluate(() => getComputedStyle(document.querySelector('.live i')).animationName)) === 'none');
  const bad = await browser.newContext();
  await bad.route(/\/rest\/v1\/items/, (r) => r.abort());
  const bp = await bad.newPage(); await bp.goto(base + '/');
  check('failure: clear message when data fails', await bp.waitForSelector('.err', { timeout: 8000 }).then(() => true, () => false));

  for (const [n, pg] of [['A', a], ['B', b], ['C', c], ['D', d], ['phone', p], ['E', e]]) check(`${n}: no console or page errors`, pg.errors.length === 0, pg.errors.join(' | ').slice(0, 200));
  await browser.close();
  console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
  process.exit(results.every(Boolean) ? 0 : 1);
})();
