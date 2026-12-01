const fs = require('fs');
const assert = require('node:assert/strict');
const menu = JSON.parse(fs.readFileSync('src/data/menu.json', 'utf8'));
const app = fs.readFileSync('src/App.jsx', 'utf8') + fs.readFileSync('src/components/MenuPage.jsx', 'utf8');
const media = JSON.parse(fs.readFileSync('src/data/hero-media.json', 'utf8'));
for (const item of Object.values(media)) {
  for (const file of [item.src, item.poster]) assert.ok(fs.existsSync('dist' + file), `Missing hero asset ${file}`);
}
for (const file of fs.readdirSync('dist/assets').filter(name => name.endsWith('.js'))) {
  const code = fs.readFileSync('dist/assets/' + file, 'utf8');
  assert.ok(!code.includes('Hero video preview') && !code.includes('video-candidates/manifest.json'), 'Temporary comparison controls must not ship');
}
assert.ok(fs.readFileSync('dist' + media.desktop.src).equals(fs.readFileSync('public' + media.desktop.src)), 'The hero video must be copied into the build without changes');
const files = [...app.matchAll(/(?:src|srcSet)="(\/[^"?]+)"/g)].map(m => m[1]);
files.push('/fonts/alfa-slab-one.woff2', '/fonts/dm-sans.woff2');
for (const name of ['gourmet', 'pizza', 'pasta']) for (const width of [480, 720]) files.push(`/images/${name}-${width}.webp`);
files.push(...menu.flatMap(c => c.items).filter(i => i.image).map(i => i.localImage));
for (const file of files) assert.ok(fs.existsSync('dist' + file), `Missing asset ${file}`);
for (const route of ['', 'meniu/', 'contact/', 'proiect-fuziune-market-prod-market-impact/', 'politica-de-confidentialitate/']) {
  const html = fs.readFileSync(`dist/${route}index.html`, 'utf8');
  assert.ok(html.includes(`rel="canonical" href="https://www.bistroleburger.ro/${route}"`), `Canonical incorrect: ${route}`);
  assert.ok(html.includes('lang="ro"'));
  assert.ok(html.includes('og:image'));
  assert.ok(html.includes('application/ld+json'));
  const title = html.match(/<title>(.*?)<\/title>/)[1];
  const twitterTitle = html.match(/<meta name="twitter:title" content="([^"]*)"/)[1];
  assert.ok(!route || twitterTitle === title, `Social title incorrect: ${route}`);
  assert.ok(html.includes('name="twitter:description"'));
}
assert.equal(menu.length, 18);
assert.equal(menu.reduce((sum,c) => sum+c.items.length, 0), 150);
assert.equal(fs.readFileSync('dist/documents/proiect-fuziune.html', 'utf8'), fs.readFileSync('src/data/project.html', 'utf8'));
for (const name of ['og-image.jpg', 'favicon.svg', 'robots.txt', 'sitemap.xml', '404.html']) assert.ok(fs.existsSync('dist/' + name));
console.log('Build integrity passed: all images, 5 page entry points, canonical metadata, legal document, favicon, OG image and sitemap.');
