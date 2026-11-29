const fs = require('node:fs')
const path = require('node:path')

// Extract the business owner's published content without rewriting facts.
// No dependencies are needed; the small tree reader handles the static source
// markup, including quoted HTML inside the legacy gallery's data attributes.
const root = path.resolve(__dirname, '..')
const sourceDir = path.join(root, 'research')
const outputDir = path.join(root, 'src', 'data')
const entities = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘',
  rdquo: '”', ldquo: '“', times: '×', copy: '©', euro: '€',
}

function decode(value = '') {
  return value.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, entity) => {
    if (entity[0] === '#') {
      const hexadecimal = entity[1].toLowerCase() === 'x'
      const number = Number.parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10)
      return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : whole
    }
    return entities[entity] ?? whole
  })
}

function attributes(tag) {
  const result = {}
  const body = tag.replace(/^<\s*[^\s/>]+/, '').replace(/\/?\s*>$/, '')
  const matcher = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g
  for (const match of body.matchAll(matcher)) {
    result[match[1].toLowerCase()] = decode(match[2] ?? match[3] ?? match[4] ?? '')
  }
  return result
}

function parse(html) {
  const tree = { tag: 'root', attrs: {}, children: [], start: 0, end: html.length }
  const stack = [tree]
  const voids = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'])
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<(?:[^"'>]|"[^"]*"|'[^']*')*>|[^<]+/g
  let match
  while ((match = tokens.exec(html))) {
    const token = match[0]
    const parent = stack[stack.length - 1]
    if (token.startsWith('<!--') || token.startsWith('<!')) continue
    if (!token.startsWith('<')) {
      parent.children.push({ tag: '#text', raw: token, parent })
      continue
    }
    const closing = /^<\//.test(token)
    const tag = token.match(/^<\/?\s*([\w:-]+)/)?.[1].toLowerCase()
    if (!tag) continue
    if (closing) {
      const index = stack.findLastIndex((node) => node.tag === tag)
      if (index > 0) {
        for (const node of stack.splice(index)) node.end = tokens.lastIndex
      }
      continue
    }
    const node = { tag, attrs: attributes(token), children: [], parent, start: match.index, openEnd: tokens.lastIndex, end: tokens.lastIndex }
    parent.children.push(node)
    if (tag === 'script' || tag === 'style') {
      const close = new RegExp(`</${tag}\\s*>`, 'gi')
      close.lastIndex = tokens.lastIndex
      const closeMatch = close.exec(html)
      node.end = closeMatch ? close.lastIndex : html.length
      tokens.lastIndex = node.end
    } else if (!voids.has(tag) && !/\/\s*>$/.test(token)) {
      stack.push(node)
    }
  }
  return tree
}

const classes = (node) => (node.attrs?.class ?? '').split(/\s+/)
const hasClass = (node, name) => classes(node).includes(name)
function all(node, predicate) {
  const found = []
  for (const child of node.children ?? []) {
    if (predicate(child)) found.push(child)
    found.push(...all(child, predicate))
  }
  return found
}
const first = (node, predicate) => all(node, predicate)[0]
function text(node) {
  if (!node) return ''
  if (node.tag === '#text') return decode(node.raw)
  if (['script', 'style'].includes(node.tag)) return ''
  return (node.children ?? []).map(text).join(' ').replace(/\s+/g, ' ').trim()
}
function ancestor(node, predicate) {
  let current = node?.parent
  while (current && !predicate(current)) current = current.parent
  return current
}
const slug = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z\d]+/g, '-').replace(/^-|-$/g, '')

function nutrition(container) {
  if (!container) return null
  const rows = all(container, (node) => node.tag === 'div' && hasClass(node, 'd-flex') && hasClass(node, 'justify-content-between'))
  const values = rows.map((row) => {
    const spans = row.children.filter((node) => node.tag === 'span')
    return { label: text(spans[0]), value: text(spans[1]) }
  }).filter((row) => row.label && row.value)
  const notes = all(container, (node) => node.tag === 'div' && hasClass(node, 'alergeni')).map(text)
  const allergens = notes.filter((note) => /^Alergeni\b/i.test(note)).map((note) => note.replace(/^Alergeni\s*/i, '')).join('; ')
  const additives = notes.filter((note) => /^Aditivi\b/i.test(note)).map((note) => note.replace(/^Aditivi\s*/i, '')).join('; ')
  if (!values.length && !allergens && !additives) return null
  return {
    basis: '100g produs',
    values,
    allergens,
    additives,
    text: [...values.map(({ label, value }) => `${label}: ${value}`), ...notes].join('\n'),
  }
}

function extractMenu() {
  const html = fs.readFileSync(path.join(sourceDir, 'original-menu.html'), 'utf8')
  const tree = parse(html)
  const headers = all(tree, (node) => node.tag === 'div' && hasClass(node, 'card-header') && node.attrs.id?.startsWith('heading-'))
  const categories = headers.map((header) => {
    const card = ancestor(header, (node) => hasClass(node, 'card'))
    const id = header.attrs.id.slice('heading-'.length)
    const name = text(first(header, (node) => node.tag === 'button' && hasClass(node, 'cat-name')))
    const description = text(first(header, (node) => node.tag === 'p'))
    const products = all(card, (node) => node.tag === 'div' && hasClass(node, 'menu-category'))
    const items = products.map((product, index) => {
      const nameNode = first(product, (node) => node.tag === 'p' && hasClass(node, 'fs-22')) ?? first(product, (node) => node.tag === 'p')
      const itemName = text(nameNode)
      const priceText = text(first(product, (node) => node.tag === 'p' && hasClass(node, 'fs-24')))
      const priceMatch = priceText.match(/^(.+?)\s*Lei(?:\s*\/\s*(.+))?$/i)
      const price = priceMatch?.[1].trim() ?? ''
      const parsedPrice = Number.parseFloat(price.replace(',', '.'))
      const imageLink = first(product, (node) => node.tag === 'a' && /\/wp-content\/uploads\/.*\.(?:jpe?g|png|webp)(?:\?|$)/i.test(node.attrs.href ?? ''))
      const modal = first(product, (node) => hasClass(node, 'modal'))
      return {
        id: `${id}-${slug(itemName) || index + 1}`,
        name: itemName,
        price,
        priceValue: Number.isFinite(parsedPrice) ? parsedPrice : null,
        priceText,
        currency: 'RON',
        weight: priceMatch?.[2]?.trim() ?? (/^\d[\d.,/\s]*(?:g|gr|ml|buc)\b/i.test(priceText) ? priceText : ''),
        description: text(first(product, (node) => node.tag === 'p' && hasClass(node, 'alergeni'))),
        image: imageLink?.attrs.href ?? null,
        nutrition: nutrition(first(modal ?? { children: [] }, (node) => hasClass(node, 'modal-body'))),
      }
    }).filter((item) => item.name)
    const groupModals = all(card, (node) => hasClass(node, 'modal') && node.attrs.id?.startsWith('grup-'))
    const nutritionGroups = groupModals.flatMap((modal) => {
      const labels = all(modal, (node) => node.tag === 'p' && hasClass(node, 'fs-22'))
      return labels.map((label) => {
        const row = ancestor(label, (node) => hasClass(node, 'row'))
        return { name: text(label), nutrition: nutrition(row) }
      }).filter((entry) => entry.nutrition)
    })
    return { id, name, description, items, nutritionGroups }
  })
  const items = categories.flatMap((category) => category.items)
  // Two extra legacy product containers (salads/desserts) are completely blank.
  if (categories.length !== 18 || items.length !== 136 || items.some((item) => !item.name)) {
    throw new Error(`Unexpected extraction: ${categories.length} categories / ${items.length} items`)
  }
  fs.writeFileSync(path.join(outputDir, 'menu.json'), `${JSON.stringify(categories, null, 2)}\n`)
  return {
    categories: categories.length,
    products: items.length,
    productImages: items.filter((item) => item.image).length,
    productNutrition: items.filter((item) => item.nutrition).length,
    groupNutrition: categories.reduce((sum, category) => sum + category.nutritionGroups.length, 0),
    unparsedPrices: items.filter((item) => !item.price && item.priceText).map(({ name, priceText }) => ({ name, priceText })),
  }
}

function extractProject() {
  const html = fs.readFileSync(path.join(sourceDir, 'original-project.html'), 'utf8')
  const tree = parse(html)
  const main = first(tree, (node) => node.tag === 'main')
  const heading = first(main, (node) => node.tag === 'h1')
  const article = heading.parent
  const lastChild = article.children.filter((node) => node.tag !== '#text').at(-1)
  if (!heading || !lastChild || !text(heading).includes('PROIECT FUZIUNE')) {
    throw new Error('Could not identify the original project article')
  }
  const raw = html.slice(heading.start, lastChild.end)
  const safe = raw
    .replace(/<(script|iframe|object|embed)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:script|iframe|object|embed)\b[^>]*>/gi, '')
    .replace(/\s+on[\w-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(?:href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\1/gi, '')
  fs.writeFileSync(path.join(outputDir, 'project.html'), `${safe}\n`)
  return { title: text(heading), bytes: Buffer.byteLength(safe), tables: (safe.match(/<table\b/gi) ?? []).length, sanitizationChangedSource: safe !== raw }
}

fs.mkdirSync(outputDir, { recursive: true })
console.log(JSON.stringify({ menu: extractMenu(), project: extractProject() }, null, 2))
