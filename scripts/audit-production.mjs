import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import zlib from 'node:zlib'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const require = createRequire(import.meta.url)
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')
const output = path.join(root, 'artifacts/audit')
const tools = path.join(root, '.cache/media-tools/node_modules')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core')
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' }
const server = http.createServer((request, response) => {
  let file = path.resolve(dist, '.' + decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
  if (file !== dist && !file.startsWith(dist + path.sep)) { response.writeHead(403).end(); return }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!fs.existsSync(file)) { response.writeHead(404).end('Not found'); return }
  const extension = path.extname(file)
  const bytes = fs.readFileSync(file)
  const headers = { 'Content-Type': mime[extension] || 'application/octet-stream', 'Cache-Control': extension === '.html' ? 'no-cache' : 'public, max-age=86400', 'Accept-Ranges': 'bytes', 'Vary': 'Accept-Encoding' }
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || '')
  if (range) {
    const start = Number(range[1]); const end = range[2] ? Math.min(Number(range[2]), bytes.length - 1) : bytes.length - 1
    if (start > end || start >= bytes.length) { response.writeHead(416, { 'Content-Range': `bytes */${bytes.length}` }).end(); return }
    response.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${bytes.length}`, 'Content-Length': end - start + 1 })
    response.end(bytes.subarray(start, end + 1)); return
  }
  if (/\.(html|js|css|json|svg|xml|txt|ttf)$/.test(file) && request.headers['accept-encoding']?.includes('gzip')) {
    const compressed = zlib.gzipSync(bytes)
    response.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', 'Content-Length': compressed.length })
    response.end(compressed); return
  }
  response.writeHead(200, { ...headers, 'Content-Length': bytes.length })
  response.end(bytes)
})

fs.mkdirSync(output, { recursive: true })
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const origin = `http://127.0.0.1:${server.address().port}`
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
  const auditPage = await auditChrome.newPage()
  console.log('Auditing the local production build with simulated mobile throttling…')
  const result = await lighthouse(origin + '/', { output: 'html', logLevel: 'error', onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'] }, undefined, auditPage)
  fs.writeFileSync(path.join(output, 'lighthouse-mobile.html'), result.report)
  fs.writeFileSync(path.join(output, 'lighthouse-mobile.json'), JSON.stringify(result.lhr, null, 2))
  const summary = {
    environment: 'Local production files with gzip and simulated Lighthouse mobile throttling; not a deployed-site measurement.',
    scores: Object.fromEntries(Object.entries(result.lhr.categories).map(([key, value]) => [key, Math.round(value.score * 100)])),
    metrics: Object.fromEntries(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map(key => [key, result.lhr.audits[key].displayValue])),
    failures: Object.values(result.lhr.audits).filter(audit => audit.score !== null && audit.score < 1 && audit.scoreDisplayMode !== 'informative').map(audit => ({ id: audit.id, score: audit.score, title: audit.title, description: audit.description })),
  }
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(summary, null, 2) + '\n')
  console.log(JSON.stringify(summary, null, 2))
} finally {
  if (auditChrome) await auditChrome.close()
  await new Promise(resolve => server.close(resolve))
}
