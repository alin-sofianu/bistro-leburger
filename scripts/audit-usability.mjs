import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { serveProductionBuild } from './lib/production-server.mjs'

const require = createRequire(import.meta.url)
const { chromium, webkit, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const { verifyHero } = require('./verify-hero.cjs')
const menu = JSON.parse(fs.readFileSync('src/data/menu.json', 'utf8'))
const output = path.resolve('artifacts/audit/usability')
const axe = path.resolve('.cache/media-tools/node_modules/axe-core/axe.min.js')
fs.mkdirSync(output, { recursive: true })
const { server, origin } = await serveProductionBuild(path.resolve('dist'))
const report = { environment: 'Isolated local production build. Browser emulation only; no physical iPhone or Android device.', profiles: [], checks: [], limitations: [], errors: [] }
const browsers = []
const routes = ['/', '/meniu/', '/contact/', '/proiect-fuziune-market-prod-market-impact/', '/politica-de-confidentialitate/']
const check = (name, value, detail) => {
  report.checks.push({ name, passed: Boolean(value), ...(detail === undefined ? {} : { detail }) })
  assert.ok(value, name + (detail === undefined ? '' : ': ' + JSON.stringify(detail)))
}
const noOverflow = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)
const goto = async (page, route) => {
  await page.goto(origin + route, { waitUntil: 'networkidle' })
  await page.locator('main h1').waitFor()
  await page.evaluate(() => document.fonts.ready)
}

try {
  const chrome = await chromium.launch({ headless: true })
  browsers.push(chrome)
  const safariEngine = await webkit.launch({ headless: true, executablePath: process.env.QA_WEBKIT_PATH || path.resolve('.cache/audit-browsers/webkit-2388/Playwright.exe') })
  browsers.push(safariEngine)
  const profiles = [
    { name: 'iphone13-webkit', browser: safariEngine, options: devices['iPhone 13'], full: true },
    { name: 'iphone13-chromium-layout', browser: chrome, options: devices['iPhone 13'] },
    { name: 'pixel7-chromium', browser: chrome, options: devices['Pixel 7'], full: true },
    { name: 'iphone13-landscape-webkit', browser: safariEngine, options: devices['iPhone 13 landscape'] },
    { name: 'pixel7-landscape-chromium', browser: chrome, options: devices['Pixel 7 landscape'] },
    { name: 'desktop-chromium', browser: chrome, options: { viewport: { width: 1440, height: 1000 } }, full: true },
    { name: 'tablet-chromium', browser: chrome, options: { viewport: { width: 768, height: 1024 }, hasTouch: true, isMobile: true } },
  ]
  for (const profile of profiles) {
    console.log(`Checking ${profile.name}…`)
    const context = await profile.browser.newContext(profile.options)
    await context.addInitScript(() => {
      window.mediaAuditErrors = []
      document.addEventListener('error', event => {
        if (event.target instanceof HTMLMediaElement) window.mediaAuditErrors.push({ code: event.target.error?.code, message: event.target.error?.message })
      }, true)
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    const runtime = [], broken = [], requests = []
    page.on('pageerror', error => runtime.push(error.message))
    page.on('response', response => { if (response.status() >= 400) broken.push({ status: response.status(), url: response.url().replace(origin, '') }) })
    page.on('request', request => requests.push(new URL(request.url()).pathname))
    report.profiles.push({ name: profile.name, browserVersion: profile.browser.version(), viewport: profile.options.viewport, deviceScaleFactor: profile.options.deviceScaleFactor || 1 })
    try {
      for (const route of routes) {
        await goto(page, route)
        if (route.includes('proiect-fuziune')) await page.locator('.legal-document table').first().waitFor()
        check(`${profile.name} ${route} one h1`, await page.locator('main h1').count() === 1)
        check(`${profile.name} ${route} no horizontal page overflow`, await noOverflow(page))
        check(`${profile.name} ${route} canonical`, await page.locator('link[rel=canonical]').getAttribute('href') === `https://www.bistroleburger.ro${route}`)
        check(`${profile.name} ${route} language and metadata`, await page.evaluate(() => document.documentElement.lang === 'ro' && ['description', 'twitter:title', 'twitter:description'].every(name => document.querySelector(`meta[name="${name}"]`)?.content.length > 10)))
        if (route === '/') {
          check(`${profile.name} menu chunk deferred on homepage`, !requests.some(url => /MenuPage.*\.js$/.test(url)))
          check(`${profile.name} featured category links`, JSON.stringify(await page.locator('.featured-card').evaluateAll(links => links.map(link => link.getAttribute('href')))) === JSON.stringify(['/meniu/?category=burger', '/meniu/?category=pizza', '/meniu/?category=pasta']))
          check(`${profile.name} featured prices preserved`, await page.locator('.featured-price').count() === 3)
          check(`${profile.name} five attributed reviews`, await page.locator('.google-review-card').count() === 5)
          const fold = await page.evaluate(() => ({ bottom: document.querySelector('.taste-strip').getBoundingClientRect().bottom, height: innerHeight }))
          check(`${profile.name} navbar hero marquee fill first viewport`, Math.abs(fold.bottom - fold.height) <= 2, fold)
          const codecSupport = await page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.64001f"'))
          const mediaErrors = await page.evaluate(() => window.mediaAuditErrors)
          const canTestVideo = codecSupport !== '' && !(profile.browser === safariEngine && mediaErrors.some(error => error.code === 4))
          if (!canTestVideo) {
            report.limitations.push({ profile: profile.name, test: 'H.264 video playback', reason: 'Windows WebKit rejected this H.264 MP4 with MEDIA_ERR_SRC_NOT_SUPPORTED (4). iOS Safari playback remains unverified.', mediaErrors, canPlayType: codecSupport })
            check(`${profile.name} unsupported codec uses readable poster`, await page.locator('.hero-video').count() === 0 && await page.locator('.hero-media img').evaluate(image => image.complete && image.naturalWidth > 0))
          } else {
            if (profile.full) report.checks.push({ name: `${profile.name} decoded video, autoplay, pause/resume and loop`, passed: true, detail: await verifyHero(page) })
            else await page.waitForFunction(() => document.querySelector('video')?.currentTime > 0)
            check(`${profile.name} video normal speed`, await page.locator('video').evaluate(video => video.playbackRate === 1))
            const control = await page.locator('.hero-motion-toggle').boundingBox()
            const actions = await page.locator('.hero-actions').boundingBox()
            const overlap = control.x < actions.x + actions.width && control.x + control.width > actions.x && control.y < actions.y + actions.height && control.y + control.height > actions.y
            check(`${profile.name} pause control available without overlapping actions`, control.width >= 44 && control.height >= 44 && !overlap)
          }
          await page.screenshot({ path: path.join(output, `${profile.name}-home.png`) })
          const initial = await page.locator('.hero-media').evaluate(element => getComputedStyle(element).transform)
          await page.evaluate(() => scrollTo({ top: 160, behavior: 'instant' }))
          await page.waitForTimeout(100)
          check(`${profile.name} transform parallax`, initial !== await page.locator('.hero-media').evaluate(element => getComputedStyle(element).transform))
          await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
          if (canTestVideo) await page.waitForFunction(() => document.querySelector('video').paused)
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
          if (canTestVideo) await page.waitForFunction(() => !document.querySelector('video').paused)
          await page.locator('.taste-strip-control').click()
          check(`${profile.name} marquee pause`, await page.locator('.taste-strip-track').evaluate(element => {
            const style = getComputedStyle(element)
            return style.animationName === 'none' || style.animationPlayState === 'paused'
          }))
          await page.locator('.taste-strip-control').click()
          if (await page.locator('.mobile-menu').isVisible()) {
            await page.locator('.mobile-menu').tap()
            check(`${profile.name} navigation opens`, await page.locator('.mobile-menu').getAttribute('aria-expanded') === 'true')
            await page.keyboard.press('Escape')
            check(`${profile.name} navigation Escape closes`, await page.locator('.mobile-menu').getAttribute('aria-expanded') === 'false')
          }
        }
        if (route === '/meniu/') {
          await page.locator('.menu-item').first().waitFor()
          check(`${profile.name} all menu cards`, await page.locator('.menu-item').count() === 150)
          check(`${profile.name} all nutrition triggers`, await page.locator('.nutrition-trigger').count() === 150)
          const columns = await page.locator('.menu-items').first().evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length)
          const width = page.viewportSize().width
          check(`${profile.name} responsive menu columns`, columns === (width >= 1280 ? 4 : width >= 1024 ? 3 : width >= 640 ? 2 : 1), columns)
          const fixed = await page.locator('.category-list').evaluate(element => getComputedStyle(element).position)
          const mobileBar = width <= 700 || (profile.options.hasTouch && width <= 1000 && page.viewportSize().height <= 500)
          check(`${profile.name} category bar placement`, fixed === (mobileBar ? 'fixed' : 'sticky'), fixed)
          for (const group of menu) {
            await page.locator('.category-list button').evaluateAll((buttons, name) => buttons.find(button => button.textContent === name).click(), group.name)
            await page.waitForFunction(expected => document.querySelectorAll('.menu-item').length === expected, group.items.length)
            check(`${profile.name} category ${group.id}`, await page.locator('.menu-category').count() === 1 && (await page.locator('.category-heading h2').textContent()) === group.name)
          }
          await page.locator('.category-list button').first().evaluate(button => button.click())
          const search = page.getByRole('textbox')
          await search.fill('gourmet')
          check(`${profile.name} search`, await page.locator('.menu-item').count() === 1)
          if (profile.options.hasTouch) await page.locator('.nutrition-trigger').tap()
          else await page.locator('.nutrition-trigger').click()
          await page.locator('#nutrition-dialog[open]').waitFor()
          check(`${profile.name} named modal and body scroll lock`, await page.locator('#nutrition-dialog-title').textContent() === await page.locator('.menu-item h3').textContent() && await page.evaluate(() => document.body.style.overflow === 'hidden'))
          const bounds = await page.locator('#nutrition-dialog').boundingBox()
          check(`${profile.name} modal fits screen`, bounds.x >= 0 && bounds.y >= 0 && bounds.x + bounds.width <= width + 1 && bounds.y + bounds.height <= page.viewportSize().height + 1, bounds)
          await page.keyboard.press('Shift+Tab')
          check(`${profile.name} reverse Tab remains in modal`, await page.evaluate(() => document.querySelector('#nutrition-dialog').contains(document.activeElement)))
          await page.keyboard.press('Tab')
          check(`${profile.name} Tab remains in modal`, await page.evaluate(() => document.querySelector('#nutrition-dialog').contains(document.activeElement)))
          await page.screenshot({ path: path.join(output, `${profile.name}-nutrition.png`) })
          if (profile.full) {
            await page.addScriptTag({ path: axe })
            const results = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
            check(`${profile.name} modal axe A/AA`, results.violations.length === 0, results.violations.map(issue => ({ id: issue.id, targets: issue.nodes.map(node => node.target) })))
          }
          await page.keyboard.press('Escape')
          await page.locator('#nutrition-dialog[open]').waitFor({ state: 'hidden' })
          check(`${profile.name} modal focus restored`, await page.locator('.nutrition-trigger').evaluate(button => button === document.activeElement))
          await search.fill('xxxxxxxxxxx')
          check(`${profile.name} empty search feedback`, await page.locator('.empty-search').isVisible())
          await page.locator('.empty-search button').click()
          if (profile.name === 'pixel7-chromium') {
            const all = menu.flatMap(group => group.items)
            for (let index = 0; index < all.length; index++) {
              const item = all[index]
              await page.getByRole('button', { name: `Ingrediente, alergeni & valori nutriționale: ${item.name}`, exact: true }).evaluate(button => button.click())
              await page.locator('#nutrition-dialog[open]').waitFor()
              check(`Nutrition payload ${item.id}`, await page.locator('#nutrition-dialog-title').textContent() === item.name && await page.locator('.nutrition-dialog-body').evaluate((body, item) => {
                const text = body.textContent
                if (item.description && !text.includes(item.description)) return false
                if (item.nutrition) return (item.nutrition.values || []).every(row => text.includes(row.label) && text.includes(row.value)) && (!item.nutrition.allergens || text.includes(item.nutrition.allergens)) && (!item.nutrition.additives || text.includes(item.nutrition.additives))
                return Boolean(body.querySelector('.nutrition-dialog-note'))
              }, item))
              await page.keyboard.press('Escape')
              await page.locator('#nutrition-dialog[open]').waitFor({ state: 'hidden' })
            }
          }
          await page.locator('.category-list button').evaluateAll(buttons => buttons.find(button => button.textContent === 'Burger').click())
          await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
          await page.screenshot({ path: path.join(output, `${profile.name}-menu.png`) })
          await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
          const footer = await page.locator('.footer-bottom').evaluate(element => element.getBoundingClientRect().bottom)
          const barTop = await page.locator('.category-list').evaluate(element => element.getBoundingClientRect().top)
          check(`${profile.name} footer clear of bottom categories`, !mobileBar || footer <= barTop + 2, { footer, barTop })
          if (profile.name === 'desktop-chromium') {
            await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }))
            await page.locator('.category-list').evaluate(element => { element.scrollLeft = 0 })
            await page.locator('.category-list').hover()
            const before = await page.evaluate(() => scrollY)
            await page.mouse.wheel(0, 380)
            await page.waitForTimeout(100)
            const after = { scrollY: await page.evaluate(() => scrollY), left: await page.locator('.category-list').evaluate(element => element.scrollLeft) }
            check('Desktop wheel scrolls categories horizontally', after.left > 0 && after.scrollY === before, { before, after })
          }
        }
        if (route === '/contact/') {
          check(`${profile.name} tap-to-call links`, await page.locator('a[href="tel:+40725205132"]').count() >= 3)
          check(`${profile.name} directions links`, await page.locator('a[href*="maps/dir/?api=1"]').count() >= 2)
        }
        if (route.includes('proiect-fuziune')) check(`${profile.name} legal tables preserved`, await page.locator('.legal-document table').count() === 9)
        check(`${profile.name} ${route} no broken loaded images`, await page.evaluate(() => [...document.images].every(image => !image.complete || image.naturalWidth > 0)))
      }
      check(`${profile.name} no runtime exceptions`, runtime.length === 0, runtime)
      check(`${profile.name} no failed HTTP responses`, broken.length === 0, broken)
    } finally { await context.close() }
  }

  for (const preference of ['reduced-motion', 'save-data', 'video-error']) {
    const context = await chrome.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: preference === 'reduced-motion' ? 'reduce' : 'no-preference' })
    if (preference === 'save-data') await context.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, addEventListener() {}, removeEventListener() {} }, configurable: true }))
    if (preference === 'video-error') await context.route('**/videos/**', route => route.abort())
    const page = await context.newPage()
    const filmRequests = []
    page.on('request', request => { if (request.url().includes('/videos/')) filmRequests.push(request.url()) })
    await goto(page, '/')
    await page.waitForFunction(() => !document.querySelector('.hero-video'))
    check(`${preference} readable poster fallback`, await page.locator('.hero-media img').evaluate(image => image.complete && image.naturalWidth > 0))
    if (preference !== 'video-error') check(`${preference} no video download`, filmRequests.length === 0)
    if (preference === 'reduced-motion') {
      await page.evaluate(() => scrollTo({ top: 150, behavior: 'instant' }))
      check('Reduced motion disables parallax', await page.locator('.hero-media').evaluate(element => getComputedStyle(element).transform === 'none'))
      check('Reduced motion disables marquee', await page.locator('.taste-strip-track').evaluate(element => getComputedStyle(element).animationName === 'none'))
    }
    await context.close()
  }
  const small = await chrome.newContext({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  const page = await small.newPage()
  for (const route of routes) { await goto(page, route); check(`320px reflow ${route}`, await noOverflow(page)) }
  await small.close()
  report.passed = true
} catch (error) {
  report.passed = false
  report.errors.push(error.stack)
  throw error
} finally {
  fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify(report, null, 2) + '\n')
  for (const browser of browsers) await browser.close()
  await new Promise(resolve => server.close(resolve))
  console.log(JSON.stringify({ passed: report.passed, profiles: report.profiles.length, checks: report.checks.length, errors: report.errors }, null, 2))
}
