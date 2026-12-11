'use strict';
/**
 * Shared harness for the continuous-mode (native viewer) browser checks: a generated
 * PDF, the repo served through playwright routes (no server), the viewer page, and
 * `open()` to start a page on it. Importing it runs nothing, so an experiment can be
 * a short script:
 *
 *   const { launch, open } = require('./native-harness');
 *   (async () => { const b = await launch(); const page = await open(b, { viewport: { width: 390, height: 844 } }); ... })();
 *
 * `launch()` is system Chrome, or Playwright's WebKit when the first argument is
 * `webkit` (see test/verify-native-memory.js for the WebKit build).
 */
const { Buffer } = require('buffer');
const fs = require('fs');
const path = require('path');
const { chromium, webkit } = require('playwright-core');

const ROOT = path.join(__dirname, '..');
const BASE = 'http://verify.test';
const PAGES = 40;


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

const box = (n) => `#v .page-container[data-page-number="${n}"]`;
const pageTop = (page, n) => page.$eval(box(n),
  (e) => Math.round(e.getBoundingClientRect().top));
const hasCanvas = (page, n) => page.$(box(n) + ' canvas').then(Boolean);

const launch = () => process.argv[2] === 'webkit'
  ? webkit.launch({ headless: true, executablePath: process.env.WEBKIT_PATH })
  : chromium.launch({ channel: 'chrome', headless: true });

module.exports = { PAGES, results, check, open, canvases, box, pageTop, hasCanvas, launch };
