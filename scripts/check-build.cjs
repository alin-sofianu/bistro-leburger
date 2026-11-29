const fs = require('fs');
const assert = require('node:assert/strict');
const menu = JSON.parse(fs.readFileSync('src/data/menu.json', 'utf8'));
const app = fs.readFileSync('src/App.jsx', 'utf8');
const media = JSON.parse(fs.readFileSync('src/data/hero-media.json', 'utf8'));
for (const item of Object.values(media)) {
  for (const file of [item.src, item.poster]) assert.ok(fs.existsSync('dist' + file), `Missing hero asset ${file}`);
}
for (const file of fs.readdirSync('dist/assets').filter(name => name.endsWith('.js'))) {
  const code = fs.readFileSync('dist/assets/' + file, 'utf8');
  assert.ok(!code.includes('Hero video preview') && !code.includes('video-candidates/manifest.json'), 'Temporary comparison controls must not ship');
}
if (fs.existsSync('public/videos/bistro-hero.mp4')) {
  assert.ok(fs.existsSync('dist/videos/bistro-hero.mp4'), 'Generated hero film must be included in the build');
  assert.ok(fs.statSync('dist/videos/bistro-hero.mp4').size > 0, 'Hero film must not be empty');
}
const files = [...app.matchAll(/(?:src|srcSet)="(\/[^"?]+)"/g)].map(m => m[1]);
files.push(...menu.flatMap(c => c.items).filter(i => i.image).map(i => i.localImage));
for (const file of files) assert.ok(fs.existsSync('dist' + file), `Missing asset ${file}`);
for (const route of ['', 'meniu/', 'contact/', 'proiect-fuziune-market-prod-market-impact/', 'politica-de-confidentialitate/']) {
  const html = fs.readFileSync(`dist/${route}index.html`, 'utf8');
  assert.ok(html.includes(`rel="canonical" href="https://www.bistroleburger.ro/${route}"`), `Canonical incorrect: ${route}`);
  assert.ok(html.includes('lang="ro"'));
  assert.ok(html.includes('og:image'));
  assert.ok(html.includes('application/ld+json'));
}
assert.equal(menu.length, 18);
assert.equal(menu.reduce((sum,c) => sum+c.items.length, 0), 136);
assert.equal(fs.readFileSync('dist/documents/proiect-fuziune.html', 'utf8'), fs.readFileSync('src/data/project.html', 'utf8'));
for (const name of ['og-image.jpg', 'favicon.svg', 'robots.txt', 'sitemap.xml', '404.html']) assert.ok(fs.existsSync('dist/' + name));
console.log('Build integrity passed: all images, 5 page entry points, canonical metadata, legal document, favicon, OG image and sitemap.');
