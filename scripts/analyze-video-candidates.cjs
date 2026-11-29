const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');

const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'research/video-candidates');
const previews = path.join(folder, 'previews');
const origin = process.env.QA_ORIGIN || 'http://localhost:5173';
const previous = fs.existsSync(path.join(folder, 'manifest.json')) ? JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8')) : [];
const previousOrder = new Map(previous.map((item, index) => [item.filename, index]));
let nextNumber = Math.max(0, ...previous.map(item => Number(item.id.match(/^clip-(\d+)$/)?.[1] || 0))) + 1;
const files = fs.readdirSync(folder).filter(name => /\.(mp4|m4v|webm|mov)$/i.test(name)).sort((a, b) => {
  if (previousOrder.has(a) && previousOrder.has(b)) return previousOrder.get(a) - previousOrder.get(b);
  if (previousOrder.has(a)) return -1;
  if (previousOrder.has(b)) return 1;
  if (a === 'video.mp4') return -1;
  if (b === 'video.mp4') return 1;
  return a.localeCompare(b, undefined, { numeric: true });
});

function saveDataUrl(file, data) {
  fs.writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
}

(async () => {
  fs.mkdirSync(previews, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext();
    await context.route(`${origin}/__video-analysis`, route => route.fulfill({
      contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"></head><body><video id="film" muted playsinline preload="auto" crossorigin="anonymous"></video></body></html>',
    }));
    const page = await context.newPage();
    const manifest = [];
    for (const name of files) {
      await page.goto(`${origin}/__video-analysis`);
      const src = `/research/video-candidates/${encodeURIComponent(name)}`;
      const analysis = await page.evaluate(async ({ src, name }) => {
        const video = document.querySelector('#film');
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Video metadata timed out')), 20000);
          video.onloadeddata = () => { clearTimeout(timeout); resolve(); };
          video.onerror = () => { clearTimeout(timeout); reject(new Error(video.error?.message || 'Video cannot be decoded')); };
          video.src = src;
        });
        const width = video.videoWidth;
        const height = video.videoHeight;
        const duration = video.duration;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const small = document.createElement('canvas');
        small.width = 96;
        small.height = 54;
        const smallCtx = small.getContext('2d', { willReadFrequently: true });
        const sheet = document.createElement('canvas');
        sheet.width = 1440;
        sheet.height = 650;
        const sheetCtx = sheet.getContext('2d');
        sheetCtx.fillStyle = '#152b22';
        sheetCtx.fillRect(0, 0, sheet.width, sheet.height);
        sheetCtx.fillStyle = '#faf8f1';
        sheetCtx.font = '22px sans-serif';
        sheetCtx.fillText(`${name} · ${width} × ${height} · ${duration.toFixed(2)} s`, 22, 38);
        const times = [0.05, duration * .25, duration * .5, duration * .75, Math.max(.05, duration - .06)];
        const pixelFrames = [];
        let poster;
        for (const [i, time] of times.entries()) {
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Frame seek timed out')), 10000);
            video.onseeked = () => { clearTimeout(timeout); resolve(); };
            video.currentTime = time;
          });
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          ctx.drawImage(video, 0, 0, width, height);
          if (i === 0) poster = canvas.toDataURL('image/jpeg', .9);
          const x = 20 + (i % 3) * 475;
          const y = 72 + Math.floor(i / 3) * 287;
          sheetCtx.drawImage(canvas, x, y, 455, 256);
          sheetCtx.fillStyle = '#faf8f1';
          sheetCtx.font = '16px sans-serif';
          sheetCtx.fillText(`${i === 0 ? 'Opening' : i === 4 ? 'Ending' : 'Frame'} · ${time.toFixed(2)} s`, x, y - 10);
          smallCtx.drawImage(video, 0, 0, 96, 54);
          pixelFrames.push(smallCtx.getImageData(0, 0, 96, 54).data);
        }
        const first = pixelFrames[0];
        const last = pixelFrames[4];
        let difference = 0;
        for (let i = 0; i < first.length; i += 4) difference += (Math.abs(first[i] - last[i]) + Math.abs(first[i + 1] - last[i + 1]) + Math.abs(first[i + 2] - last[i + 2])) / 3;
        difference = difference / (first.length / 4) / 255;
        return { width, height, duration, openingEndingPixelDifference: Number(difference.toFixed(4)), poster, sheet: sheet.toDataURL('image/jpeg', .88) };
      }, { src, name });
      const existing = previous.find(item => item.filename === name);
      const id = existing?.id || `clip-${nextNumber++}`;
      saveDataUrl(path.join(previews, `${id}-poster.jpg`), analysis.poster);
      saveDataUrl(path.join(previews, `${id}-contact-sheet.jpg`), analysis.sheet);
      const item = {
        id, label: existing?.label || `Clip ${id.split('-').at(-1)}`, filename: name, src,
        poster: `/research/video-candidates/previews/${id}-poster.jpg`,
        bytes: fs.statSync(path.join(folder, name)).size,
        width: analysis.width, height: analysis.height, duration: analysis.duration,
        mobilePosition: existing?.mobilePosition ?? 60,
        openingEndingPixelDifference: analysis.openingEndingPixelDifference,
      };
      manifest.push(item);
      console.log(JSON.stringify(item));
    }
    fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    console.log(`Inspected ${manifest.length} candidate videos; originals unchanged.`);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
