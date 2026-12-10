// Usage: node tests/screenshots_live.cjs  (writes design/b5-wall-desktop.png and design/b4-question-phone.png from the live site)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const base = 'https://build-day-adamahuh.vercel.app';
  const d = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
  await d.goto(base + '/'); await d.waitForSelector('#grid .card.item'); await d.waitForTimeout(800);
  await d.evaluate(() => document.getElementById('wall').scrollIntoView());
  await d.screenshot({ path: '/home/user/build-day/design/b5-wall-desktop.png' });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.goto(base + '/'); await p.waitForSelector('#grid .card.item');
  await p.click('#grid .card.item:nth-child(2)'); await p.waitForSelector('#thread .cmt'); await p.waitForTimeout(500);
  await p.click('#gen');
  await p.screenshot({ path: '/home/user/build-day/design/b4-question-phone.png', fullPage: true });
  await b.close();
})();
