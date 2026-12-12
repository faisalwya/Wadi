#!/usr/bin/env node
/* Checks the site before a merge: run `node tools/check.js` from the repository's top folder.

   It serves site/ itself (no other server needed), opens both languages in a phone-sized Chromium, and:
   - saves screenshots of the cover and every tab, light and dark, English and Arabic, to checks/ (not committed);
   - fails if a page has an error, a missing file, or anything wider than the screen (at 320, 360, 393 and 430 px
     wide, and a phone on its side);
   - fails if the language switch touches the studio name in the top bar;
   - lists any tap target under 44 px and any reading text under 14 px.
   It does not replace looking at the screenshots, or opening the preview on a real iPhone (Safari can differ).

   Needs Node and Playwright with Chromium: `npm install --no-save playwright && npx playwright install chromium`. */
const http = require('http'), fs = require('fs'), path = require('path');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('Playwright is missing. Install it with:\n  npm install --no-save playwright && npx playwright install chromium'); process.exit(2); }

const ROOT = path.join(__dirname, '..', 'site'), OUT = path.join(__dirname, '..', 'checks');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const TABS = ['work', 'services', 'about', 'contact'];
const problems = [], notes = [];

// a tiny static server for site/ (folders serve their index.html; anything else is a 404)
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const B = 'http://localhost:' + server.address().port;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const open = async (w, h, scheme = 'light') => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: scheme, hasTouch: true, isMobile: w < 900 });
    const page = await ctx.newPage(), where = () => `${new URL(page.url()).pathname}${new URL(page.url()).hash} at ${w}x${h} ${scheme}`;
    page.on('pageerror', e => problems.push(`error on ${where()}: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`console error on ${where()}: ${m.text()}`); });
    page.on('response', r => { if (r.url().startsWith(B) && r.status() >= 400) problems.push(`missing file: ${r.url().slice(B.length)} (${r.status()})`); });
    return { ctx, page };
  };

  // 1. screenshots: the cover and every tab, both languages, both themes
  for (const lang of ['en', 'ar']) for (const scheme of ['light', 'dark']) {
    const base = B + (lang === 'ar' ? '/ar/' : '/'), { ctx, page } = await open(393, 852, scheme);
    await page.goto(base + '?cover=on'); await page.waitForTimeout(3200);
    await page.screenshot({ path: path.join(OUT, `${lang}-${scheme}-0-cover.png`) });
    for (const [i, tab] of TABS.entries()) {
      await page.goto(base + '?cover=off#' + tab); await page.waitForTimeout(1300);
      await page.screenshot({ path: path.join(OUT, `${lang}-${scheme}-${i + 1}-${tab}.png`) });
    }
    await ctx.close();
  }

  // 2. nothing wider than the screen, and the language switch clear of the name, at several sizes
  for (const [w, h] of [[320, 568], [360, 640], [393, 852], [430, 932], [852, 393]]) for (const lang of ['en', 'ar']) {
    const { ctx, page } = await open(w, h);
    for (const tab of TABS) {
      await page.goto(B + (lang === 'ar' ? '/ar/' : '/') + '?cover=off#' + tab); await page.waitForTimeout(700);
      const m = await page.evaluate(() => {
        const r = document.createRange(); r.selectNodeContents(document.querySelector('.top .lang'));   // the link's words, not its padded tap area
        const a = r.getBoundingClientRect(), n = document.querySelector('.top .home, .top h1').getBoundingClientRect();
        return { wide: document.documentElement.scrollWidth - innerWidth, gap: Math.round(Math.max(a.left - n.right, n.left - a.right)) };
      });
      if (m.wide > 0) problems.push(`${lang} #${tab} at ${w}x${h}: the page is ${m.wide}px wider than the screen`);
      if (tab === 'work' && m.gap < 10) problems.push(`${lang} at ${w}x${h}: the language switch is ${m.gap}px from the name (wants 10px or more)`);
    }
    await ctx.close();
  }

  // 3. tap targets and small text (listed, not failed: some may be on purpose)
  {
    const { ctx, page } = await open(393, 852);
    for (const lang of ['en', 'ar']) for (const tab of TABS) {
      await page.goto(B + (lang === 'ar' ? '/ar/' : '/') + '?cover=off#' + tab); await page.waitForTimeout(700);
      const r = await page.evaluate(() => {
        const seen = el => { const s = getComputedStyle(el), b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && !el.closest('[hidden],[aria-hidden="true"]'); };
        const small = [...document.querySelectorAll('a,button,input,textarea')].filter(seen).filter(e => e.getBoundingClientRect().height < 44)
          .map(e => `${(e.textContent || e.placeholder || e.className).trim().slice(0, 24)} (${Math.round(e.getBoundingClientRect().height)}px)`);
        const tiny = [...document.querySelectorAll('body *')].filter(e => e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
          .filter(seen).filter(e => parseFloat(getComputedStyle(e).fontSize) < 14 && !e.closest('wadi-scratch .foot'))
          .map(e => `"${e.textContent.trim().slice(0, 24)}" (${getComputedStyle(e).fontSize})`);
        return { small, tiny };
      });
      r.small.forEach(x => notes.push(`${lang} #${tab}: tap target under 44px: ${x}`));
      r.tiny.forEach(x => notes.push(`${lang} #${tab}: text under 14px: ${x}`));
    }
    await ctx.close();
  }

  await browser.close(); server.close();
  console.log(`Screenshots saved in ${path.relative(process.cwd(), OUT) || OUT}/ (open them and look).`);
  [...new Set(notes)].forEach(n => console.log('  note: ' + n));
  if (problems.length) { [...new Set(problems)].forEach(p => console.log('  PROBLEM: ' + p)); console.log(`${new Set(problems).size} problem(s).`); process.exit(1); }
  console.log('No problems found.');
})().catch(e => { console.error(e); server.close(); process.exit(1); });
