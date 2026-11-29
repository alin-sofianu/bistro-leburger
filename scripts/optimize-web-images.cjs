const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const ffmpeg = process.env.FFMPEG_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffmpeg-static'));
for (const name of ['interior', 'ambience', 'gourmet', 'pizza', 'pasta']) {
  const source = path.join(root, 'public/images', name + '.jpg');
  const output = path.join(root, 'public/images', name + '.webp');
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', source, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', output], { windowsHide: true });
  console.log(`${name}: ${fs.statSync(source).size} → ${fs.statSync(output).size} bytes`);
}
