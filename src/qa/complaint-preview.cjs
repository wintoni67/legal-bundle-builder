// Offline E06 reproduction. Native scrollbars must consume layout space.
// node src/qa/complaint-preview.cjs [path/to/Folio.html]
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const channel = process.env.CHANNEL || 'chrome';
const html = path.resolve(process.argv[2] || path.join(__dirname, '../../index.html'));

(async () => {
  const browser = await chromium.launch({
    channel,
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--force-device-scale-factor=1', '--disable-features=OverlayScrollbar']
  });
  try {
    const p = await browser.newPage({ offline: true, viewport: { width: 1650, height: 900 } });
    const errors = [];
    p.on('pageerror', e => errors.push(e.message));
    p.on('request', r => { if (/^https?:/.test(r.url())) errors.push('HTTP request'); });
    p.on('websocket', () => errors.push('WebSocket request'));
    await p.addInitScript(() => {
      window.previewLoopErrors = 0;
      window.addEventListener('error', e => {
        if (/ResizeObserver/.test(e.message)) ++window.previewLoopErrors;
      });
    });
    const paper = p.locator('#paper');
    const click = action => p.locator('#viewer [data-do="' + action + '"]').click();
    const frames = count => paper.evaluate(async (v, n) => {
      const result = [];
      for (let i = 0; i < n; i++) {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const c = v.querySelector('canvas');
        result.push({
          shape: [c?.offsetWidth, c?.offsetHeight, v.clientWidth, v.clientHeight, v.scrollWidth, v.scrollHeight].join('/'),
          top: v.scrollTop,
          max: v.scrollHeight - v.clientHeight,
          left: v.scrollLeft,
          gutter: v.offsetWidth - v.clientWidth
        });
      }
      return result;
    }, count);
    await p.goto(pathToFileURL(html).href);
    await paper.locator('canvas').waitFor();
    await p.locator('#tabs [data-do=validation]').click();
    const complaint = p.locator('.finding').filter({ hasText: 'E06 · Formal complaint' }).filter({ hasText: 'E09' });
    await complaint.getByRole('button', { name: 'Preview', exact: true }).click();
    await paper.locator('canvas[aria-label="Formal complaint, page 1"]').waitFor();
    await click('next');
    const second = paper.locator('canvas[aria-label="Formal complaint, page 2"]');
    await second.waitFor();
    assert.equal(await p.locator('#viewer [data-do=fit]').innerText(), '100%');
    await click('plus');
    const start = (await frames(12)).at(-1);
    assert(start.gutter > 0 && start.max > 20, 'Test needs a real vertical scrollbar');
    await paper.hover();
    await p.mouse.wheel(0, Math.round(start.max * .9));
    await p.waitForFunction(() => {
      const v = document.querySelector('#paper');
      return v.scrollTop > 0;
    }, null, { timeout: 4000 });
    // Wheel units vary across hosts. Settle at a reproducible 90% even when
    // the physical wheel stepped all the way to the bottom.
    await frames(12);
    await paper.evaluate(v => { v.scrollTop = .9 * (v.scrollHeight - v.clientHeight); });
    const position = (await frames(8)).at(-1);
    const target = position.top / position.max;
    assert(target >= .84 && target < .98, 'Expected near-bottom scroll, away from the exact edge');
    // Check the same reading position after each zoom. Delayed canvas redraws
    // and scrollbar transitions must not reset the scroller or alternate sizes.
    let previous = 125;
    for (const zoom of [125, 150, 175, 150, 125]) {
      if (zoom !== previous) await click(zoom > previous ? 'plus' : 'minus');
      previous = zoom;
      assert.equal(await p.locator('#viewer [data-do=fit]').innerText(), zoom + '%');
      const rows = await frames(32);
      const settled = rows.slice(5);
      const geometry = new Set(settled.map(r => r.shape));
      const scrolls = new Set(settled.map(r => [r.top, r.left].join('/')));
      const worst = Math.max(...rows.map(r => Math.abs(r.top - target * r.max)));
      console.log(channel, 'Validation E06 p.2', zoom + '%', 'layouts', geometry.size,
        'scroll positions', scrolls.size, 'max vertical drift', worst.toFixed(1), 'px');
      if (geometry.size !== 1 || scrolls.size !== 1) errors.push('Oscillation at ' + zoom + '%');
      if (rows.some(r => r.max <= 0 || r.gutter <= 0) || worst > 3) errors.push('Reading position jumped at ' + zoom + '%');
      assert(await second.isVisible(), 'Wrong page or lost preview');
      assert(await complaint.evaluate(el => el.classList.contains('selected')));
    }
    const warnings = await p.evaluate(() => window.previewLoopErrors);
    if (warnings) errors.push(warnings + ' ResizeObserver warnings');
    assert.deepEqual(errors, []);
    console.log('PASS E06 validation preview retained page 2 and scroll position throughout zoom changes.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
