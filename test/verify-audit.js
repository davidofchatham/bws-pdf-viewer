'use strict';
/**
 * Audit-fix verification (test/harness-audit.html).
 *
 *   npx http-server -p 8123 -c-1 &
 *   node test/verify-audit.js
 *
 * Checks: a percentage width and a vh height size the flipbook canvas in CSS
 * units, not pixels; the first animated flip renders each page once; two native
 * document viewers on one page navigate independently; calling initViewers()
 * again does not start a second copy of a running viewer.
 */
const { chromium } = require('playwright-core');
const BASE = 'http://127.0.0.1:8123';
const VIEWPORT = { width: 1100, height: 900 };
const IDS = ['flip-pct', 'flip-vh', 'flip-count', 'doc-a', 'doc-b'];

async function main() {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const results = [];
  const fail = (m) => results.push(['FAIL', m]);
  const pass = (m) => results.push(['PASS', m]);
  const check = (ok, m) => (ok ? pass : fail)(m);

  const page = await browser.newPage({ viewport: VIEWPORT });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.location().url.includes('favicon')) errors.push('console.error: ' + m.text()); });

  await page.goto(BASE + '/test/harness-audit.html', { waitUntil: 'load' });
  await page.waitForFunction((ids) => ids.every((id) => window.BwsPdfViewerWP.activeViewers.get(id)?.viewer), IDS, { timeout: 15000 });
  await page.waitForTimeout(1000);

  // ---- CSS-unit sizing ----
  const sizes = await page.evaluate(() => {
    const box = (id) => {
      const c = document.querySelector('#' + id + ' canvas');
      return { canvasW: c.clientWidth, canvasH: c.clientHeight, containerW: document.getElementById(id).clientWidth };
    };
    return { pct: box('flip-pct'), vh: box('flip-vh'), innerH: window.innerHeight };
  });
  check(Math.abs(sizes.pct.canvasW - sizes.pct.containerW) <= 2,
    `width="60%" canvas fills its container (canvas ${sizes.pct.canvasW}px, container ${sizes.pct.containerW}px)`);
  check(Math.abs(sizes.vh.canvasH - sizes.innerH / 2) <= 2,
    `height="50vh" canvas is half the viewport (canvas ${sizes.vh.canvasH}px, expected ${sizes.innerH / 2}px)`);

  // ---- first animated flip renders each page once ----
  const renders = await page.evaluate(async () => {
    const vd = window.BwsPdfViewerWP.activeViewers.get('flip-count');
    const proxy = await vd.bookWrapper.pdf.getPage(1);
    const proto = Object.getPrototypeOf(proxy);
    const orig = proto.render;
    const counts = {};
    proto.render = function(params) {
      // Flipbook pages render into detached canvases; native pages are already in the DOM.
      if (!params.canvasContext.canvas.isConnected) counts[this.pageNumber] = (counts[this.pageNumber] || 0) + 1;
      return orig.apply(this, arguments);
    };
    vd.viewer.flip_forward();
    await new Promise((r) => setTimeout(r, 2500));
    proto.render = orig;
    return counts;
  });
  const rendered = Object.keys(renders);
  check(rendered.length > 0, `first flip rendered new pages (${JSON.stringify(renders)})`);
  check(rendered.every((p) => renders[p] === 1), `each page rendered once during the flip (${JSON.stringify(renders)})`);

  // ---- two native viewers navigate independently ----
  // Record which element goToPage scrolls to; the scroll position itself is not
  // stable while lazily rendered pages above the target grow.
  const nav = await page.evaluate(() => {
    const proto = window.Element.prototype;
    const orig = proto.scrollIntoView;
    let target = null;
    proto.scrollIntoView = function() { target = this; };
    window.BwsPdfViewerWP.activeViewers.get('doc-b').viewer.goToPage(2);
    proto.scrollIntoView = orig;
    return {
      viewer: target && target.closest('.bws-pdf-viewer-container').id,
      page: target && target.dataset.pageNumber,
      ids: document.querySelectorAll('[id^="page-container-"]').length,
    };
  });
  check(nav.viewer === 'doc-b' && nav.page === '2', `doc-b goToPage(2) scrolls to doc-b's own page 2 (got ${nav.viewer} page ${nav.page})`);
  check(nav.ids === 0, `no duplicate page-container ids (${nav.ids} found)`);

  // ---- initViewers() again leaves running viewers alone ----
  const before = await page.evaluate(() => ({
    canvases: document.querySelectorAll('#flip-pct canvas').length,
    pages: document.querySelectorAll('#doc-a .page-container').length,
  }));
  await page.evaluate(() => { window.__firstViewer = window.BwsPdfViewerWP.activeViewers.get('flip-pct').viewer; window.BwsPdfViewerWP.initViewers(); });
  await page.waitForTimeout(2500);
  const after = await page.evaluate(() => ({
    canvases: document.querySelectorAll('#flip-pct canvas').length,
    pages: document.querySelectorAll('#doc-a .page-container').length,
    same: window.BwsPdfViewerWP.activeViewers.get('flip-pct').viewer === window.__firstViewer,
  }));
  check(after.canvases === before.canvases && after.pages === before.pages && after.same,
    `initViewers() again keeps one viewer each (canvases ${before.canvases}→${after.canvases}, doc-a pages ${before.pages}→${after.pages}, same viewer ${after.same})`);

  if (errors.length) errors.forEach((e) => fail(e));
  console.log('\n=== Audit-fix verification ===');
  results.forEach(([s, m]) => console.log(`  [${s}] ${m}`));
  await browser.close();
  const failed = results.filter((r) => r[0] === 'FAIL').length;
  console.log(failed ? `\n${failed} FAILED` : '\nALL PASSED');
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
