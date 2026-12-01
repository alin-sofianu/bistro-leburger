import fs from 'node:fs'
import path from 'node:path'

const routes = [
  { path: 'meniu', title: 'Meniu — Burgeri, pizza & paste | Bistro Le Burger', description: 'Explorează meniul Bistro Le Burger din Râmnicu Vâlcea. Burgeri, pizza, paste, deserturi, ingrediente, alergeni și valori nutriționale.' },
  { path: 'contact', title: 'Contact & program | Bistro Le Burger, Râmnicu Vâlcea', description: 'Rezervări și comenzi la 0725 205 132. Bistro Le Burger, Bulevardul Dem Rădulescu 32, Râmnicu Vâlcea. Program zilnic 09:30–23:00.' },
  { path: 'proiect-fuziune-market-prod-market-impact', title: 'Proiect fuziune Market Prod – Market Impact | Bistro Le Burger', description: 'Proiectul de fuziune prin absorbție al societăților Market Impact S.R.L. și Market Impact Prod S.R.L., publicat la 30.01.2025.' },
  { path: 'politica-de-confidentialitate', title: 'Confidențialitate | Bistro Le Burger', description: 'Informații despre confidențialitate, resursele site-ului și contactul Bistro Le Burger.' },
]
const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
const original = fs.readFileSync('dist/index.html', 'utf8')
for (const route of routes) {
  const url = `https://www.bistroleburger.ro/${route.path}/`
  const html = original.replace(/<title>.*?<\/title>/, `<title>${escape(route.title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*/, `$1${escape(route.description)}`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${escape(route.title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${escape(route.description)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${escape(route.title)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${escape(route.description)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace(/(<link rel="canonical" href=")[^"]*/, `$1${url}`)
    .replace(/\s*<link rel="preload" href="\/images\/hero-[^"]+"[^>]*>/g, '')
  fs.mkdirSync(path.join('dist', route.path), { recursive: true })
  fs.writeFileSync(path.join('dist', route.path, 'index.html'), html)
}
fs.writeFileSync('dist/404.html', original.replace('<meta name="description"', '<meta name="robots" content="noindex" /><meta name="description"'))
console.log('Created static entry points and route-specific SEO metadata for all pages.')
