/* Browser test for the six tools. Run with Playwright's Firefox.
   Creates its own JPG, PNG and WebP fixtures, then drives each page. */
const { firefox } = require('/workspace/homes/b797c193f4d4f6a35ba4d70e/.npm/_npx/f60eaf583ddcb8bb/node_modules/playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://127.0.0.1:3100';
const TMP = '/tmp/six-fixtures';
fs.mkdirSync(TMP, { recursive: true });

(async () => {
  const browser = await firefox.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const results = [];
  const log = (name, ok, detail) => { results.push({ name, ok, detail }); console.log((ok ? 'PASS ' : 'FAIL ') + name + ' — ' + detail); };

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  // Fixtures, drawn in the browser so the encoders are the same ones the site uses.
  await page.goto(BASE + '/');
  const fixtures = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 1200; c.height = 800;
    const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 1200, 800);
    g.addColorStop(0, '#2b5849'); g.addColorStop(1, '#c8a24a');
    x.fillStyle = g; x.fillRect(0, 0, 1200, 800);
    x.fillStyle = 'rgba(255,255,255,0.85)';
    x.fillRect(80, 300, 1040, 200);
    const blob = (type, q) => new Promise((r) => c.toBlob(r, type, q));
    const toB64 = async (type, q) => {
      const b = await blob(type, q);
      const buf = new Uint8Array(await b.arrayBuffer());
      let s = '';
      for (const v of buf) s += String.fromCharCode(v);
      return btoa(s);
    };
    return {
      jpg: await toB64('image/jpeg', 0.9),
      png: await toB64('image/png'),
      webp: await toB64('image/webp', 0.9),
      dims: [c.width, c.height],
    };
  });
  const write = (name, b64) => { const p = path.join(TMP, name); fs.writeFileSync(p, Buffer.from(b64, 'base64')); return p; };
  const jpg = write('photo.jpg', fixtures.jpg);
  const png = write('flat.png', fixtures.png);
  const webp = write('shot.webp', fixtures.webp);

  const runRow = async (url, files, opts = {}) => {
    await page.goto(BASE + url);
    await page.waitForLoadState('networkidle');
    await page.setInputFiles('[data-files]', files);
    if (opts.select) await page.selectOption('[data-format]', opts.select);
    if (opts.fill) await page.fill(opts.fill, opts.value);
    await page.click('[data-run]');
    await page.waitForSelector('[data-list] .file-row', { timeout: opts.timeout || 45000 });
    await page.waitForFunction(() => {
      const t = document.querySelector('[data-progress-text]');
      return !t || t.hidden || t.textContent === '';
    }, { timeout: opts.timeout || 45000 }).catch(() => {});
    const rows = await page.$$eval('[data-list] .file-row', (els) => els.map((el) => el.innerText.replace(/\n+/g, ' | ')));
    const thumbs = await page.$$eval('[data-list] img.thumb', (els) => els.map((i) => [i.naturalWidth, i.naturalHeight]));
    const status = await page.$eval('[data-status]', (el) => el.textContent);
    const err = await page.$eval('[data-error]', (el) => el.hidden ? '' : el.textContent);
    return { rows, thumbs, status, err };
  };

  let t = await runRow('/compress/', [jpg, png], {});
  log('compress', t.rows.length === 2 && /smaller/.test(t.rows[0]), t.rows.join(' ;; ') + ' | ' + t.status);

  // Resize and Crop show a live preview and a download button, with no run step.
  await page.goto(BASE + '/resize/');
  await page.setInputFiles('[data-files]', png);
  await page.fill('#resize-width', '400');
  await page.dispatchEvent('#resize-width', 'input');
  await page.waitForTimeout(600);
  const resize = await page.evaluate(() => ({
    enabled: !document.querySelector('[data-download]').disabled,
    summary: document.querySelector('[data-caption]') ? document.querySelector('[data-caption]').textContent : '',
    height: document.querySelector('#resize-height').value,
    error: document.querySelector('[data-error]').hidden ? '' : document.querySelector('[data-error]').textContent,
  }));
  log('resize', resize.enabled && resize.height === '267' && /400/.test(resize.summary),
    JSON.stringify(resize));

  await page.goto(BASE + '/crop/');
  await page.setInputFiles('[data-files]', png);
  await page.waitForTimeout(500);
  const before = await page.$eval('[data-readout]', (el) => el.textContent);
  await page.click('[data-ratio="1"]').catch(() => {});
  await page.waitForTimeout(400);
  const crop = await page.evaluate(() => ({
    enabled: !document.querySelector('[data-download]').disabled,
    readout: document.querySelector('[data-readout]').textContent,
    error: document.querySelector('[data-error]').hidden ? '' : document.querySelector('[data-error]').textContent,
  }));
  log('crop', crop.enabled && before !== '—', 'before ' + before + ' | ' + JSON.stringify(crop));

  t = await runRow('/convert/', [jpg, png], { select: 'image/webp' });
  log('convert', t.rows.length === 2 && /WebP/.test(t.rows[0]), t.rows.join(' ;; ') + ' | ' + t.status);

  t = await runRow('/webp-to-jpg/', [webp, webp], { select: 'image/jpeg' });
  log('webp-to-jpg', t.rows.length === 2 && /WebP → JPG/.test(t.rows[0]), t.rows.join(' ;; ') + ' | ' + t.status);

  // HEIC: both a small iPhone file and the larger libheif example.
  const heicFiles = ['/tmp/heicsample/photo-iphone.heic', '/tmp/heicsample/e81444.heic'].filter((f) => fs.existsSync(f));
  t = await runRow('/heic-to-jpg/', heicFiles, { timeout: 120000 });
  log('heic-to-jpg', t.rows.length === heicFiles.length && /HEIC → JPG/.test(t.rows[0]) && t.thumbs.every((d) => d[0] > 0),
    t.rows.join(' ;; ') + ' | thumbs ' + JSON.stringify(t.thumbs) + ' | ' + t.status + ' | err ' + t.err);

  // HEIC page must not load the decoder anywhere else.
  await page.goto(BASE + '/compress/');
  const decoderOnOtherPage = (await page.evaluate(() => typeof window.libheif)) !== 'undefined';
  log('decoder scope', !decoderOnOtherPage, 'libheif on /compress/ = ' + (decoderOnOtherPage ? 'present' : 'absent'));

  // Wrong file type gives a readable message.
  await page.goto(BASE + '/compress/');
  fs.writeFileSync(path.join(TMP, 'notes.txt'), 'hello');
  await page.setInputFiles('[data-files]', path.join(TMP, 'notes.txt'));
  const badMsg = await page.$eval('[data-error]', (el) => el.hidden ? '' : el.textContent);
  log('bad type message', /not supported/i.test(badMsg), badMsg);

  // Dark mode + Arabic are set by the system, not a toggle.
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(BASE + '/ar/');
  const dark = await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.documentElement.dir]);
  log('arabic RTL + dark', dark[1] === 'rtl' && dark[0] === 'rgb(18, 20, 16)', JSON.stringify(dark));

  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(BASE + '/');
  await page.screenshot({ path: '/tmp/shots/home.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/');
  await page.screenshot({ path: '/tmp/shots/home-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE + '/heic-to-jpg/');
  await page.screenshot({ path: '/tmp/shots/heic.png', fullPage: true });
  await page.goto(BASE + '/ar/compress/');
  await page.screenshot({ path: '/tmp/shots/ar-compress.png', fullPage: true });

  console.log('page errors:', errors.length ? errors : 'none');
  const failed = results.filter((r) => !r.ok);
  console.log('SUMMARY', results.length - failed.length + '/' + results.length, 'passed');
  await browser.close();
  process.exit(failed.length ? 1 : 0);
})().catch((e) => { console.error('TEST CRASH', e); process.exit(2); });
