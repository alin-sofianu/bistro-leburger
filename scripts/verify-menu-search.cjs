const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

(async () => {
  const { serveProductionBuild } = await import('./lib/production-server.mjs');
  const { server, origin } = await serveProductionBuild(path.resolve('dist'));
  const browsers = [];
  const results = [];
  const menu = JSON.parse(fs.readFileSync('src/data/menu.json', 'utf8'));
  const total = menu.reduce((sum, group) => sum + group.items.length, 0);
  try {
    const chrome = await chromium.launch({ headless: true });
    const safariEngine = await webkit.launch({ headless: true, executablePath: process.env.QA_WEBKIT_PATH || path.resolve('.cache/audit-browsers/webkit-2388/Playwright.exe') });
    browsers.push(chrome, safariEngine);
    for (const profile of [
      { name: 'desktop-chromium', browser: chrome, options: { viewport: { width: 1440, height: 1000 } } },
      { name: 'desktop-webkit', browser: safariEngine, options: { viewport: { width: 1440, height: 1000 } } },
      { name: 'android-chromium', browser: chrome, options: devices['Pixel 7'] },
      { name: 'iphone-webkit', browser: safariEngine, options: devices['iPhone 13'] },
    ]) {
      const page = await profile.browser.newPage(profile.options);
      await page.goto(origin + '/meniu/?category=burger', { waitUntil: 'networkidle' });
      const all = page.getByRole('button', { name: 'Tot meniul', exact: true });
      const burger = page.getByRole('button', { name: 'Burger', exact: true });
      const ciorbe = page.getByRole('button', { name: 'Ciorbe', exact: true });
      const search = page.getByRole('textbox');
      await burger.waitFor();
      assert.equal(await burger.getAttribute('aria-pressed'), 'true', 'Category-only links should still select their category');
      await search.pressSequentially('p');
      assert.equal(await all.getAttribute('aria-pressed'), 'true', 'The first keystroke must select all categories');
      await search.pressSequentially('izza');
      assert.ok(await page.locator('.menu-category').filter({ has: page.getByRole('heading', { name: 'Pizza', exact: true }) }).isVisible(), 'Pizza results should appear after searching from Burger');
      assert.ok(await page.locator('.menu-item h3').filter({ hasText: /^Pizza Gyros$/i }).count() === 1);
      const globalPizzaNames = await page.locator('.menu-item h3').allTextContents();
      await all.click();
      assert.deepEqual(await page.locator('.menu-item h3').allTextContents(), globalPizzaNames, 'Search results must already match the whole-menu results');

      await ciorbe.click();
      assert.equal(await ciorbe.getAttribute('aria-pressed'), 'true');
      await search.fill('carbonara');
      assert.equal(await all.getAttribute('aria-pressed'), 'true', 'Replacing or pasting a query must reset the category');
      assert.ok(await page.locator('.menu-item h3').filter({ hasText: /Spaghetti Carbonara/i }).count() === 1);
      assert.equal(await search.evaluate(element => element === document.activeElement), true, 'Resetting categories must keep input focus');
      await page.locator('.menu-search button').click();
      assert.equal(await all.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.menu-item').count(), total, 'Clearing the search must restore the whole menu');

      await page.evaluate(() => window.scrollTo({ top: 1800, behavior: 'instant' }));
      await burger.click();
      if (profile.options.hasTouch) {
        await page.waitForFunction(() => {
          const controls = document.querySelector('.menu-tools');
          return Math.abs(controls.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(controls).borderTopWidth)) < 2;
        });
      }
      await page.evaluate(() => window.scrollTo({ top: 1000, behavior: 'instant' }));
      await burger.click();
      if (profile.options.hasTouch) {
        await page.waitForFunction(() => {
          const controls = document.querySelector('.menu-tools');
          return Math.abs(controls.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(controls).borderTopWidth)) < 2;
        });
      }
      await search.fill('zzzz-no-dish');
      assert.equal(await all.getAttribute('aria-pressed'), 'true');
      assert.equal(await page.locator('.menu-item').count(), 0);
      assert.ok(await page.locator('.empty-search').isVisible());
      await search.fill('');
      assert.equal(await page.locator('.menu-item').count(), total);
      await page.goto(origin + '/meniu/?category=burger&q=pizza', { waitUntil: 'networkidle' });
      assert.equal(await all.getAttribute('aria-pressed'), 'true', 'Prefilled searches must also search all categories');
      assert.deepEqual(await page.locator('.menu-item h3').allTextContents(), globalPizzaNames);
      results.push({ profile: profile.name, passed: true, products: total, pizzaResults: globalPizzaNames.length });
      await page.close();
    }
    fs.mkdirSync('artifacts/qa', { recursive: true });
    fs.writeFileSync('artifacts/qa/menu-search.json', JSON.stringify({ passed: true, results }, null, 2));
    console.log(JSON.stringify({ passed: true, results }, null, 2));
  } finally {
    for (const browser of browsers) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
