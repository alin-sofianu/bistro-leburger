const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const origin = process.env.QA_ORIGIN || 'http://localhost:5173';
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/video-candidates');
const candidates = JSON.parse(fs.readFileSync(path.join(root, 'research/video-candidates/manifest.json'), 'utf8'));

async function waitForPlayback(page, filename) {
  await page.waitForFunction(name => {
    const element = document.querySelector('.hero-video');
    return element && element.currentSrc && decodeURIComponent(new URL(element.currentSrc).pathname).endsWith(name)
      && !element.paused && element.currentTime > .05 && element.readyState >= 2;
  }, filename, { timeout: 15000 });
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const results = [];
  try {
    for (const mobile of [false, true]) {
      const context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 }, isMobile: mobile, hasTouch: mobile });
      const page = await context.newPage();
      const errors = [];
      const broken = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => { if (response.status() >= 400) broken.push(`${response.status()} ${response.url()}`); });
      try {
        await page.goto(`${origin}/?video-preview=clip-1`, { waitUntil: 'networkidle' });
        await waitForPlayback(page, candidates[0].filename);
        for (const candidate of candidates) {
          await page.getByRole('button', { name: candidate.label, exact: true }).click();
          await waitForPlayback(page, candidate.filename);
          assert.ok(new URL(page.url()).searchParams.get('video-preview') === candidate.id);
          const video = page.locator('.hero-video');
          const metadata = await video.evaluate(element => ({ width: element.videoWidth, height: element.videoHeight, duration: element.duration, muted: element.muted, inline: element.playsInline, loop: element.loop, decodedFrames: element.getVideoPlaybackQuality().totalVideoFrames }));
          assert.equal(metadata.width, candidate.width);
          assert.equal(metadata.height, candidate.height);
          assert.ok(metadata.muted && metadata.inline && metadata.loop && metadata.decodedFrames > 0);
          const framing = await video.evaluate(element => {
            const box = element.getBoundingClientRect();
            const hero = element.closest('.hero').getBoundingClientRect();
            const scale = Math.max(box.width / element.videoWidth, box.height / element.videoHeight);
            return { visibleSourceWidth: Number(Math.min(1, hero.width / (element.videoWidth * scale)).toFixed(3)) };
          });
          assert.ok(framing.visibleSourceWidth >= (mobile ? .4 : .95), 'Hero should preserve generous video framing');
          await video.evaluate(element => new Promise(resolve => { element.addEventListener('seeked', resolve, { once: true }); element.currentTime = 4; }));
          await page.waitForTimeout(450);
          await page.screenshot({ path: path.join(output, `${candidate.id}-${mobile ? 'mobile' : 'desktop'}.png`) });
          await video.evaluate(element => { element.currentTime = element.duration - .15; });
          await page.waitForFunction(() => document.querySelector('.hero-video').currentTime < 1);
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
          results.push({ id: candidate.id, viewport: mobile ? '390×844' : '1440×1000', ...metadata, ...framing, playback: 'passed', loopWrap: 'passed' });
        }

        if (mobile) await page.getByRole('button', { name: 'Details', exact: true }).click();
        await page.getByRole('button', { name: 'Pause preview', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('.hero-video').paused);
        await page.getByRole('button', { name: 'Play preview', exact: true }).click();
        await page.waitForFunction(() => !document.querySelector('.hero-video').paused);
        await page.getByRole('button', { name: 'Restart', exact: true }).click();
        await page.waitForFunction(() => document.querySelector('.hero-video').currentTime < 1);
        if (mobile) {
          const slider = page.getByRole('slider', { name: 'Mobile crop position' });
          await slider.fill('70');
          assert.equal(new URL(page.url()).searchParams.get('video-focus'), '70');
          assert.ok((await page.locator('.hero-video').evaluate(element => getComputedStyle(element).objectPosition)).startsWith('70%'));
          assert.equal(await page.locator('.hero-video').evaluate(element => element.paused), false, 'Cropping should not restart or pause playback');
        }
        await page.getByRole('button', { name: 'Poster', exact: true }).click();
        await page.locator('.hero-video').waitFor({ state: 'detached' });
        assert.equal(await page.locator('.hero-video').count(), 0);
        assert.equal(await page.locator('.motion-toggle').count(), 0);
        await page.getByRole('button', { name: 'Clip 2', exact: true }).click();
        await waitForPlayback(page, candidates[1].filename);
        await page.getByRole('button', { name: 'Exit', exact: true }).click();
        await page.locator('.hero-preview').waitFor({ state: 'detached' });
        assert.equal(await page.locator('.hero-preview').count(), 0);
        assert.equal(new URL(page.url()).searchParams.has('video-preview'), false);
        assert.equal(await page.locator('.hero-video').count(), 0, 'Exit should restore the unchanged default homepage');
        const newest = candidates.at(-1);
        await page.goto(`${origin}/?video-preview=${newest.id}`, { waitUntil: 'networkidle' });
        await waitForPlayback(page, newest.filename);
        if (mobile) {
          await page.setViewportSize({ width: 320, height: 844 });
          const panelFits = await page.locator('.hero-preview').evaluate(panel => {
            const panelBox = panel.getBoundingClientRect();
            return [...panel.querySelectorAll('button')].every(button => {
              const box = button.getBoundingClientRect();
              return box.left >= panelBox.left && box.right <= panelBox.right;
            });
          });
          assert.ok(panelFits, 'Every comparison choice must fit the preview panel at 320px');
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        }
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.waitForFunction(() => !document.querySelector('.hero-video'));
        assert.deepEqual(errors, []);
        assert.deepEqual(broken, []);
      } finally { await context.close(); }
    }

    const productionFiles = fs.readdirSync(path.join(root, 'dist/assets'));
    for (const name of productionFiles.filter(name => name.endsWith('.js'))) {
      const content = fs.readFileSync(path.join(root, 'dist/assets', name), 'utf8');
      assert.ok(!content.includes('Hero video preview'), 'Comparison UI must not ship in production');
      assert.ok(!content.includes('video-candidates/manifest.json'), 'Candidate URLs must not ship in production');
    }
    assert.ok(!fs.existsSync(path.join(root, 'dist/research')), 'Original candidate clips must not ship in production');
    const below1080 = candidates.filter(clip => clip.width < 1920 || clip.height < 1080);
    const limitations = below1080.length ? [`Below the requested 1080p: ${below1080.map(clip => `${clip.label} (${clip.width}×${clip.height})`).join(', ')}.`] : [];
    limitations.push('Loop playback is verified separately from the visual quality of the join.');
    const report = { passed: true, scope: 'Local comparison of owner-provided videos; no final clip selected.', controls: ['clip selection', 'poster comparison', 'pause/resume', 'restart', 'mobile crop', 'exit preview', 'reduced motion', 'newest clip direct link', '320px comparison panel'], productionIsolation: 'passed', clips: results, limitations };
    fs.writeFileSync(path.join(output, 'result.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify(report, null, 2));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
