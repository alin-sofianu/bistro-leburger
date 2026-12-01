import fs from 'node:fs'
import path from 'node:path'
import { serveProductionBuild } from './lib/production-server.mjs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const output = path.resolve(root, process.env.AUDIT_OUTPUT || 'artifacts/audit')
const tools = path.join(root, '.cache/media-tools/node_modules')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')

fs.mkdirSync(output, { recursive: true })
const { server, origin } = await serveProductionBuild(dist)
let auditChrome
try {
  const browser = await chromium.launch({ headless: true })
  const accessibility = []
  try {
    for (const route of ['/', '/meniu/', '/contact/', '/proiect-fuziune-market-prod-market-impact/', '/politica-de-confidentialitate/']) {
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
      await page.goto(origin + route, { waitUntil: 'networkidle' })
      if (route.includes('proiect-fuziune')) await page.locator('.legal-document table').first().waitFor()
      await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach(element => element.classList.add('revealed')))
      await page.waitForTimeout(800)
      await page.addScriptTag({ path: path.join(tools, 'axe-core/axe.min.js') })
      const result = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
      accessibility.push({ route, violations: result.violations.map(issue => ({ id: issue.id, impact: issue.impact, help: issue.help, nodes: issue.nodes.map(node => ({ target: node.target, summary: node.failureSummary })) })), incomplete: result.incomplete.map(issue => issue.id) })
      await page.close()
    }
  } finally { await browser.close() }
  fs.writeFileSync(path.join(output, 'accessibility.json'), JSON.stringify(accessibility, null, 2) + '\n')
  console.log(JSON.stringify({ accessibilityViolations: accessibility.reduce((sum, page) => sum + page.violations.length, 0), details: accessibility.filter(page => page.violations.length) }, null, 2))
  if (accessibility.some(page => page.violations.length)) throw new Error('Accessibility violations found; see artifacts/audit/accessibility.json')

  const lighthouse = (await import(pathToFileURL(path.join(tools, 'lighthouse/core/index.js')))).default
  const auditRequire = createRequire(path.join(tools, 'lighthouse/package.json'))
  const puppeteer = (await import(pathToFileURL(auditRequire.resolve('puppeteer-core')))).default
  const cache = path.join(process.env.LOCALAPPDATA, 'ms-playwright')
  const installed = fs.readdirSync(cache).filter(name => /^chromium_headless_shell-\d+$/.test(name)).sort((a, b) => Number(b.split('-').at(-1)) - Number(a.split('-').at(-1)))[0]
  const chromePath = process.env.QA_CHROME_PATH || [
    path.join(cache, installed, 'chrome-headless-shell-win64/chrome-headless-shell.exe'),
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ].find(file => fs.existsSync(file))
  const userDataDir = fs.mkdtempSync(path.join(root, '.cache/lighthouse-'))
  auditChrome = await puppeteer.launch({ executablePath: chromePath, userDataDir, headless: true, pipe: true, args: ['--no-sandbox', '--use-angle=swiftshader-webgl'] })
  const routes = process.env.AUDIT_ROUTES ? process.env.AUDIT_ROUTES.split(',') : ['/']
  const formFactor = process.env.AUDIT_DESKTOP === '1' ? 'desktop' : 'mobile'
  const summaries = []
  for (const route of routes) {
    const auditPage = await auditChrome.newPage()
    console.log(`Auditing ${route} with Lighthouse ${formFactor} throttling…`)
    const flags = { output: 'html', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] }
    if (formFactor === 'desktop') Object.assign(flags, { formFactor: 'desktop', screenEmulation: { mobile: false, width: 1440, height: 1000, deviceScaleFactor: 1, disabled: false }, throttling: { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 }, emulatedUserAgent: false })
    const result = await lighthouse(origin + route, flags, undefined, auditPage)
    const suffix = routes.length === 1 && route === '/' ? '' : '-' + (route.replaceAll('/', '') || 'home')
    fs.writeFileSync(path.join(output, `lighthouse-${formFactor}${suffix}.html`), result.report)
    fs.writeFileSync(path.join(output, `lighthouse-${formFactor}${suffix}.json`), JSON.stringify(result.lhr, null, 2))
    const summary = {
      route, formFactor,
      environment: `Local production files with gzip and simulated Lighthouse ${formFactor} throttling; not a deployed-site measurement.`,
      scores: Object.fromEntries(Object.entries(result.lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)])),
      metrics: Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map(key => [key, result.lhr.audits[key].displayValue])),
      failures: Object.values(result.lhr.audits).filter(audit => audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== 'informative').map(audit => ({ id: audit.id, score: audit.score, title: audit.title, description: audit.description })),
    }
    summaries.push(summary)
    console.log(JSON.stringify({ route, formFactor, scores: summary.scores, metrics: summary.metrics }, null, 2))
    await auditPage.close()
  }
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(summaries.length === 1 ? summaries[0] : summaries, null, 2) + '\n')
} finally {
  if (auditChrome) await auditChrome.close()
  await new Promise(resolve => server.close(resolve))
}
