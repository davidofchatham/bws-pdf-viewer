'use strict';
/**
 * Automated verification for the flipbook's page cache (#24): bitmaps sized to
 * the screen, a bounded number of them, and no late render over a newer spread.
 *
 *   node test/verify-page-cache.js
 *
 * Exits 0 when all checks pass.
 */
const { chromium } = require('playwright-core');
const serve = require('./serve');

async function main() {
  const BASE = await serve();
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  const check = (ok, m) => results.push([ok ? 'PASS' : 'FAIL', m]);
  const errors = [];

  // A 390px phone at 3x. fp.pdf has 12 pages: spreads 1, 2-3, ..., 12.
  const open = async (reducedMotion, hidden) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, reducedMotion });
    page.on('pageerror', (e) => errors.push(e.message));
    // Registered before the viewer's own listener, so it starts out hidden.
    if (hidden) await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      document.getElementById('bws-pdf-a').style.display = 'none';
    }));
    await page.goto(BASE + '/test/harness-page-cache.html', { waitUntil: 'load' });
    await page.waitForSelector('#bws-pdf-a canvas', { state: 'attached', timeout: 15000 });
    await page.waitForTimeout(1000);
    await page.focus('#bws-pdf-a');
    return page;
  };
  const press = async (page, key, wait = 600) => {
    await page.keyboard.press(key);
    await page.waitForTimeout(wait);
  };
  const renders = (page, n) => page.evaluate((i) => window.__renders.filter((p) => p === i).length, n);
  const forget = (page) => page.evaluate(() => { window.__drawn = []; });
  const drawn = (page) => page.evaluate(() => window.__drawn.filter((d) => d.page));

  {
    const page = await open('reduce');

    // Half the container, times the pixel ratio: 390 / 2 * 3.
    const first = await drawn(page);
    check(first.length > 0 && first.every((d) => d.tag === 'CANVAS' && Math.abs(d.width - 585) <= 1),
      `pages are canvases sized to the screen (${first.length && first[0].tag} ${first.length && first[0].width}px)`);

    // Forward to spread 10-11 uses pages 1 to 11, so 4 to 11 are the last eight.
    for (let i = 0; i < 5; i++) await press(page, 'ArrowRight');
    for (let i = 0; i < 3; i++) await press(page, 'ArrowLeft');
    const counts = await Promise.all([4, 5, 6, 7, 8, 9, 10, 11].map((n) => renders(page, n)));
    check(counts.every((c) => c === 1), `the eight most recent pages are kept (renders of 4-11: ${counts})`);
    await press(page, 'ArrowLeft');
    const ninth = await renders(page, 3);
    check(ninth === 2, `the ninth was dropped and renders again (page 3 rendered ${ninth}x)`);

    // Wider screen: the cached bitmaps are too small now. 800 / 2 * 3.
    await forget(page);
    await page.setViewportSize({ width: 800, height: 900 });
    await page.waitForTimeout(1500);
    const wide = await drawn(page);
    check(wide.length > 0 && wide.every((d) => Math.abs(d.width - 1200) <= 1),
      `a wider viewer re-renders its pages (${wide.length && wide[wide.length - 1].width}px)`);

    // Narrower again: cached pages stay, new ones are smaller.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(1500);
    await forget(page);
    await press(page, 'End');
    const narrow = (await drawn(page)).filter((d) => d.page === 12);
    check(narrow.length > 0 && narrow.every((d) => Math.abs(d.width - 585) <= 1),
      `pages rendered after narrowing are small again (${narrow.length && narrow[0].width}px)`);
    await page.close();
  }

  {
    // Built inside a closed tab, then shown.
    const page = await open('reduce', true);
    await forget(page);
    await page.evaluate(() => { document.getElementById('bws-pdf-a').style.display = ''; });
    await page.waitForTimeout(1500);
    const shown = await drawn(page);
    check(shown.length > 0 && shown.every((d) => Math.abs(d.width - 585) <= 1),
      `a viewer built hidden renders at its shown size (${shown.length && shown[shown.length - 1].width}px)`);
    await page.close();
  }

  {
    // Flip to pages that are still rendering, leave, then let them finish.
    const page = await open('no-preference');
    await page.evaluate(() => { window.__hold = [2, 3]; });
    await press(page, 'ArrowRight', 3000); // outlast the 1.1s flip
    check(await renders(page, 2) === 1, 'page 2 is requested and held');
    await press(page, 'Home');
    await forget(page);
    await page.evaluate(() => window.__release());
    await page.waitForTimeout(1000);
    const late = (await drawn(page)).filter((d) => d.page !== 1).map((d) => d.page);
    check(late.length === 0, `a late render does not paint over a newer spread (drew ${[...new Set(late)]})`);
    await page.close();
  }

  check(errors.length === 0, 'zero JS errors ' + JSON.stringify(errors));

  await browser.close();
  for (const [s, m] of results) console.log(s + '  ' + m);
  process.exit(results.some(([s]) => s === 'FAIL') ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
