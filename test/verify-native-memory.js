'use strict';
/**
 * Continuous mode holds only the pages near the viewport (V13, #23, #27), and
 * scrolls in fullscreen (V22, #30).
 *
 *   npm run start && node test/verify-native-memory.js
 *   npm run start && npm run verify:webkit   (Playwright's WebKit: no scroll anchoring, as Safari)
 *
 * WebKit needs the build Playwright expects (`npx playwright-core install webkit`),
 * or WEBKIT_PATH set to another installed Playwright.exe / MiniBrowser.
 *
 * Needs no server: playwright routes serve the repo and a generated 40-page PDF.
 */
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');
const { chromium, webkit } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const BASE = 'http://verify.test';
const PAGES = 40;
const MAX_CANVASES = 7; // V13: current page and 3 each side

function makePdf(n) {
  const kids = Array.from({ length: n }, (_, i) => `${3 + i} 0 R`).join(' ');
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Count ${n}/Kids[${kids}]>>`];
  for (let i = 0; i < n; i++) objs.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>');
  let out = '%PDF-1.4\n';
  const offsets = objs.map((o, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj${o}endobj\n`;
    return String(at).padStart(10, '0') + ' 00000 n \n';
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.join('')}` +
    `trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out);
}

const config = JSON.stringify({
  pdf: '/long.pdf', viewMode: 'document', singlepage: true, layout: 'single', bookLayout: 'spread',
  width: '100%', height: 'auto', backgroundColor: 'transparent', boxColor: 'transparent', boxBorder: 0,
  margin: 1, marginTop: null, marginLeft: null, breakpoint: 768, enableAnimations: false,
  showControls: true, showFullscreen: true, showPrint: true,
});

const HTML = `<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/includes/bws-pdf-viewer.css">
<div id="v" class="bws-pdf-viewer-container" data-config='${config}'></div>
<script src="/dist/pdf.js"></script><script src="/dist/bws-viewer-engines.js"></script>
<script src="/includes/bws-pdf-viewer.js"></script>`;

const results = [];
const check = (ok, msg) => results.push([ok ? 'PASS' : 'FAIL', msg]);

async function open(browser, { pages = PAGES, ...options }) {
  const context = await browser.newContext(options);
  // Counts the page pictures made, which only the flipbook needs.
  await context.addInitScript(() => {
    const original = window.HTMLCanvasElement.prototype.toDataURL;
    window.rasterCount = 0;
    window.HTMLCanvasElement.prototype.toDataURL = function (...args) {
      window.rasterCount++;
      return original.apply(this, args);
    };
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => check(false, 'pageerror: ' + e.message));
  await page.route(BASE + '/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
    if (p === '/long.pdf') return route.fulfill({ contentType: 'application/pdf', body: makePdf(pages) });
    const file = path.join(ROOT, p);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ contentType: p.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(file) });
  });
  await page.goto(BASE + '/');
  await page.waitForSelector('#v canvas', { timeout: 15000 });
  await page.waitForTimeout(1500);
  return page;
}

const canvases = (page) => page.$$eval('#v canvas', (list) => list.length);

async function desktop(browser) {
  const page = await open(browser, { viewport: { width: 1280, height: 800 } });
  const atLoad = await canvases(page);
  check(atLoad >= 1 && atLoad <= MAX_CANVASES, `desktop: ${atLoad} canvases at load`);
  await page.context().close();
}

const box = (n) => `#v .page-container[data-page-number="${n}"]`;
const pageTop = (page, n) => page.$eval(box(n),
  (e) => Math.round(e.getBoundingClientRect().top));
const hasCanvas = (page, n) => page.$(box(n) + ' canvas').then(Boolean);

/** Reading downward, then paging by keyboard. */
async function readThrough(page, name, to) {
  const first = await page.$('#v canvas');
  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let n = 2; n <= to; n++) {
    await page.$eval(box(n), (e) => e.scrollIntoView());
    await page.waitForTimeout(100);
  }
  // Pages above the reader unload without moving what is on screen. Chrome's
  // scroll anchoring hides a shift; WebKit does not.
  const pinned = await pageTop(page, to);
  await page.waitForTimeout(1500);
  const settled = await pageTop(page, to);
  check(Math.abs(settled - pinned) <= 1, `${name}: page ${to} top ${pinned} -> ${settled}px`);

  const held = await canvases(page);
  check(held <= MAX_CANVASES, `${name}: ${held} canvases at page ${to}`);
  check(await hasCanvas(page, to), `${name}: page ${to} is drawn`);
  const size = await first.evaluate((c) => c.width * c.height);
  check(size === 0, `${name}: unloaded canvas holds ${size} pixels`);
  const after = await page.evaluate(() => document.documentElement.scrollHeight);
  check(after === docHeight, `${name}: document height ${docHeight} -> ${after}`);

  await page.focus('#v');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1500);
  const top = await pageTop(page, to + 1);
  check(Math.abs(top) <= 5, `${name}: ArrowRight puts page ${to + 1} at ${top}px`);

  // A nudge upward shows the previous page's last lines, then the reader returns.
  for (const dy of [-35, 35]) {
    await page.evaluate((y) => window.scrollBy(0, y), dy);
    await page.waitForTimeout(300);
  }
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(1500);
  const next = await pageTop(page, to + 2);
  check(Math.abs(next) <= 5, `${name}: after a nudge, ArrowRight puts page ${to + 2} at ${next}px`);
}

/** Pages more than twice the viewport height, as on a landscape phone. */
async function tallPages(browser) {
  const page = await open(browser, { viewport: { width: 1100, height: 420 } });
  await readThrough(page, 'tall pages', 30);
  await page.context().close();
}

const PHONE = { deviceScaleFactor: 3, hasTouch: true, isMobile: true };

/** A phone gets the same viewer, text layer included. */
async function phone(browser) {
  const page = await open(browser, { ...PHONE, viewport: { width: 390, height: 844 } });
  const atLoad = await canvases(page);
  check(atLoad >= 1 && atLoad <= MAX_CANVASES, `phone: ${atLoad} canvases at load`);
  check(Boolean(await page.$('#v .textLayer')), 'phone: page has a text layer');
  const rasters = await page.evaluate(() => window.rasterCount);
  check(rasters === 0, `phone: ${rasters} page pictures made at load`);
  await page.context().close();
}

/** More pages in view than the cap keeps: none of them may be unloaded. */
async function manyVisiblePages(browser) {
  const page = await open(browser, { viewport: { width: 400, height: 3600 } });
  await page.$eval(box(20), (e) => e.scrollIntoView());
  await page.waitForTimeout(1500);
  const blank = await page.$$eval('#v .page-container', (list) => list
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && !e.querySelector('canvas');
    })
    .map((e) => e.dataset.pageNumber));
  check(blank.length === 0, `small pages: blank pages in view [${blank}]`);
  await page.context().close();
}

const announced = (page) => page.$$eval('[aria-live]', (list) => list.map((e) => e.textContent).join(''));
const shape = (page) => page.$eval('#v canvas', (c) => {
  const r = c.getBoundingClientRect();
  return { width: Math.round(r.width), ratio: r.height / r.width };
});

/** A phone turned from landscape to portrait. */
async function rotation(browser) {
  const page = await open(browser, { ...PHONE, viewport: { width: 844, height: 390 } });
  const before = await shape(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(1000);
  const after = await shape(page);
  check(after.width < before.width && Math.abs(after.ratio - 792 / 612) < 0.01,
    `rotation: width ${before.width} -> ${after.width}, height/width ${after.ratio.toFixed(2)}`);
  await page.context().close();
}

/** The last page cannot reach the top of the viewport. */
async function endOfDocument(browser) {
  const page = await open(browser, { ...PHONE, viewport: { width: 390, height: 844 } });
  await page.focus('#v');
  await page.keyboard.press('End');
  await page.waitForTimeout(3000);
  const text = await announced(page);
  check(text === 'Page 40 of 40', `end: announced "${text}"`);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(2000);
  const top = await pageTop(page, 39);
  check(Math.abs(top) <= 5, `end: ArrowLeft puts page 39 at ${top}px`);
  await page.context().close();
}

/** A visitor who prefers reduced motion gets a page jump at once, not a scroll. */
async function reducedMotion(browser) {
  // Tall enough that the next page is near, so it would otherwise scroll smoothly.
  const page = await open(browser, { reducedMotion: 'reduce', viewport: { width: 1280, height: 1400 } });
  await page.focus('#v');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  const top = await pageTop(page, 2);
  check(Math.abs(top) <= 5, `reduced motion: ArrowRight puts page 2 at ${top}px after 100ms`);
  await page.context().close();
}

/** Every page in view at load: the reader is at the start, not the end. */
async function shortDocument(browser) {
  const page = await open(browser, { ...PHONE, pages: 2, viewport: { width: 390, height: 1200 } });
  const text = await announced(page);
  check(!text.startsWith('Page 2'), `two pages in view: announced "${text}" at load`);
  await page.context().close();
}

const scrolled = (page) => page.$eval('#v', (e) => e.scrollTop);
const toggleFullscreen = async (page) => {
  await page.$eval('#v .bws-pdf-fullscreen', (b) => b.click());
  await page.waitForTimeout(1500);
};
const press = async (page, key) => {
  await page.keyboard.press(key);
  await page.waitForTimeout(1200);
};

/** Fullscreen is its own scroll box under a sticky toolbar (V22, #30). */
async function fullscreen(browser, name, viewport) {
  const page = await open(browser, { viewport });
  const barBottom = () => page.$eval('#v .bws-pdf-viewer-controls',
    (e) => Math.round(e.getBoundingClientRect().bottom));
  const atTop = async (n) => {
    const top = await pageTop(page, n);
    // Under the bar, short screens included: V13's band must still reach the page.
    check(top >= 0 && top <= await barBottom() + 2, `${name}: page ${n} is at ${top}px`);
  };

  await page.$eval(box(5), (e) => e.scrollIntoView());
  await page.waitForTimeout(1000);
  await toggleFullscreen(page);
  check(await page.evaluate(() => document.fullscreenElement?.id === 'v'), `${name}: entered`);
  check(await page.evaluate(() => document.activeElement.id === 'v'), `${name}: viewer has focus`);
  await atTop(5);

  let before = await scrolled(page);
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  await page.mouse.wheel(0, 300);
  await page.waitForTimeout(800);
  check(await scrolled(page) > before, `${name}: the wheel scrolls`);
  check(await barBottom() > 0 && await barBottom() < 60, `${name}: toolbar stays at the top`);

  for (const key of ['ArrowDown', 'PageDown', ' ', 'ArrowUp', 'PageUp']) {
    before = await scrolled(page);
    const sign = key.endsWith('Up') ? -1 : 1;
    const pageHeight = await page.$eval(box(1), (e) => e.offsetHeight);
    await press(page, key);
    const moved = sign * (await scrolled(page) - before);
    check(moved > 0 && moved < pageHeight, `${name}: '${key}' scrolls ${moved}px of ${pageHeight}`);
  }

  const ring = await page.$eval('#v', (e) => window.getComputedStyle(e).outlineOffset);
  check(ring === '-3px', `${name}: focus ring offset ${ring}`);

  await page.$eval(box(10), (e) => e.scrollIntoView());
  await page.waitForTimeout(1000);
  await press(page, 'ArrowRight');
  await atTop(11);
  await press(page, 'ArrowRight');
  await atTop(12);

  // A page just below the screen is drawn before it is reached.
  await page.$eval(box(20), (e) => {
    document.getElementById('v').scrollTop += e.getBoundingClientRect().top - window.innerHeight - 100;
  });
  await page.waitForTimeout(1500);
  check(await hasCanvas(page, 20), `${name}: page 20 is drawn 100px before it shows`);

  await press(page, 'End');
  check(await hasCanvas(page, PAGES), `${name}: End reaches page ${PAGES}`);

  await page.$eval(box(30), (e) => e.scrollIntoView());
  await page.waitForTimeout(1000);
  await toggleFullscreen(page);
  const left = await pageTop(page, 30);
  check(Math.abs(left) <= 60, `${name}: exit keeps page 30 (at ${left}px)`);

  // Leaving without having moved returns to the exact spot in the article.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
  await toggleFullscreen(page);
  await toggleFullscreen(page);
  const y = await page.evaluate(() => window.scrollY);
  check(y === 0, `${name}: enter and exit leaves the article at ${y}px`);
  await page.context().close();
}

async function main() {
  const browser = process.argv[2] === 'webkit'
    ? await webkit.launch({ headless: true, executablePath: process.env.WEBKIT_PATH })
    : await chromium.launch({ channel: 'chrome', headless: true });
  await desktop(browser);
  await tallPages(browser);
  await phone(browser);
  await manyVisiblePages(browser);
  await rotation(browser);
  await endOfDocument(browser);
  await shortDocument(browser);
  await reducedMotion(browser);
  await fullscreen(browser, 'fullscreen', { width: 1280, height: 800 });
  await fullscreen(browser, 'short fullscreen', { width: 740, height: 360 });
  await browser.close();
  results.forEach(([s, m]) => console.log(s, m));
  process.exitCode = results.some(([s]) => s === 'FAIL') ? 1 : 0;
}

main();
