const fs = require('node:fs');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const origin = process.env.QA_ORIGIN || 'http://localhost:5173';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelector('.hero-video')?.paused === false);
    assert.equal(await page.locator('.hero-preview').count(), 0);
    await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
    await page.waitForFunction(() => document.querySelector('.hero-video').paused);
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForFunction(() => !document.querySelector('.hero-video').paused);
    await page.getByRole('button', { name: 'Pauză film de fundal' }).click();
    await page.waitForFunction(() => document.querySelector('.hero-video').paused);
    await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }));
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(250);
    assert.equal(await page.locator('.hero-video').evaluate(video => video.paused), true, 'A manual pause must persist');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForFunction(() => {
      const source = document.querySelector('.hero-video')?.currentSrc;
      return source && new URL(source).pathname === '/videos/1.mp4';
    });
    assert.equal(await page.locator('.hero-video').evaluate(video => video.paused), true, 'A manual pause must survive responsive source changes');
    await page.getByRole('button', { name: 'Redă filmul de fundal' }).click();
    await page.waitForFunction(() => !document.querySelector('.hero-video').paused);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('.hero-video').waitFor({ state: 'detached' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.querySelector('.hero-video')?.paused === false);
    await context.route('**/videos/*.mp4*', route => route.fulfill({ status: 404, body: 'QA missing-media check' }));
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.hero-video').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.motion-toggle').count(), 0);
    assert.ok(await page.locator('.hero-media img').evaluate(image => image.complete && image.naturalWidth > 0));
    assert.deepEqual(errors, []);
    const result = { passed: true, checks: ['offscreen pause', 'return-to-hero resume', 'manual pause persists', 'original video on desktop and mobile', 'responsive pause persistence', 'runtime reduced-motion change', 'missing-video poster fallback', 'no comparison controls'] };
    fs.mkdirSync('artifacts/qa', { recursive: true });
    fs.writeFileSync('artifacts/qa/hero-states.json', JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
