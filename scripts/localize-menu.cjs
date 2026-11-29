const fs = require('fs');
const menuPath = 'src/data/menu.json';
const menu = JSON.parse(fs.readFileSync(menuPath, 'utf8'));
const downloads = new Map();
for (const category of menu) for (const item of category.items) {
  if (!item.image) continue;
  const basename = decodeURIComponent(new URL(item.image).pathname.split('/').pop()).toLowerCase().replace(/[^a-z0-9.]+/g, '-');
  item.localImage = '/images/menu/' + basename;
  downloads.set(item.image, { url: item.image, destination: 'public' + item.localImage });
}
fs.mkdirSync('public/images/menu', { recursive: true });
fs.mkdirSync('public/documents', { recursive: true });
fs.writeFileSync(menuPath, JSON.stringify(menu, null, 2) + '\n');
fs.writeFileSync('research/menu-images.json', JSON.stringify([...downloads.values()], null, 2));
fs.copyFileSync('src/data/project.html', 'public/documents/proiect-fuziune.html');
console.log(`${downloads.size} menu images mapped to local files; legal document copied.`);
