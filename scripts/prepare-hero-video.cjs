const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const ffmpeg = process.env.FFMPEG_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffmpeg-static'));
const ffprobe = process.env.FFPROBE_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffprobe-static')).path;
const source = path.join(root, 'public/videos/1.mp4');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const originalHash = hash(source);
const info = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', source], { encoding: 'utf8', windowsHide: true }));
const video = info.streams.find(stream => stream.codec_type === 'video');
if (!video) throw new Error('public/videos/1.mp4 must contain video');
const revision = originalHash.slice(0, 12);
const duration = Number(info.format.duration || video.duration);

// Extract still images only. The owner's video is served directly, without rewriting it.
function still(destination, filter) {
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', source, '-frames:v', '1', ...(filter ? ['-vf', filter] : []), '-q:v', '3', path.join(root, destination)], { windowsHide: true });
}
still('public/images/hero-poster.jpg');
fs.copyFileSync(path.join(root, 'public/images/hero-poster.jpg'), path.join(root, 'public/images/hero-mobile.jpg'));
execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', '-i', path.join(root, 'public/images/hero-poster.jpg'), '-frames:v', '1', '-c:v', 'libwebp', '-quality', '82', '-compression_level', '6', path.join(root, 'public/images/hero-poster.webp')], { windowsHide: true });
fs.copyFileSync(path.join(root, 'public/images/hero-poster.webp'), path.join(root, 'public/images/hero-mobile.webp'));
still('public/og-image.jpg', 'scale=1200:-2:flags=lanczos,crop=1200:630');

const shared = { src: '/videos/1.mp4', width: video.width, height: video.height, revision };
const manifest = {
  desktop: { ...shared, poster: '/images/hero-poster.webp' },
  mobile: { ...shared, poster: '/images/hero-mobile.webp' },
};
fs.writeFileSync(path.join(root, 'src/data/hero-media.json'), JSON.stringify(manifest, null, 2) + '\n');
const indexFile = path.join(root, 'index.html');
let html = fs.readFileSync(indexFile, 'utf8');
for (const name of ['hero-poster', 'hero-mobile']) {
  html = html.replace(new RegExp(`href="/images/${name}\\.(?:jpg|webp)(?:\\?v=[^"]*)?"`), `href="/images/${name}.webp?v=${revision}"`);
}
fs.writeFileSync(indexFile, html);
if (hash(source) !== originalHash) throw new Error('The original video must remain unchanged');

const report = {
  mode: 'original-file', source: 'public/videos/1.mp4', sourceSha256: originalHash,
  processing: 'Video served directly. No trimming, stabilization, blending, upscaling or re-encoding.',
  loop: { method: 'Native HTML video loop of the complete original clip', outputDurationSeconds: duration },
  desktop: { ...manifest.desktop, duration, bytes: fs.statSync(source).size, sha256: originalHash },
  mobile: { ...manifest.mobile, duration, bytes: fs.statSync(source).size, sha256: originalHash },
  og: { src: '/og-image.jpg', width: 1200, height: 630 },
};
fs.writeFileSync(path.join(root, 'research/video-final.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
