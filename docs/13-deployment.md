# 13. Deployment

## 1. Build output

`pnpm build` produces a fully static `dist/`:

- `index.html` with inlined critical CSS
- hashed JS and CSS chunks (one per mode, lazy-loaded)
- `assets/` with GLB, fibre binaries, KTX2 textures and the volume (content-hashed file names)
- wasm decoders (Meshopt, Basis) served from our own origin
- `sw.js` service worker

No server code, no database, no environment secrets.

## 2. Hosting

Any static host works. Requirements:

| Requirement | Why |
| --- | --- |
| Brotli or gzip for JS, JSON and `.bin` | Fibre binaries compress well |
| Correct MIME: `application/wasm`, `model/gltf-binary`, `image/ktx2` | Streaming compile and decoders |
| Long cache headers for hashed files (`Cache-Control: public, max-age=31536000, immutable`) | Instant repeat visits |
| Short cache for `index.html` and `sw.js` (`no-cache`) | Updates go out immediately |
| Optional cross-origin isolation (`COOP: same-origin`, `COEP: require-corp`) | Enables SharedArrayBuffer for the worker ring buffer; the app works without it |
| HTTPS and HTTP/2 or HTTP/3 | |

Recommended: **Cloudflare Pages** (free, fast, preview deploys per branch, headers via `_headers`). Alternatives: Netlify, Vercel, GitHub Pages (no custom headers, so no cross-origin isolation), or Wasmer Edge, which hosts the eye site and keeps the series together.

Example `_headers`:

```
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/*.wasm
  Content-Type: application/wasm
  Cache-Control: public, max-age=31536000, immutable
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
```

Content Security Policy: `default-src 'self'; img-src 'self' data: blob:; worker-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'`.

## 3. CI and CD (GitHub Actions)

```
on: pull_request
  install (pnpm, cached) -> typecheck -> lint -> unit -> build -> size check
  -> e2e + axe (Chromium) -> visual regression -> deploy preview -> comment URL

on: push to main
  same checks -> deploy production -> smoke test (load, switch every mode, no console errors)

nightly
  performance tests, full browser matrix (WebKit, Firefox), link check of sources
```

The asset pipeline (Blender, Python) does not run in CI on every PR: processed assets are committed with Git LFS (or stored in a release bucket) and a manifest with checksums is committed. A manual workflow `rebuild-assets` runs the pipeline in a container with Blender and uploads new assets.

## 4. Git LFS

`*.glb`, `*.ktx2`, `*.bin` in `public/assets/` are tracked with Git LFS to keep clones small. Raw upstream downloads are never committed.

## 5. Offline and updates

- Service worker (Workbox `generateSW` or a small hand-written one): precache the app shell and first-load assets, runtime-cache mode assets after first use.
- On a new deploy: the app shows a small "Updated, reload for the new version" toast, never reloads on its own mid-use.

## 6. Analytics and privacy

- Privacy-friendly, cookieless analytics (Plausible, Cloudflare Web Analytics or similar): page views, mode switches, pathway plays, device tier, performance buckets. No personal data, no cross-site tracking, so no consent banner is needed.
- Error reporting: optional, self-hosted or privacy-respecting; strip URLs to the hash keys only.

## 7. Social and SEO

- Open Graph and Twitter card image: a Lab theme render of the "seeing" pathway, 1200 x 630.
- `<title>`: "How Human Brain Works: an interactive 3D brain".
- Description, canonical URL, `robots.txt`, a static text version of each structure and pathway for search engines (generated at build time from `content/` into `/learn/*.html` pages). These pages also serve the no-WebGL fallback.

## 8. Release checklist

- [ ] All CI green, visual references approved
- [ ] Science review sign-off current
- [ ] Credits panel and `CREDITS.md` complete; licence pages re-checked and dated
- [ ] Performance checked on the three device tiers
- [ ] OG image and meta tags verified with a link preview
- [ ] Tag release (`vX.Y.Z`), changelog entry
- [ ] Launch recording posted
