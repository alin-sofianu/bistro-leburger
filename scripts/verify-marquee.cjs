const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const phase = page => page.locator('.taste-strip-viewport').evaluate(element => {
  const track = element.firstElementChild;
  const transform = getComputedStyle(track).transform;
  const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m41;
  const width = track.firstElementChild.getBoundingClientRect().width;
  return { offset: (element.scrollLeft - offset) % width, width, left: element.scrollLeft };
});
const difference = (a, b) => Math.min(Math.abs(a.offset - b.offset), a.width - Math.abs(a.offset - b.offset));

(async () => {
  const { serveProductionBuild } = await import('./lib/production-server.mjs');
  const { server, origin } = await serveProductionBuild(path.resolve('dist'));
  const browsers = [];
  const checks = [];
  const errors = [];
  const output = 'artifacts/qa/marquee';
  fs.mkdirSync(output, { recursive: true });
  try {
    const chrome = await chromium.launch({ headless: true });
    const safariEngine = await webkit.launch({ headless: true, executablePath: process.env.QA_WEBKIT_PATH || path.resolve('.cache/audit-browsers/webkit-2388/Playwright.exe') });
    browsers.push(chrome, safariEngine);
    for (const profile of [
      { name: 'desktop-chromium', browser: chrome, options: { viewport: { width: 1440, height: 1000 } } },
      { name: 'desktop-webkit', browser: safariEngine, options: { viewport: { width: 1440, height: 1000 } } },
      { name: 'tablet-chromium', browser: chrome, options: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true } },
      { name: 'iphone-webkit', browser: safariEngine, options: devices['iPhone 13'] },
      { name: 'android-chromium', browser: chrome, options: devices['Pixel 7'] },
    ]) {
      console.log(`Checking ${profile.name}…`);
      const context = await profile.browser.newContext(profile.options);
      const page = await context.newPage();
      page.on('pageerror', error => errors.push({ profile: profile.name, message: error.message }));
      await page.goto(origin, { waitUntil: 'networkidle' });
      const region = page.locator('.taste-strip-viewport');
      const control = page.locator('.taste-strip-control');
      const track = page.locator('.taste-strip-track');
      const first = await phase(page);
      await page.waitForTimeout(150);
      assert.ok(difference(first, await phase(page)) > 1, 'Marquee should run before pausing');
      await track.evaluate(element => { element.getAnimations()[0].currentTime = 72000; });
      if (!profile.options.hasTouch) {
        await region.hover();
        const hovered = await phase(page);
        await page.waitForTimeout(150);
        assert.ok(difference(hovered, await phase(page)) < 1, 'Hover should freeze playback');
        assert.equal(await region.evaluate(element => getComputedStyle(element).overflowX), 'hidden', 'Hover during playback must not show a scrollbar');
        assert.equal(await control.getAttribute('aria-pressed'), 'false', 'Hover must keep the play state');
      }
      const before = await phase(page);
      if (profile.options.hasTouch) await control.tap();
      else await control.click();
      const after = await phase(page);
      assert.ok(difference(before, after) < 12, `Pause must preserve the visible position: ${JSON.stringify({ before, after })}`);
      assert.equal(await control.getAttribute('aria-pressed'), 'true');
      assert.equal(await region.evaluate(element => getComputedStyle(element).overflowX), 'auto');
      const frozen = await phase(page);
      await page.waitForTimeout(120);
      assert.ok(difference(frozen, await phase(page)) < 1, 'Paused strip should stay still');

      if (!profile.options.hasTouch) {
        const bounds = await region.boundingBox();
        const y = bounds.y + bounds.height / 2 - 5;
        const left = await region.evaluate(element => element.scrollLeft);
        await page.mouse.move(bounds.x + 450, y);
        await page.mouse.down();
        await page.mouse.move(bounds.x + 210, y, { steps: 12 });
        await page.mouse.up();
        assert.ok(await region.evaluate(element => element.scrollLeft) > left + 200, 'Mouse drag should move the strip');
        assert.equal(new URL(page.url()).pathname, '/', 'Dragging a link must not navigate');
        const scrollY = await page.evaluate(() => window.scrollY);
        const wheelStart = await region.evaluate(element => element.scrollLeft);
        await page.mouse.wheel(0, 180);
        await page.waitForTimeout(80);
        assert.ok(await region.evaluate(element => element.scrollLeft) > wheelStart + 100, 'Wheel should scroll horizontally');
        assert.equal(await page.evaluate(() => window.scrollY), scrollY, 'Page must stay still during wheel scrolling');
      } else if (profile.browser === chrome) {
        const session = await context.newCDPSession(page);
        const bounds = await region.boundingBox();
        const y = bounds.y + bounds.height / 2 - 5;
        const x = Math.min(bounds.width - 30, 330);
        const left = await region.evaluate(element => element.scrollLeft);
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (const move of [30, 60, 90, 120, 160, 210]) {
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - move, y }] });
          await page.waitForTimeout(20);
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(180);
        assert.ok(await region.evaluate(element => element.scrollLeft) > left + 100, 'Native touch swipe should move the strip');
        assert.equal(new URL(page.url()).pathname, '/', 'Swiping a link must not navigate');
        // Stop touch momentum before testing the resume boundary.
        await region.evaluate(element => { const left = element.scrollLeft; element.scrollTo({ left, behavior: 'instant' }); });
        await session.detach();
      } else {
        await region.evaluate(element => { element.scrollLeft += 200; });
        assert.ok((await phase(page)).left > frozen.left + 150, 'WebKit touch profile supports native overflow scrolling');
      }

      await region.focus();
      const keyStart = await region.evaluate(element => element.scrollLeft);
      await page.keyboard.press('ArrowRight');
      assert.ok(await region.evaluate(element => element.scrollLeft) > keyStart + 90, 'Keyboard should scroll the strip');
      await page.screenshot({ path: `${output}/${profile.name}-paused.png` });
      await control.focus();
      await page.mouse.move(0, 0);
      if (!profile.options.hasTouch) await control.hover();
      const resumeStart = await phase(page);
      await page.keyboard.press('Enter');
      assert.equal(await control.getAttribute('aria-pressed'), 'false');
      const resumed = await phase(page);
      assert.ok(difference(resumeStart, resumed) < 12, `Resume must preserve position: ${JSON.stringify({ resumeStart, resumed })}`);
      assert.equal(await region.evaluate(element => getComputedStyle(element).overflowX), 'hidden', 'Play state must hide the scrollbar again');
      if (!profile.options.hasTouch) {
        await page.waitForTimeout(150);
        assert.ok(difference(resumed, await phase(page)) < 1, 'Playback should stay frozen while hovered after resuming');
        await page.mouse.move(0, 0);
      }
      await page.waitForTimeout(180);
      assert.ok(difference(resumed, await phase(page)) > 1, 'Marquee should move after resuming');
      await page.keyboard.press('Enter');
      await region.locator('.taste-strip-group').first().locator('a').first().click();
      await page.waitForURL('**/meniu/?category=ciorbe');
      await page.locator('.menu-category').first().waitFor();
      assert.equal(await page.locator('.menu-category').count(), 1);
      checks.push({ profile: profile.name, passed: true, interactions: profile.options.hasTouch ? profile.browser === chrome ? 'native touch swipe' : 'touch tap and native scroll offset' : 'mouse drag and wheel', pauseContinuityPx: difference(before, after), resumeContinuityPx: difference(resumeStart, resumed) });
      await context.close();
    }
    const keyboard = await chrome.newContext({ viewport: { width: 1440, height: 1000 } });
    const keyboardPage = await keyboard.newPage();
    await keyboardPage.goto(origin, { waitUntil: 'networkidle' });
    const keyboardRegion = keyboardPage.locator('.taste-strip-viewport');
    const links = await keyboardRegion.locator('.taste-strip-group').first().locator('a').evaluateAll(elements => elements.map(element => element.href));
    await keyboardRegion.focus();
    assert.equal(await keyboardRegion.evaluate(element => getComputedStyle(element).overflowX), 'hidden', 'Keyboard focus in play state must not show a scrollbar');
    for (const href of links) {
      await keyboardPage.keyboard.press('Tab');
      const active = await keyboardPage.evaluate(() => {
        const element = document.activeElement;
        const bounds = element.getBoundingClientRect();
        const region = element.closest('.taste-strip-viewport').getBoundingClientRect();
        return { href: element.href, visible: bounds.left >= region.left - 1 && bounds.right <= region.right + 1, left: bounds.left, right: bounds.right, regionLeft: region.left, regionRight: region.right };
      });
      assert.equal(active.href, href);
      assert.ok(active.visible, `Keyboard focus should reveal each category link: ${JSON.stringify(active)}`);
    }
    await keyboardPage.keyboard.press('Tab');
    assert.equal(await keyboardPage.locator('.taste-strip-control').evaluate(element => element === document.activeElement), true);
    await keyboardPage.keyboard.press('Enter');
    const axePath = path.resolve('.cache/media-tools/node_modules/axe-core/axe.min.js');
    if (fs.existsSync(axePath)) {
      await keyboardPage.evaluate(() => document.querySelectorAll('[data-reveal]').forEach(element => element.classList.add('revealed')));
      await keyboardPage.waitForTimeout(1000);
      await keyboardPage.addScriptTag({ path: axePath });
      const violations = await keyboardPage.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map(issue => ({ id: issue.id, targets: issue.nodes.map(node => node.target) })));
      assert.deepEqual(violations, [], 'Paused band should have no automated A/AA violations');
    }
    await keyboard.close();
    const reduced = await chrome.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const page = await reduced.newPage();
    await page.goto(origin, { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.taste-strip-control').isVisible(), false);
    assert.equal(await page.locator('.taste-strip-track').evaluate(element => getComputedStyle(element).animationName), 'none');
    await page.locator('.taste-strip-viewport').focus();
    await page.keyboard.press('ArrowRight');
    assert.ok(await page.locator('.taste-strip-viewport').evaluate(element => element.scrollLeft) > 90);
    await reduced.close();
    assert.deepEqual(errors, []);
    fs.writeFileSync(`${output}/results.json`, JSON.stringify({ passed: true, checks, keyboardCategoryLinks: links.length, reducedMotion: 'passed', errors }, null, 2));
    console.log(JSON.stringify({ passed: true, checks, keyboardCategoryLinks: links.length, reducedMotion: 'passed', errors }, null, 2));
  } finally {
    for (const browser of browsers) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
