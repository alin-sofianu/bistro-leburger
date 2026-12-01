import fs from 'node:fs'
import crypto from 'node:crypto'

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'))
const baseline = read('artifacts/audit/baseline/summary.json')
const project = read('artifacts/audit/project-retest/summary.json')
const mobile = read('artifacts/audit/mobile-pages/summary.json').map(page => page.route === project.route ? project : page)
const desktop = read('artifacts/audit/desktop-pages/summary.json')
const usability = read('artifacts/audit/usability/results.json')
const interactions = read('artifacts/audit/interactions/results.json')
const accessibility = read('artifacts/audit/desktop-pages/accessibility.json')
const menu = read('src/data/menu.json')
const video = fs.readFileSync('public/videos/1.mp4')
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const names = { '/': 'Homepage', '/meniu/': 'Menu', '/contact/': 'Contact', '/proiect-fuziune-market-prod-market-impact/': 'Merger document', '/politica-de-confidentialitate/': 'Privacy' }
const missingPrices = menu.flatMap(group => group.items.filter(item => item.priceValue == null && !group.sharedInfo).map(item => item.name))
const missingNutrition = menu.flatMap(group => group.items.filter(item => !item.nutrition).map(item => item.name))
const summary = {
  createdAt: new Date().toISOString(),
  scope: 'Local production build; browser emulation only. No deployment, physical-device testing or field Core Web Vitals.',
  baseline, mobile, desktop,
  checks: { usability: usability.checks.length, interactions: interactions.checks.length, passed: usability.passed && interactions.passed, automatedAccessibilityViolations: accessibility.reduce((sum, page) => sum + page.violations.length, 0) },
  profiles: usability.profiles,
  limitations: usability.limitations,
  video: { file: 'public/videos/1.mp4', bytes: video.length, sha256: crypto.createHash('sha256').update(video).digest('hex'), resolution: '1280×720', playbackRate: 1, loopSeconds: 7.856667, unchanged: true },
  contentFollowups: { hours: 'Website source: daily 09:30–23:00. Owner-provided Google Maps snapshot: closes at midnight. Confirm before publishing.', missingPrices, missingNutrition },
}
fs.writeFileSync('artifacts/audit/launch-audit.json', JSON.stringify(summary, null, 2) + '\n')
const rows = mobile.map(page => {
  const other = desktop.find(item => item.route === page.route)
  const folder = page.route === project.route ? 'project-retest' : 'mobile-pages'
  const slug = page.route.replaceAll('/', '') || 'home'
  return `<tr><th scope="row">${escape(names[page.route])}</th><td><a href="${folder}/lighthouse-mobile-${slug}.html">${page.scores.performance}</a></td><td><a href="desktop-pages/lighthouse-desktop-${slug}.html">${other.scores.performance}</a></td><td>${page.scores.accessibility}</td><td>${page.scores['best-practices']}</td><td>${page.scores.seo}</td><td>${escape(page.metrics['largest-contentful-paint'])}</td><td>${escape(page.metrics['cumulative-layout-shift'])}</td></tr>`
}).join('\n')
const list = items => items.map(item => `<li>${escape(item)}</li>`).join('')
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bistro Le Burger — local launch audit</title><style>
:root{font-family:system-ui,sans-serif;color:#233e32;background:#faf8f1;line-height:1.6}body{max-width:1100px;margin:auto;padding:32px 20px 72px}h1,h2{line-height:1.2}h1{font-size:clamp(2rem,6vw,3.2rem)}h2{margin-top:36px}a{color:#235a3d;text-underline-offset:3px}.lead{font-size:1.15rem}.notice{padding:16px 20px;background:#e6edce;border-left:5px solid #365139}.table-wrap{overflow:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{padding:12px;border:1px solid #8b9b75;text-align:left}thead{background:#e6edce}tbody th{min-width:150px}code{overflow-wrap:anywhere}li{margin-bottom:7px}details{border:1px solid #8b9b75;padding:12px 16px;margin:12px 0}summary{cursor:pointer;font-weight:600}small{color:#59634f}.screens{display:flex;gap:16px;flex-wrap:wrap}.screens a{border:1px solid #8b9b75;padding:8px 12px}a:focus-visible,summary:focus-visible{outline:3px solid #aa482b;outline-offset:4px}
</style></head><body>
<p>BISTRO LE BURGER · ${escape(summary.createdAt.slice(0, 10))}</p><h1>Local launch audit</h1>
<p class="lead">The emulated-browser audit is complete. All five pages score 95–100 for mobile performance and 100 in every desktop category. The usability suites passed ${summary.checks.usability + summary.checks.interactions} checks.</p>
<p class="notice">No deployment or physical-device testing was performed. Safari video playback remains unverified: Windows WebKit rejects the selected H.264 file with media error 4. Its poster fallback works. The same original file decodes, autoplays, loops and responds to pause/resume in Chromium.</p>
<h2>Performance, accessibility and SEO</h2>
<p>Production files were served temporarily on loopback with gzip, byte-range video responses and isolated browser profiles. Mobile Lighthouse uses simulated throttling. Desktop uses a 1440×1000 viewport, 40 ms RTT, 10 Mbps throughput and no CPU slowdown. Scores are lab measurements; <a href="https://developer.chrome.com/docs/lighthouse/performance/performance-scoring">Lighthouse scores vary between runs</a>.</p>
<div class="table-wrap"><table><thead><tr><th scope="col">Page</th><th scope="col">Mobile perf.</th><th scope="col">Desktop perf.</th><th scope="col">Accessibility</th><th scope="col">Best practices</th><th scope="col">SEO</th><th scope="col">Mobile LCP</th><th scope="col">Mobile CLS</th></tr></thead><tbody>${rows}</tbody></table></div>
<p><small>Accessibility, best-practice and SEO scores are 100 in both form factors. Score links open the full Lighthouse reports. The merger row uses the retest after its layout-shift fix; other mobile rows use the full-page run.</small></p>
<h2>Changes made during the audit</h2><ul>
<li>Added an accessible, 44 px pause/resume control to the hero. Persistent manual pause, offscreen pausing and reduced-motion behavior were verified. A visible way to stop ongoing motion addresses <a href="https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide">WCAG’s pause/stop/hide requirement</a>.</li>
<li>Loaded the full menu and nutrition modal code only on the menu page. Homepage preview prices still derive from the same menu source. Initial JavaScript fell from 414.6 KB to 266.2 KB, about 36%.</li>
<li>Converted the complete local Alfa Slab One and DM Sans fonts to WOFF2 and preloaded them. Combined font file size fell from 337.5 KB to 123.7 KB; source fonts and licenses remain available.</li>
<li>Added responsive 480/720/1100 px food images, compressed supporting photographs and changed the matching hero poster from 69.5 KB JPEG to 43.4 KB WebP.</li>
<li>Corrected route-specific Twitter titles/descriptions. Canonicals, page descriptions, Open Graph images, Romanian language, restaurant structured data, sitemap and all five static entry points passed integrity checks.</li>
<li>Replaced decorative text stars with SVG to prevent emoji rendering in WebKit.</li>
<li>Reserved space while the merger document loads. Its mobile CLS fell from 0.417 to 0 and its performance score rose from 80 to 99. All nine original legal tables and the public source document are preserved.</li>
</ul>
<p>Homepage mobile performance improved from ${baseline.scores.performance} to ${mobile[0].scores.performance}; LCP improved from ${escape(baseline.metrics['largest-contentful-paint'])} to ${escape(mobile[0].metrics['largest-contentful-paint'])}, with ${escape(mobile[0].metrics['total-blocking-time'])} total blocking time and no measured layout shift.</p>
<h2>Usability and accessibility coverage</h2>
<ul><li>iPhone 13 geometry in Windows WebKit and Chromium; Pixel 7 in Chromium; both phone landscapes; 768×1024 tablet and 1440×1000 desktop.</li><li>All five pages at 320 px width, plus a 720×500 CSS viewport equivalent to a 1440×1000 desktop at 200% zoom.</li><li>All 18 categories, 150 food cards, 150 corresponding nutrition payloads, shared soup pricing, search and empty results, featured category links, phone and Google Maps direction URLs, and five review highlights.</li><li>Touch category taps, a native emulated Android category swipe, desktop horizontal wheel scrolling, fixed mobile categories, footer clearance, dialog fit, touch close after internal scrolling, backdrop dismissal and scroll restoration.</li><li>Keyboard skip link, category activation, modal focus containment, internal keyboard scrolling, Escape closing and focus restoration.</li><li>Viewport-filling navbar/hero/marquee, transform parallax, normal video speed, decoded frames and native loop boundary in Chromium, pause/resume, offscreen pause, responsive pause persistence, runtime reduced-motion changes, Save-Data and failed-video fallback.</li><li>Zero axe A/AA violations across five pages and three representative open-modal states. This does not certify WCAG conformance or replace assistive-technology testing.</li><li>No runtime exceptions or failed page/asset HTTP responses in the seven-profile usability run.</li></ul>
<p><a href="usability/results.json">655-check usability evidence</a> · <a href="interactions/results.json">20-check touch/keyboard/zoom evidence</a> · <a href="desktop-pages/accessibility.json">Page accessibility results</a> · <a href="launch-audit.json">Consolidated JSON</a></p>
<div class="screens"><a href="usability/iphone13-webkit-home.png">WebKit phone</a><a href="usability/pixel7-chromium-home.png">Chromium phone</a><a href="usability/iphone13-landscape-webkit-home.png">Phone landscape</a><a href="usability/desktop-chromium-home.png">Desktop</a><a href="usability/pixel7-chromium-nutrition.png">Nutrition dialog</a></div>
<h2>Video integrity</h2><p><code>public/videos/1.mp4</code> remains the owner-selected original: 1280×720, ${video.length.toLocaleString('en')} bytes, approximately 7.86 seconds per loop at 1× speed. No trimming, stabilization, upscaling or re-encoding was performed.</p><p><code>SHA-256: ${summary.video.sha256}</code></p>
<h2>Content to confirm before publishing</h2><p>The website source lists daily <strong>09:30–23:00</strong>; the supplied Google Maps snapshot says midnight. The site and structured data retain the source hours pending owner confirmation. Ratings and review counts remain the supplied snapshot, rather than a live feed.</p>
<p>Missing source facts remain absent. Twelve Ciorbe variants share “Ciorba zilei — 26 Lei / 300/100g”; these are not missing prices.</p>
<details><summary>${missingPrices.length} other products without source prices</summary><ul>${list(missingPrices)}</ul></details>
<details><summary>${missingNutrition.length} products without source nutrition data</summary><p>Their dialogs retain available descriptions and direct guests to contact the bistro for dietary information.</p><ul>${list(missingNutrition)}</ul></details>
<h2>Limits and manual launch checks</h2><p>Windows WebKit returned <code>MEDIA_ERR_SRC_NOT_SUPPORTED (4)</code> for this H.264 MP4, despite <code>canPlayType</code> returning “probably”. The working poster fallback and Chromium playback are verified; actual iOS Safari playback is still an open check. <a href="https://playwright.dev/docs/browsers#webkit">Playwright documents that media support depends on the operating system and recommends macOS WebKit for video testing</a>.</p>
<p>After the owner deploys, verify real iPhone/Safari and Android/Chrome playback, touch behavior, virtual keyboard and safe areas. Confirm the host serves the five route directories, a true 404 response, HTTPS, gzip/Brotli for text and byte-range requests for MP4. Set suitable cache policies, including long immutable caching for fingerprinted <code>/assets/</code> files. Current cache warnings describe the temporary audit server’s one-day policy.</p>
<p>No live-host cache/compression behavior, OS dialer handoff, screen-reader session, search indexing or real-user Core Web Vitals was measured. Lab results cannot establish field performance; <a href="https://web.dev/articles/how-to-measure-speed">web.dev explains the distinction between lab and field measurements</a>. The unchanged 2.89 MB video remains the main page-weight cost, and mobile homepage LCP is 2.9 seconds under this simulation.</p>
</body></html>`
fs.writeFileSync('artifacts/audit/launch-audit.html', html)
console.log(JSON.stringify({ report: 'artifacts/audit/launch-audit.html', checks: summary.checks, mobilePerformance: mobile.map(page => [names[page.route], page.scores.performance]), desktopPerformance: desktop.map(page => [names[page.route], page.scores.performance]) }, null, 2))
