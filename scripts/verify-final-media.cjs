const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ffmpeg = process.env.FFMPEG_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffmpeg-static'));
const ffprobe = process.env.FFPROBE_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffprobe-static')).path;
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'src/data/hero-media.json'), 'utf8'));
const output = path.join(root, 'artifacts/qa');
const mediaReport = JSON.parse(fs.readFileSync(path.join(root, 'research/video-final.json'), 'utf8'));
const originalFile = mediaReport.mode === 'original-file';

function fastStart(file) {
  const data = fs.readFileSync(file);
  const atoms = [];
  for (let offset = 0; offset + 8 <= data.length;) {
    const size = data.readUInt32BE(offset);
    const type = data.toString('ascii', offset + 4, offset + 8);
    atoms.push(type);
    if (!size) break;
    offset += size === 1 ? Number(data.readBigUInt64BE(offset + 8)) : size;
  }
  return atoms.indexOf('moov') >= 0 && atoms.indexOf('moov') < atoms.indexOf('mdat');
}

function pixelDifference(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
  return Number((sum / a.length / 255).toFixed(5));
}

const results = [];
for (const [variant, asset] of Object.entries(manifest)) {
  const file = path.join(root, 'public', asset.src);
  const info = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-count_frames', '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8', windowsHide: true }));
  const stream = info.streams.find(item => item.codec_type === 'video');
  const count = Number(stream.nb_read_frames || stream.nb_frames);
  assert.equal(stream.width, asset.width);
  assert.equal(stream.height, asset.height);
  assert.equal(stream.codec_name, 'h264');
  assert.equal(stream.pix_fmt, 'yuv420p');
  const audioTracks = info.streams.filter(item => item.codec_type === 'audio').length;
  if (originalFile) {
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), mediaReport.sourceSha256, 'The owner-selected original file must remain unchanged');
  } else {
    assert.equal(audioTracks, 0, 'Encoded decorative backgrounds should not contain audio');
    assert.ok(fastStart(file), 'Encoded MP4 must be optimized for streaming');
  }
  const filter = `select=eq(n\\,0)+eq(n\\,${count - 2})+eq(n\\,${count - 1}),scale=96:54`;
  const pixels = execFileSync(ffmpeg, ['-v', 'error', '-i', file, '-vf', filter, '-fps_mode', 'vfr', '-pix_fmt', 'rgb24', '-f', 'rawvideo', 'pipe:1'], { windowsHide: true, maxBuffer: 1024 * 1024 });
  const frameBytes = 96 * 54 * 3;
  assert.equal(pixels.length, frameBytes * 3);
  const first = pixels.subarray(0, frameBytes);
  const previous = pixels.subarray(frameBytes, frameBytes * 2);
  const last = pixels.subarray(frameBytes * 2);
  const seam = pixelDifference(last, first);
  const adjacent = pixelDifference(previous, last);
  if (!originalFile) assert.ok(seam < .025, 'Edited loop boundary has an excessive visual jump');
  results.push({ variant, src: asset.src, width: stream.width, height: stream.height, duration: Number(info.format.duration || stream.duration), frames: count, bytes: fs.statSync(file).size, originalFile, audioTracks, fastStart: fastStart(file), normalizedLoopBoundaryDifference: seam, normalizedAdjacentFrameDifference: adjacent });
}
fs.mkdirSync(output, { recursive: true });
const report = { passed: true, note: originalFile ? 'The complete original file is served byte-for-byte as requested; native loop continuity and audio tracks are retained. Muted playback is checked in the browser.' : 'Pixel differences quantify continuity; frame inspection and browser playback also matter.', videos: results };
fs.writeFileSync(path.join(output, 'final-media.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
