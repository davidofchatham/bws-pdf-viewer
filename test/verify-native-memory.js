'use strict';
/**
 * Continuous mode holds only the pages near the viewport (V13, #23, #27).
 *
 *   npm run start && node test/verify-native-memory.js
 *
 * Needs no server: playwright routes serve the repo and a generated 40-page PDF.
 */
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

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

async function open(browser, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => check(false, 'pageerror: ' + e.message));
  await page.route(BASE + '/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    if (p === '/') return route.fulfill({ contentType: 'text/html', body: HTML });
    if (p === '/long.pdf') return route.fulfill({ contentType: 'application/pdf', body: makePdf(PAGES) });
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
  await page.waitForTimeout(1500);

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

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  await desktop(browser);
  await tallPages(browser);
  await phone(browser);
  await manyVisiblePages(browser);
  await browser.close();
  results.forEach(([s, m]) => console.log(s, m));
  process.exitCode = results.some(([s]) => s === 'FAIL') ? 1 : 0;
}

main();
