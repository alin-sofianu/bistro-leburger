import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { serveProductionBuild } from './lib/production-server.mjs'

const require = createRequire(import.meta.url)
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const output = path.resolve('artifacts/audit/interactions')
fs.mkdirSync(output, { recursive: true })
const { server, origin } = await serveProductionBuild(path.resolve('dist'))
const report = { environment: 'Browser emulation only, isolated production files.', checks: [], passed: false }
const browsers = []
const check = (name, value, detail) => {
  report.checks.push({ name, passed: Boolean(value), detail })
  assert.ok(value, name + ': ' + JSON.stringify(detail))
}
try {
  const chrome = await chromium.launch({ headless: true })
  const safariEngine = await webkit.launch({ headless: true, executablePath: process.env.QA_WEBKIT_PATH || path.resolve('.cache/audit-browsers/webkit-2388/Playwright.exe') })
  browsers.push(chrome, safariEngine)
  for (const profile of [
    { name: 'iphone13-webkit', browser: safariEngine, options: devices['iPhone 13'] },
    { name: 'pixel7-chromium', browser: chrome, options: devices['Pixel 7'] },
  ]) {
    const context = await profile.browser.newContext(profile.options)
    const page = await context.newPage()
    await page.goto(origin + '/meniu/?category=burger', { waitUntil: 'networkidle' })
    await page.locator('.menu-item').first().waitFor()
    const pizza = page.getByRole('button', { name: 'Pizza', exact: true })
    await pizza.tap()
    await page.waitForFunction(() => document.querySelector('.category-heading h2')?.textContent === 'Pizza')
    check(`${profile.name} native category tap`, await pizza.getAttribute('aria-pressed') === 'true')
    await page.getByRole('textbox').fill('pizza gyros')
    await page.locator('.nutrition-trigger').tap()
    await page.locator('#nutrition-dialog[open]').waitFor()
    const modalBounds = await page.locator('#nutrition-dialog').boundingBox()
    check(`${profile.name} fullscreen food details`, Math.abs(modalBounds.x) < 1 && Math.abs(modalBounds.y) < 1 && Math.abs(modalBounds.width - page.viewportSize().width) < 1 && Math.abs(modalBounds.height - page.viewportSize().height) < 1, modalBounds)
    const before = await page.evaluate(() => scrollY)
    await page.locator('.nutrition-dialog-body').evaluate(element => { element.scrollTop = element.scrollHeight })
    await page.locator('.nutrition-dialog-close').tap()
    await page.locator('#nutrition-dialog[open]').waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.body.style.overflow !== 'hidden')
    const after = await page.evaluate(() => ({ overflow: document.body.style.overflow, scrollY }))
    check(`${profile.name} touch close after internal scrolling`, after.overflow !== 'hidden' && Math.abs(after.scrollY - before) < 2, { before, after })
    await page.locator('.nutrition-trigger').tap()
    await page.locator('#nutrition-dialog[open]').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('#nutrition-dialog[open]').waitFor({ state: 'hidden' })
    check(`${profile.name} fullscreen Escape dismissal`, await page.locator('#nutrition-dialog[open]').count() === 0)
    if (profile.name === 'pixel7-chromium') {
      const bar = page.locator('.category-list')
      await bar.evaluate(element => { element.scrollLeft = 0 })
      const bounds = await bar.boundingBox()
      const session = await context.newCDPSession(page)
      const y = bounds.y + bounds.height / 2
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 350, y }] })
      for (const x of [300, 250, 200, 150, 100, 55]) await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] })
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await page.waitForTimeout(150)
      check('Pixel emulated native touch swipe scrolls category strip', await bar.evaluate(element => element.scrollLeft > 0))
      await session.detach()
    }
    await context.close()
  }

  const context = await chrome.newContext({ viewport: { width: 1440, height: 1000 } })
  const page = await context.newPage()
  await page.goto(origin, { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  check('Skip link first in keyboard order', await page.locator('.skip-link').evaluate(element => element === document.activeElement))
  await page.keyboard.press('Enter')
  check('Skip link reaches main content', await page.evaluate(() => location.hash === '#main'))
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.getByRole('button', { name: 'Pauză film de fundal' }).click()
  await page.evaluate(() => scrollTo({ top: 1500, behavior: 'instant' }))
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
  await page.setViewportSize({ width: 390, height: 844 })
  check('Manual video pause survives scroll and resize', await page.locator('.hero-video').evaluate(video => video.paused))
  await page.getByRole('button', { name: 'Redă filmul de fundal' }).click()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.hero-video').waitFor({ state: 'detached' })
  check('Runtime reduced motion stops and removes video', await page.locator('.hero-video').count() === 0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForFunction(() => !document.querySelector('.hero-video')?.paused)
  check('Runtime motion preference can resume video', await page.locator('.hero-video').evaluate(video => !video.paused))

  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto(origin + '/meniu/', { waitUntil: 'networkidle' })
  const burger = page.getByRole('button', { name: 'Burger', exact: true })
  await burger.focus()
  await page.keyboard.press('Space')
  check('Keyboard activates categories', await burger.getAttribute('aria-pressed') === 'true')
  await page.locator('.nutrition-trigger').first().focus()
  await page.keyboard.press('Enter')
  await page.locator('#nutrition-dialog[open]').waitFor()
  const body = page.locator('.nutrition-dialog-body')
  await body.focus()
  await page.keyboard.press('End')
  check('Keyboard scrolls modal nutrition content', await body.evaluate(element => element.scrollHeight <= element.clientHeight || element.scrollTop > 0))
  await page.keyboard.press('Escape')
  check('Escape restores trigger focus', await page.locator('.nutrition-trigger').first().evaluate(element => element === document.activeElement))
  await context.close()

  // A 1440x1000 desktop at 200% zoom has a 720x500 CSS layout viewport.
  const zoom = await chrome.newContext({ viewport: { width: 720, height: 500 }, deviceScaleFactor: 2 })
  const zoomPage = await zoom.newPage()
  for (const route of ['/', '/meniu/', '/contact/', '/proiect-fuziune-market-prod-market-impact/', '/politica-de-confidentialitate/']) {
    await zoomPage.goto(origin + route, { waitUntil: 'networkidle' })
    await zoomPage.locator('main h1').waitFor()
    const overflow = await zoomPage.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth }))
    check(`200% desktop zoom equivalent reflow ${route}`, overflow.scrollWidth <= overflow.width + 1, overflow)
  }
  await zoom.close()
  report.passed = true
} catch (error) {
  report.error = error.stack
  throw error
} finally {
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  for (const browser of browsers) await browser.close()
  await new Promise(resolve => server.close(resolve))
  console.log(JSON.stringify(report, null, 2))
}
