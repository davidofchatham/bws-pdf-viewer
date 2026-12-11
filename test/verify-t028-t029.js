'use strict';
/**
 * Automated verification for tasks T028 (each viewer follows its container width)
 * and T029 (error state for invalid PDF URL).
 *
 *   node test/verify-t028-t029.js
 *
 * Exits 0 when all checks pass; writes screenshots to test/screenshots/.
 */
const { chromium } = require('playwright-core');
const serve = require('./serve');

async function main() {
  const BASE = await serve();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  const fail = (m) => results.push(['FAIL', m]);
  const pass = (m) => results.push(['PASS', m]);

  // ---------- T028: each canvas follows its own container width (V3) ----------
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.location().url.includes('favicon.ico')) {
        errors.push('console.error: ' + msg.text() + ' @ ' + msg.location().url);
      }
    });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('favicon.ico')) errors.push(`HTTP ${r.status()}: ${r.url()}`); });

    await page.goto(BASE + '/test/harness-t028.html', { waitUntil: 'load' });
    await page.waitForSelector('#bws-pdf-a canvas', { timeout: 15000 });
    await page.waitForSelector('#bws-pdf-b canvas', { timeout: 15000 });
    await page.waitForTimeout(1500); // let both settle

    const canvasWidth = (id) => page.evaluate((i) => parseInt(document.querySelector('#' + i + ' canvas').style.width, 10), id);
    const pixels = (id) => page.evaluate((i) => document.querySelector('#' + i + ' canvas').toDataURL(), id);
    // A page rendered again can differ by a few antialiasing levels.
    const samePicture = (a, b) => page.evaluate(async (urls) => {
      const [m, n] = await Promise.all(urls.map(async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        const canvas = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
        const g = canvas.getContext('2d');
        g.drawImage(img, 0, 0);
        return g.getImageData(0, 0, img.width, img.height).data;
      }));
      return m.length === n.length && m.every((v, i) => Math.abs(v - n[i]) <= 16);
    }, [a, b]);
    const resize = async (sel, px) => {
      await page.evaluate(([s, w]) => { document.querySelector(s).style.width = w + 'px'; }, [sel, px]);
      await page.waitForTimeout(600); // debounce plus rebuild
    };
    const expectWidth = async (id, px, what) => {
      const got = await canvasWidth(id);
      if (Math.abs(got - px) <= 1) pass(`T028: ${what} (canvas ${got}px)`);
      else fail(`T028: ${what}: canvas ${got}px, expected ${px}px`);
    };

    await expectWidth('bws-pdf-a', 1000, 'auto viewer fills its container');
    await expectWidth('bws-pdf-b', 400, 'fixed-layout viewer fills its container');

    // Growth and shrink that stay on one side of the 768px breakpoint.
    await resize('.col-narrow', 700);
    await expectWidth('bws-pdf-b', 700, 'fixed-layout viewer grows');
    await expectWidth('bws-pdf-a', 1000, 'the other viewer is left alone');
    await resize('.col-wide', 800);
    await expectWidth('bws-pdf-a', 800, 'auto viewer shrinks');
    await resize('.col-wide', 950);
    await expectWidth('bws-pdf-a', 950, 'auto viewer grows');

    // A change no wider than a scrollbar does not rebuild.
    await page.evaluate(() => { window.__canvas = document.querySelector('#bws-pdf-a canvas'); });
    await resize('.col-wide', 933);
    if (await page.evaluate(() => window.__canvas === document.querySelector('#bws-pdf-a canvas'))) pass('T028: 17px change keeps the canvas');
    else fail('T028: 17px change rebuilt the viewer');

    // Resize during a flip: the reader lands on the destination spread.
    const counter = () => page.evaluate(() => document.querySelector('#bws-pdf-a .bws-pdf-viewer-page-counter').textContent);
    await page.click('#bws-pdf-a .bws-pdf-next');
    await resize('.col-wide', 700);
    await page.waitForTimeout(1000); // outlast the interrupted flip
    const after = await counter();
    if (/2.3/.test(after)) pass(`T028: resize mid-flip lands on the destination (${after})`);
    else fail(`T028: resize mid-flip lost the page (${after})`);

    // Without a toolbar the spread survives a rebuild too.
    await page.focus('#bws-pdf-b');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(1600);
    const before = await pixels('bws-pdf-b');
    await resize('.col-narrow', 500);
    await resize('.col-narrow', 700);
    if (await samePicture(await pixels('bws-pdf-b'), before)) pass('T028: viewer with no toolbar keeps its spread');
    else fail('T028: viewer with no toolbar lost its spread');

    // Neither hiding the container nor a height change rebuilds.
    const mark = () => page.evaluate(() => { window.__canvas = document.querySelector('#bws-pdf-a canvas'); });
    const same = () => page.evaluate(() => window.__canvas === document.querySelector('#bws-pdf-a canvas'));
    await mark();
    await page.evaluate(() => { document.querySelector('.col-wide').style.display = 'none'; });
    await page.waitForTimeout(600);
    await page.evaluate(() => { document.querySelector('.col-wide').style.display = ''; });
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.waitForTimeout(600);
    if (await same()) pass('T028: hiding and a height change keep the canvas');
    else fail('T028: hiding or a height change rebuilt the viewer');

    // Toolbar focus survives a rebuild, and stays the tab stop.
    await page.focus('#bws-pdf-a .bws-pdf-next');
    await resize('.col-wide', 900);
    const focus = await page.evaluate(() => [document.activeElement.className, document.activeElement.getAttribute('tabindex')]);
    if (focus[0] === 'bws-pdf-next' && focus[1] === '0') pass('T028: toolbar focus survives a rebuild');
    else fail(`T028: toolbar focus lost: ${JSON.stringify(focus)}`);

    // Fullscreen still has its own rebuild, both ways.
    await page.click('#bws-pdf-a .bws-pdf-fullscreen');
    await page.waitForTimeout(800);
    await expectWidth('bws-pdf-a', await page.evaluate(() => window.innerWidth), 'fullscreen fills the screen');
    await page.evaluate(() => document.exitFullscreen());
    await page.waitForTimeout(800);
    await expectWidth('bws-pdf-a', 900, 'leaving fullscreen returns to the container');

    if (errors.length === 0) pass('T028: zero JS console errors');
    else fail('T028: JS errors: ' + JSON.stringify(errors));

    await page.screenshot({ path: __dirname + '/screenshots/t028.png', fullPage: true });
    await page.close();
  }

  // ---------- T029: invalid PDF URL error state ----------
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    await page.goto(BASE + '/test/harness-t029.html', { waitUntil: 'load' });
    try {
      await page.waitForSelector('#bws-pdf-err .bws-pdf-viewer-error[role="alert"]', { timeout: 15000 });
      pass('T029: div[role=alert].bws-pdf-viewer-error appeared');
    } catch (e) {
      fail('T029: error div missing: ' + e.message);
    }
    const err = await page.evaluate(() => {
      const container = document.getElementById('bws-pdf-err');
      const ed = container.querySelector('.bws-pdf-viewer-error');
      const link = ed?.querySelector('a');
      const rect = container.getBoundingClientRect();
      return {
        visible: rect.width > 0 && rect.height > 0,
        message: ed?.querySelector('p')?.textContent ?? null,
        link: link ? { href: link.getAttribute('href'), target: link.target, rel: link.rel, text: link.textContent } : null,
        loadingGone: !container.querySelector('.bws-pdf-viewer-loading'),
      };
    });
    if (err.visible) pass('T029: container visible, not collapsed');
    else fail('T029: container collapsed');
    if (err.link && err.link.target === '_blank' && err.link.href.includes('does-not-exist.pdf')) {
      pass(`T029: direct link present (${err.link.text} -> ${err.link.href}, rel=${err.link.rel})`);
    } else fail('T029: link wrong/missing: ' + JSON.stringify(err.link));
    if (err.loadingGone) pass('T029: loading indicator removed');
    else fail('T029: loading indicator still present');
    console.log('T029 message:', err.message);

    await page.screenshot({ path: __dirname + '/screenshots/t029.png', fullPage: true });
    await page.close();
  }

  await browser.close();
  let failed = 0;
  for (const [s, m] of results) { console.log(s + '  ' + m); if (s === 'FAIL') failed++; }
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
