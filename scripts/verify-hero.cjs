const assert = require('node:assert/strict');
const fs = require('node:fs');

async function verifyHero(page) {
  const mobile = page.viewportSize().width <= 700;
  const configured = JSON.parse(fs.readFileSync('src/data/hero-media.json', 'utf8'))[mobile ? 'mobile' : 'desktop'];
  const filmExists = fs.existsSync('public' + configured.src);
  if (!filmExists) {
    assert.equal(await page.locator('.hero-video').count(), 0);
    assert.equal(await page.locator('.motion-toggle').count(), 0);
    assert.ok(await page.locator('.hero-media img').evaluate(image => image.complete && image.naturalWidth > 0));
    return {
      status: 'blocked',
      reason: fs.existsSync('research/video-candidates/manifest.json')
        ? 'Owner-provided clips are available for local comparison; no final 1080p hero has been selected.'
        : 'No final cinematic film has been installed.',
      posterFallback: 'passed',
      playback: 'not verified: actual film unavailable',
    };
  }

  await page.waitForFunction(() => {
    const video = document.querySelector('.hero-video');
    return video && !video.paused && video.readyState >= 2 && video.currentTime > 0.1;
  }, null, { timeout: 30000 });
  const metadata = await page.locator('.hero-video').evaluate(video => ({
    width: video.videoWidth, height: video.videoHeight, duration: video.duration,
    muted: video.muted, loop: video.loop, inline: video.playsInline,
    src: new URL(video.currentSrc).pathname,
    revision: new URL(video.currentSrc).searchParams.get('v'),
    decodedFrames: video.getVideoPlaybackQuality().totalVideoFrames,
  }));
  assert.equal(metadata.revision, configured.revision, 'The current video revision must be loaded');
  assert.equal(metadata.width, configured.width, 'The configured video must be selected');
  assert.equal(metadata.height, configured.height, 'The configured video dimensions are required');
  assert.equal(metadata.src, configured.src);
  assert.ok(Number.isFinite(metadata.duration) && metadata.duration > 0, 'Film must have a finite positive duration');
  assert.ok(metadata.muted && metadata.loop && metadata.inline, 'Muted inline looping is required');
  assert.ok(metadata.decodedFrames > 0, 'Browser must decode real video frames');
  await page.waitForFunction(initialFrames => {
    return document.querySelector('.hero-video').getVideoPlaybackQuality().totalVideoFrames > initialFrames + 5;
  }, metadata.decodedFrames);
  await page.locator('.motion-toggle').click();
  await page.waitForFunction(() => document.querySelector('.hero-video').paused);
  const pausedTime = await page.locator('.hero-video').evaluate(video => video.currentTime);
  await page.waitForTimeout(250);
  assert.ok(Math.abs(await page.locator('.hero-video').evaluate(video => video.currentTime) - pausedTime) < .05);
  assert.equal(await page.locator('.motion-toggle').textContent(), 'Redă');
  await page.locator('.motion-toggle').click();
  await page.waitForFunction(time => {
    const video = document.querySelector('.hero-video');
    return !video.paused && video.currentTime !== time;
  }, pausedTime);
  await page.waitForFunction(() => document.querySelector('.motion-toggle')?.textContent === 'Pauză');
  assert.equal(await page.locator('.motion-toggle').textContent(), 'Pauză');
  await page.locator('.hero-video').evaluate(video => new Promise(resolve => {
    video.addEventListener('seeked', resolve, { once: true });
    video.currentTime = video.duration - 0.3;
  }));
  await page.waitForFunction(() => {
    const video = document.querySelector('.hero-video');
    return !video.paused && video.currentTime > 0.05 && video.currentTime < 2;
  }, null, { timeout: 10000 });
  return { status: 'passed', ...metadata, checks: ['autoplay', 'decoded frames', 'pause/resume', 'loop boundary'] };
}

module.exports = { verifyHero };
