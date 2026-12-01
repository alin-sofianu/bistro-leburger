const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const woff2 = require(path.join(root, '.cache/media-tools/node_modules/wawoff2'));

// Lossless compression of the complete font; retain Romanian characters and variable axes.
async function main() {
  for (const name of ['dm-sans', 'alfa-slab-one']) {
    const source = fs.readFileSync(path.join(root, 'public/fonts', `${name}.ttf`));
    const compressed = Buffer.from(await woff2.compress(source));
    fs.writeFileSync(path.join(root, 'public/fonts', `${name}.woff2`), compressed);
    console.log(`${name}: ${source.length} → ${compressed.length} bytes`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
