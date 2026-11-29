# Bistro Le Burger

Local React + Vite rebuild for Bistro Le Burger, Râmnicu Vâlcea. Nothing has been deployed.

## Development

The owner controls the development server. On Windows, use `npm.cmd run dev` if PowerShell blocks `npm.ps1`.

`npm.cmd run build` creates `dist/`, including physical entry points and page-specific metadata for `/meniu/`, `/contact/`, `/proiect-fuziune-market-prod-market-impact/`, and `/politica-de-confidentialitate/`. Upload the contents of `dist/` when ready. The canonical domain is `https://www.bistroleburger.ro/`.

## Content and assets

- `src/data/menu.json`: 136 published products, 18 categories, original prices, descriptions, allergens and nutrition. Missing source prices remain absent.
- `src/data/project.html`: preserved original merger notice, including all nine tables. A public copy is under `public/documents/`.
- `public/images/`: optimized original restaurant photography and posters extracted from the selected film.
- `public/fonts/`: self-hosted DM Sans and DM Serif Display.
- `research/media-brief.json`: asset provenance, final image prompt and cinematic film brief.

Published source hours are daily 09:30–23:00. The supplied Maps snapshot says midnight; confirm the final hours before publishing. Review highlights are verbatim excerpts from the owner-supplied Google reviews.

Homepage supporting photos use WebP variants, reproducible with `node scripts/optimize-web-images.cjs`. The hero poster is preloaded early, with a separate mobile resource.

## Finished cinematic hero

The owner selected Clip 4, `research/video-candidates/1.mp4`. The original file is preserved. The homepage at `http://localhost:5173/` now uses this clip directly; the comparison interface has been retired to `research/preview-tools/` and is excluded from production.

- Desktop: `public/videos/bistro-hero.mp4`, 1920×1080, 7 seconds, 2.31 MB.
- Mobile: `public/videos/bistro-hero-mobile.mp4`, 1080×1350, 7 seconds, 1.96 MB, a dedicated crop rather than stretching the widescreen film over the page.
- Both: H.264, muted inline autoplay, fast-start MP4, and a camera-aligned cyclic crossfade to smooth the loop transition. Matching responsive posters and a 1200×630 OG image come from the finished film.

The supplied source is 1280×720. Delivery files use Lanczos upscaling; this does not add native 1080p detail or perform AI restoration. Encoding details, source/output hashes and provenance are in `research/video-final.json`. `scripts/prepare-hero-video.cjs` reproduces the delivery assets using FFmpeg/FFprobe installed under `.cache/media-tools/`, or paths supplied with `FFMPEG_PATH` and `FFPROBE_PATH`. No paid services or account changes were used.

The hero includes a pause/resume control, pauses offscreen or in a background tab, and preserves a manual pause across viewport changes. Reduced-motion and Save-Data preferences show the poster without downloading video. A failed video request falls back to the poster. Three transform layers provide scroll parallax; reduced motion disables the effect.

## Verification

`node scripts/check-build.cjs` checks production routes, local assets, metadata and legal preservation after building. `scripts/verify-browser.cjs` uses Playwright Core, when available, to check desktop/mobile rendering, search, categories, nutrition disclosures, legal tables, phone/map links, parallax and reduced motion. Set `PLAYWRIGHT_MODULE` to an installed Playwright Core path if it is not a local dependency; set `QA_BUILD=1` to inspect `dist/` through isolated browser routing without starting or changing a server.

`scripts/verify-hero.cjs` runs inside the browser verifier and checks actual decoded video, responsive dimensions, autoplay, pause/resume and loop playback. `scripts/verify-hero-states.cjs` checks offscreen behavior, source changes and error/preference fallbacks against the running development server. `scripts/verify-final-media.cjs` verifies the encoded files, audio removal, fast-start headers and frame differences at the loop seam. Results and screenshots are in `artifacts/qa/`.

`scripts/audit-production.mjs` serves `dist/` temporarily on loopback and runs axe across all five pages plus a simulated mobile Lighthouse audit. It uses an isolated headless browser/profile and leaves the owner's development server and browser alone. The audit requires `axe-core`, `lighthouse` and their dependencies under `.cache/media-tools/node_modules/`. Reports are in `artifacts/audit/`; these are local measurements, not deployed-site guarantees.

`npm.cmd run lint` checks the active code. Historical comparison tools are archived under `research/preview-tools/`. Nothing is deployed automatically.

Final local mobile Lighthouse: performance 88, accessibility 100, best practices 100, SEO 100. Axe reported zero WCAG A/AA violations across the five pages. These automated checks complement the desktop/mobile screenshots in `artifacts/qa/`.
