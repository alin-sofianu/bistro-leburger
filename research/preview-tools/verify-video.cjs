const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

// The synthetic clip only tests the player. It is never saved in public/,
// configured for the website, or presented as the commissioned hero film.
const origin = process.env.QA_ORIGIN || 'http://localhost:5173';
const fixtureUrl = `${origin}/__video_qa__/fixture.webm`;
const output = path.resolve(__dirname, '../artifacts/video-qa');
const checks = [];

async function makeFixture(browser) {
  const page = await browser.newPage();
  try {
    const bytes = await page.evaluate(async () => {
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      const draw = (progress) => {
        ctx.fillStyle = '#233e32';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#d8dfb9';
        ctx.fillRect(progress * 1600, 500, 200, 200);
        ctx.fillStyle = '#faf8f1';
        ctx.font = '60px sans-serif';
        ctx.fillText('QA TEST CLIP — NOT THE HERO FILM', 80, 160);
      };
      draw(0);
      const stream = canvas.captureStream(12);
      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 350000 });
      const chunks = [];
      const finished = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = event => reject(new Error(event.error?.message || 'Fixture recording failed'));
        recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks, { type: 'video/webm' }).arrayBuffer())));
      });
      const start = performance.now();
      const timer = setInterval(() => draw(((performance.now() - start) % 2400) / 2400), 80);
      recorder.start(200);
      await new Promise(resolve => setTimeout(resolve, 2600));
      clearInterval(timer);
      recorder.stop();
      const data = await finished;
      stream.getTracks().forEach(track => track.stop());
      return data;
    });
    return Buffer.from(bytes);
  } finally { await page.close(); }
}

async function contextFor(browser, fixture, options = {}) {
  const context = await browser.newContext({
    viewport: options.mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
    isMobile: Boolean(options.mobile),
    hasTouch: Boolean(options.mobile),
    reducedMotion: options.reduced ? 'reduce' : 'no-preference',
  });
  await context.addInitScript(saveData => {
    const connection = new EventTarget();
    connection.saveData = saveData;
    Object.defineProperty(navigator, 'connection', { configurable: true, value: connection });
    window.__qaConnection = connection;
  }, Boolean(options.saveData));
  const diagnostics = { fixtureRequests: 0, errors: [] };
  await context.route('**/src/App.jsx*', async route => {
    const response = await route.fetch();
    const source = await response.text();
    assert.ok(source.includes('import.meta.env.VITE_HERO_VIDEO'), 'Hero video configuration should be exposed by the development server');
    const body = source.replaceAll('import.meta.env.VITE_HERO_VIDEO', JSON.stringify(options.unconfigured ? '' : fixtureUrl));
    await route.fulfill({ response, body });
  });
  await context.route(fixtureUrl, async route => {
    diagnostics.fixtureRequests++;
    if (options.missing) await route.fulfill({ status: 404, body: 'Deliberately missing QA fixture' });
    else await route.fulfill({ status: 200, contentType: 'video/webm', body: fixture });
  });
  const page = await context.newPage();
  page.on('pageerror', error => diagnostics.errors.push(error.message));
  await page.goto(origin, { waitUntil: 'networkidle' });
  return { context, page, diagnostics };
}

async function assertPoster(page) {
  assert.equal(await page.locator('.hero-video').count(), 0);
  assert.equal(await page.locator('.motion-toggle').count(), 0);
  assert.ok(await page.locator('.hero-media picture img').evaluate(image => image.complete && image.naturalWidth > 0));
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const fixture = await makeFixture(browser);
    fs.writeFileSync(path.join(output, 'player-test-only.webm'), fixture);

    for (const mobile of [false, true]) {
      const { context, page, diagnostics } = await contextFor(browser, fixture, { mobile });
      try {
        await page.waitForFunction(() => {
          const video = document.querySelector('.hero-video');
          return video && !video.paused && video.currentTime > 0.05 && video.readyState >= 2;
        });
        const properties = await page.locator('.hero-video').evaluate(video => ({
          muted: video.muted, autoplay: video.autoplay, loop: video.loop,
          inline: video.playsInline, width: video.videoWidth, height: video.videoHeight,
          poster: video.getAttribute('poster'),
        }));
        assert.deepEqual(properties, { muted: true, autoplay: true, loop: true, inline: true, width: 1920, height: 1080, poster: '/images/hero-poster.jpg' });
        await page.getByRole('button', { name: 'Oprește filmul de fundal' }).click();
        await page.waitForFunction(() => document.querySelector('.hero-video').paused);
        const pausedAt = await page.locator('.hero-video').evaluate(video => video.currentTime);
        await page.waitForTimeout(200);
        assert.ok(Math.abs(await page.locator('.hero-video').evaluate(video => video.currentTime) - pausedAt) < 0.05);
        await page.getByRole('button', { name: 'Pornește filmul de fundal' }).click();
        await page.waitForFunction(() => !document.querySelector('.hero-video').paused);
        await page.locator('.hero-video').evaluate(video => { video.currentTime = video.duration - 0.15; });
        await page.waitForFunction(() => document.querySelector('.hero-video').currentTime < 0.8);
        await page.getByRole('button', { name: 'Oprește filmul de fundal' }).waitFor({ state: 'visible', timeout: 5000 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => !document.querySelector('.hero-video'));
        await assertPoster(page);
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await page.waitForFunction(() => document.querySelector('.hero-video')?.paused === false);
        await page.evaluate(() => { window.__qaConnection.saveData = true; window.__qaConnection.dispatchEvent(new Event('change')); });
        await page.waitForFunction(() => !document.querySelector('.hero-video'));
        await assertPoster(page);
        assert.deepEqual(diagnostics.errors, []);
        checks.push(`${mobile ? 'mobile' : 'desktop'}: muted inline autoplay, 1080p decoding, pause/resume, loop wrap, motion and data-saving changes`);
      } finally { await context.close(); }
    }

    for (const options of [{ reduced: true }, { saveData: true }, { unconfigured: true }]) {
      const { context, page, diagnostics } = await contextFor(browser, fixture, options);
      try {
        await assertPoster(page);
        assert.equal(diagnostics.fixtureRequests, 0, 'Suppressed video should not be downloaded');
        assert.deepEqual(diagnostics.errors, []);
        checks.push(`${Object.keys(options)[0]}: poster fallback, no player control, no video download`);
      } finally { await context.close(); }
    }

    const failed = await contextFor(browser, fixture, { missing: true });
    try {
      await failed.page.waitForFunction(() => !document.querySelector('.hero-video'));
      await assertPoster(failed.page);
      assert.ok(failed.diagnostics.fixtureRequests > 0);
      assert.deepEqual(failed.diagnostics.errors, []);
      checks.push('missing file: restores poster, removes unusable control, no runtime error');
    } finally { await failed.context.close(); }

    const result = {
      passed: true,
      scope: 'Local video-player integration only, using a synthetic QA fixture injected into an isolated browser.',
      realHeroFilm: 'Not generated. Paid video access has not been enabled.',
      publicAssetsChanged: false,
      checks,
    };
    fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
