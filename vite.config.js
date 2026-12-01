import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig, normalizePath } from 'vite'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

// Keep preview prices in sync with the full menu without loading its nutrition data on every page.
const menuFile = fileURLToPath(new URL('./src/data/menu.json', import.meta.url))
const pricesId = 'virtual:menu-prices'
const resolvedPricesId = '\0' + pricesId
const menuPreviewPrices = {
  name: 'menu-preview-prices',
  resolveId(source) { if (source === pricesId) return resolvedPricesId },
  load(source) {
    if (source !== resolvedPricesId) return
    this.addWatchFile(menuFile)
    const groups = JSON.parse(fs.readFileSync(menuFile, 'utf8'))
    const prices = groups.flatMap(group => group.items.map(({ name, priceValue }) => ({ name, priceValue })))
    return `export default ${JSON.stringify(prices)}`
  },
  handleHotUpdate(context) {
    if (normalizePath(context.file) !== normalizePath(menuFile)) return
    const module = context.server.moduleGraph.getModuleById(resolvedPricesId)
    if (module) {
      context.server.moduleGraph.invalidateModule(module)
      return [...new Set([...context.modules, module])]
    }
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    menuPreviewPrices,
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
})
