# Privacy Policy

Last updated: 2026-11-30

**TL;DR: Re🦆tor is a browser-only text redaction tool. The text you paste, the patterns you write, and the redacted output exist only inside your browser's memory. There is no backend, no database, no analytics, so nothing is ever sent to, stored by, or visible to anyone else. Your data stays in your browser the entire time.**

This document explains exactly what the app does (and does not do) with your data. Every claim below is verifiable by you.

## Who runs this app

Re🦆tor is an unfunded, independent project maintained by [@ironlegit](https://github.com/ironlegit).

**Try it live: <https://scp.ironlegit.com>**

Questions or concerns? [Open an issue on the repository](https://github.com/ironlegit/reducktor/issues).

## What is collected

**Nothing.**

- There are no analytics, no telemetry, no error-reporting hooks, no cookies, and no login. The app ships no code path that counts, aggregates, or reports usage. There is no server to report to.
- The app never writes to `localStorage`, `sessionStorage`, `IndexedDB`, or cookies. The only storage it touches is the Cache Storage API, and only for the app's own static files, never for anything you type (see "Offline support" below).
- Your text, your patterns, and the redacted result live only in the page's memory and vanish the moment you close or reload the tab. Reloading the app resets it to a clean state.

Two technical guarantees stand behind this:

- The page's Content-Security-Policy contains `connect-src 'none'`: the browser refuses any scripted network request (fetch, XHR, WebSocket, beacon) the page could try to make.
- Redaction runs entirely client-side, on NLP models served from local vendored files, so running every redactor on the most sensitive text you have sends zero bytes.

**Offline support (service worker):** To make the app installable and usable offline, it registers a small service worker from the same origin. That worker caches only the app's own static files (the HTML, CSS, JavaScript, vendored NLP builds, fonts, icons, and manifest). It never reads, stores, or transmits anything you type: the text you paste, the patterns you write, and the redacted output never enter the service worker or its cache, and no cache entry is ever sent anywhere. All of its activity is same-origin. You can verify this yourself: DevTools &rarr; Application &rarr; Cache Storage lists only the app's own files, and the Network tab shows same-origin-only traffic for an entire session.

> When using the publicly accessible version of Reducktor: As with any website, loading the page in the first place means your browser downloads the app's files from the static host (GitHub Pages). That request, and whatever the host's own logging policy covers, belongs to GitHub Pages, but nothing you enter into the app is part of it, because nothing you enter is ever submitted.

## Third parties

**None.**

- No analytics, advertising, or tracking providers of any kind.
- Fonts ([Syne Mono](https://fonts.google.com/specimen/Syne+Mono) and [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P)) and Font Awesome Free icons are self-hosted from `assets/`; nothing loads from a font or icon CDN.
- The NLP libraries (`compromise` and `compromise-dates`) are pinned in `package-lock.json`, built once, committed into `vendor/`, and served as local files. No public CDN is contacted at runtime.
- The only outbound links on the page are the repository links in the footer, and your browser only follows one if you click it.

## How to verify this yourself

- **Read the CSP.** `index.html` ships its Content-Security-Policy as an inline meta tag, the first element in `<head>`: `default-src 'none'`, `script-src 'self'`, `style-src 'self'`, `font-src 'self'`, `img-src 'self' data:`, `connect-src 'none'`, `form-action 'none'`, `base-uri 'none'`. No `unsafe-inline`, no `unsafe-eval`, no external origins.

- **Watch the Network tab.** Open the app, open DevTools &rarr; Network, clear the log, then paste in text and run every redactor. No requests appear.

- **Run the vendor audit.** [scripts/vendor-audit.sh](scripts/vendor-audit.sh) reinstalls dependencies from the lockfile, regenerates `vendor/`, and greps the build output for exfiltration sinks (`fetch`, `XMLHttpRequest`, `sendBeacon`, and friends). It runs in CI on every change to the dependency or vendor files:

  [![Vendor audit](https://github.com/ironlegit/reducktor/actions/workflows/vendor-audit.yml/badge.svg)](https://github.com/ironlegit/reducktor/actions/workflows/vendor-audit.yml)

- **Pin-check the vendored files.** [vendor/MANIFEST.md](vendor/MANIFEST.md) records the exact version and sha256 of every file in `vendor/`. Run `bash scripts/vendor-audit.sh` locally and check `git diff -- vendor/` to confirm the committed files match the pinned builds byte-for-byte.

## Limits of this policy

- A page's Content-Security-Policy cannot disable or control browser extensions you install yourself. Extensions may still access or modify page content depending on their permissions. For work that must stay confidential, use a clean browser profile with no extensions or extensions you know.
- Loading this site is a network request like any other: your ISP or local network can see that you visited it, and the static host processes that request as described under [What is collected](#what-is-collected). To keep even that off the network, download the source and run it locally — no build step, no server required.
