const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn, execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const ffmpeg = process.env.FFMPEG_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffmpeg-static'));
const ffprobe = process.env.FFPROBE_PATH || require(path.join(root, '.cache/media-tools/node_modules/ffprobe-static')).path;
const source = path.join(root, 'research/video-candidates/1.mp4');
const videoFolder = path.join(root, 'public/videos');
const imageFolder = path.join(root, 'public/images');
const staging = path.join(root, '.cache/hero-video');

function probe(file, count = false) {
  return JSON.parse(execFileSync(ffprobe, ['-v', 'error', ...(count ? ['-count_frames'] : []), '-show_streams', '-show_format', '-of', 'json', file], { encoding: 'utf8', windowsHide: true }));
}

function run(args, label) {
  console.log(label);
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: root, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    let errors = '';
    child.stderr.on('data', bytes => { errors += bytes; });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve() : reject(new Error(`${label}: ${errors}`)));
  });
}

function sha(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }

function webAsset(file, src, poster) {
  const info = probe(file);
  const stream = info.streams.find(item => item.codec_type === 'video');
  if (info.streams.some(item => item.codec_type === 'audio')) throw new Error('Website videos must not contain an audio track');
  return { src, poster, width: stream.width, height: stream.height, duration: Number(stream.duration || info.format.duration), bytes: fs.statSync(file).size, sha256: sha(file), frameRate: stream.avg_frame_rate };
}

(async () => {
  for (const folder of [videoFolder, imageFolder, staging]) fs.mkdirSync(folder, { recursive: true });
  const originalHash = sha(source);
  const input = probe(source, true);
  const stream = input.streams.find(item => item.codec_type === 'video');
  const [num, den] = stream.avg_frame_rate.split('/').map(Number);
  const sourceRate = num / den;
  const fps = Math.min(30, Math.round(sourceRate));
  const sourceFrames = Number(stream.nb_read_frames || stream.nb_frames);
  const totalFrames = Math.floor(sourceFrames * fps / sourceRate);
  // The closing section has a naturally steady camera. Preserve its original frames
  // instead of tracking/warping the moving steam and foreground on every frame.
  const sourceStartFrame = Math.round(4 * fps);
  const frames = totalFrames - sourceStartFrame;
  if (frames < fps * 2) throw new Error('The source does not contain enough steady closing footage');
  const overlapFrames = Math.min(Math.round(.8 * fps), Math.floor(frames / 4));
  const overlap = overlapFrames / fps;
  const mobileFocus = .5;
  const desktopFile = path.join(staging, 'bistro-hero.mp4');
  const mobileFile = path.join(staging, 'bistro-hero-mobile.mp4');
  const graph = [
    `[0:v]fps=${fps},trim=start_frame=${sourceStartFrame}:end_frame=${totalFrames},setpts=PTS-STARTPTS,setsar=1,split=3[core][tail][head]`,
    `[core]trim=start_frame=${overlapFrames}:end_frame=${frames - overlapFrames},setpts=PTS-STARTPTS[body]`,
    `[tail]trim=start_frame=${frames - overlapFrames}:end_frame=${frames},setpts=PTS-STARTPTS[ending]`,
    `[head]trim=start_frame=0:end_frame=${overlapFrames},setpts=PTS-STARTPTS[opening]`,
    `[ending][opening]xfade=transition=fade:duration=${overlap.toFixed(6)}:offset=0[seam]`,
    `[body][seam]concat=n=2:v=1:a=0,split=2[landscape][portrait]`,
    '[landscape]scale=1920:1080:flags=lanczos,format=yuv420p[desktop]',
    `[portrait]crop=trunc(ih*4/5/2)*2:ih:trunc((iw-ow)*${mobileFocus}/2)*2:0,scale=1080:1350:flags=lanczos,format=yuv420p[mobile]`,
  ].join(';');
  const encoding = ['-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-level:v', '4.0', '-pix_fmt', 'yuv420p', '-threads', '4', '-g', String(fps * 2), '-keyint_min', String(fps * 2), '-sc_threshold', '0', '-fps_mode', 'cfr', '-r', String(fps), '-movflags', '+faststart'];
  if (stream.color_space) encoding.push('-colorspace', stream.color_space);
  if (stream.color_transfer) encoding.push('-color_trc', stream.color_transfer);
  if (stream.color_primaries) encoding.push('-color_primaries', stream.color_primaries);
  if (stream.color_range) encoding.push('-color_range', stream.color_range);

  await run(['-i', source, '-filter_complex', graph, '-map', '[desktop]', ...encoding, '-maxrate', '4500k', '-bufsize', '9000k', desktopFile, '-map', '[mobile]', ...encoding, '-maxrate', '3000k', '-bufsize', '6000k', mobileFile], 'Encoding the looping desktop and mobile videos…');
  const desktop = webAsset(desktopFile, '/videos/bistro-hero.mp4', '/images/hero-poster.jpg');
  const mobile = webAsset(mobileFile, '/videos/bistro-hero-mobile.mp4', '/images/hero-mobile.jpg');
  if (desktop.width !== 1920 || desktop.height !== 1080 || mobile.width !== 1080 || mobile.height !== 1350) throw new Error('Incorrect output dimensions');

  await run(['-i', desktopFile, '-frames:v', '1', '-q:v', '3', path.join(staging, 'hero-poster.jpg')], 'Extracting the matching desktop poster…');
  await run(['-i', mobileFile, '-frames:v', '1', '-q:v', '3', path.join(staging, 'hero-mobile.jpg')], 'Extracting the matching mobile poster…');
  await run(['-i', desktopFile, '-frames:v', '1', '-vf', 'scale=1200:-2:flags=lanczos,crop=1200:630', '-q:v', '3', path.join(staging, 'og-image.jpg')], 'Preparing the social-sharing image…');

  for (const file of ['bistro-hero.mp4', 'bistro-hero-mobile.mp4']) fs.copyFileSync(path.join(staging, file), path.join(videoFolder, file));
  for (const file of ['hero-poster.jpg', 'hero-mobile.jpg']) fs.copyFileSync(path.join(staging, file), path.join(imageFolder, file));
  fs.copyFileSync(path.join(staging, 'og-image.jpg'), path.join(root, 'public/og-image.jpg'));
  if (sha(source) !== originalHash) throw new Error('Source clip changed unexpectedly');

  const manifest = {
    desktop: { src: desktop.src, poster: desktop.poster, width: desktop.width, height: desktop.height, revision: desktop.sha256.slice(0, 12) },
    mobile: { src: mobile.src, poster: mobile.poster, width: mobile.width, height: mobile.height, revision: mobile.sha256.slice(0, 12) },
  };
  fs.writeFileSync(path.join(root, 'src/data/hero-media.json'), JSON.stringify(manifest, null, 2) + '\n');
  const indexFile = path.join(root, 'index.html');
  let html = fs.readFileSync(indexFile, 'utf8');
  for (const [name, asset] of [['hero-poster', manifest.desktop], ['hero-mobile', manifest.mobile]]) {
    html = html.replace(new RegExp(`(href="/images/${name}\\.jpg)(?:\\?v=[^"]*)?"`), `$1?v=${asset.revision}"`);
  }
  fs.writeFileSync(indexFile, html);
  const report = {
    selectedClip: 'clip-4', source: 'research/video-candidates/1.mp4', sourceSha256: originalHash,
    sourceWidth: stream.width, sourceHeight: stream.height, sourceFrameRate: sourceRate,
    upscale: 'Lanczos resampling from the selected 720p source; not native 1080p or AI restoration.',
    loop: { method: 'Use the naturally steady closing section of the original, blend its tail into its opening, and rotate the loop so its boundary follows adjacent source frames.', stabilization: 'None. Original camera motion and geometry are preserved; no per-frame warping.', sourceStartFrame, sourceEndFrameExclusive: totalFrames, sourceStartSeconds: sourceStartFrame / fps, overlapFrames, overlapSeconds: overlap, outputDurationSeconds: desktop.duration },
    audio: 'Removed', codec: 'H.264 High / yuv420p / fast-start MP4', mobileFocus,
    desktop, mobile, og: { src: '/og-image.jpg', width: 1200, height: 630 },
  };
  fs.writeFileSync(path.join(root, 'research/video-final.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
