/* Check the Arabic pages in Firefox: right-to-left layout and the language link.
   Run with: NODE_PATH=<playwright node_modules> node test/ar-rtl.js
   Expects the site on http://127.0.0.1:3100 and writes screenshots to /tmp. */
let firefox;
try {
  ({ firefox } = require('playwright'));
} catch (e) {
  ({ firefox } = require('/tmp/pw/node_modules/playwright'));
}

const BASE = 'http://127.0.0.1:3100';
const PAGES = ['', 'about/', 'compress/', 'contact/', 'convert/', 'crop/',
  'heic-to-jpg/', 'privacy/', 'resize/', 'terms/', 'webp-to-jpg/'];

(async () => {
  const browser = await firefox.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(page.url() + ' :: ' + e.message));

  const rows = [];
  const shot = (name) => page.screenshot({ path: '/tmp/' + name, fullPage: true });
  const nameOf = (dir) => (dir ? dir.replace(/\//g, '') : 'home');

  for (const dir of PAGES) {
    const arPath = '/ar/' + dir;
    const enPath = '/' + dir;
    await page.goto(BASE + arPath, { waitUntil: 'networkidle' });

    const info = await page.evaluate(() => {
      const html = document.documentElement;
      const brand = document.querySelector('.brand');
      const sw = document.querySelector('.lang-switch');
      const wrap = document.querySelector('.header-inner');
      const h1 = document.querySelector('h1');
      const range = document.querySelector('input[type="range"]');
      const nav = [...document.querySelectorAll('.site-nav a')].map((a) => a.getAttribute('href'));
      const br = brand.getBoundingClientRect();
      const sr = sw.getBoundingClientRect();
      const wr = wrap.getBoundingClientRect();
      return {
        lang: html.lang,
        dir: html.dir,
        bodyDir: getComputedStyle(document.body).direction,
        h1Dir: h1 ? getComputedStyle(h1).direction : null,
        h1Align: h1 ? getComputedStyle(h1).textAlign : null,
        font: h1 ? getComputedStyle(h1).fontFamily : null,
        brandFromRight: Math.round(window.innerWidth - br.right),
        brandToWrapRight: Math.round(wr.right - br.right),
        switchFromLeft: Math.round(sr.left),
        brandBeforeSwitch: br.left > sr.left,
        switchHref: sw.getAttribute('href'),
        switchLang: sw.getAttribute('lang'),
        navOutsideAr: nav.filter((h) => !h.startsWith('/ar/')),
        overflow: html.scrollWidth - window.innerWidth,
        rangeDir: range ? getComputedStyle(range).direction : null,
        imgAltMissing: [...document.images].filter((i) => !i.hasAttribute('alt')).length,
      };
    });

    const okStyle =
      info.lang === 'ar' && info.dir === 'rtl' && info.bodyDir === 'rtl' &&
      info.h1Dir === 'rtl' && info.brandBeforeSwitch && info.switchHref === enPath &&
      info.brandToWrapRight <= 32 && info.navOutsideAr.length === 0 &&
      info.overflow <= 1 && info.imgAltMissing === 0;
    rows.push({ path: arPath, ok: okStyle, ...info });

    if (['/ar/', '/ar/compress/'].includes(arPath)) {
      await shot('ar-' + nameOf(dir) + '-1280.png');
      await page.setViewportSize({ width: 375, height: 800 });
      await page.waitForTimeout(300);
      const narrow = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        brandFromRight: Math.round(window.innerWidth - document.querySelector('.brand').getBoundingClientRect().right),
        switchVisible: document.querySelector('.lang-switch').getBoundingClientRect().right <= window.innerWidth,
      }));
      rows.push({ path: arPath + ' @375', ok: narrow.overflow <= 1 && narrow.switchVisible, ...narrow });
      await shot('ar-' + nameOf(dir) + '-375.png');
      await page.setViewportSize({ width: 1280, height: 900 });
    }

    // Follow the language link and read where it lands.
    await page.goto(BASE + arPath, { waitUntil: 'networkidle' });
    await page.click('.lang-switch');
    await page.waitForLoadState('networkidle');
    const after = await page.evaluate(() => ({
      landed: location.pathname,
      lang: document.documentElement.lang,
      dir: document.documentElement.dir,
      backHref: document.querySelector('.lang-switch')?.getAttribute('href') || null,
    }));
    const okSwitch = after.landed === enPath && after.lang === 'en' && after.dir === 'ltr' && after.backHref === arPath;
    rows.push({ path: arPath + ' -> switch', ok: okSwitch, ...after });
  }

  await page.goto(BASE + '/ar/', { waitUntil: 'networkidle' });
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready;
    return {
      arabic: document.fonts.check('16px "IBM Plex Sans Arabic"'),
      inter: document.fonts.check('16px "Inter"'),
    };
  });

  const failed = rows.filter((r) => !r.ok);
  console.log(JSON.stringify({ total: rows.length, failed: failed.length, rows, fonts, errors }, null, 1));
  await browser.close();
  process.exit(failed.length === 0 && errors.length === 0 ? 0 : 1);
})().catch((e) => { console.error('ERROR', e.message); process.exit(1); });
