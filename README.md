# Plainframe — six image tools in the browser

A static site with six tools: compress, resize, crop, convert, HEIC to JPG and
WebP to JPG. Every image is read and written in the visitor's browser with the
Canvas API. Nothing is uploaded and nothing is stored.

## Pages

English at the root, Arabic under `/ar/` with `dir="rtl"`.

- `/` home, six tool cards
- `/compress/`, `/resize/`, `/crop/`, `/convert/`, `/heic-to-jpg/`, `/webp-to-jpg/`
- `/privacy/`, `/terms/`, `/about/`, `/contact/`

## Files

- `build/` page copy, panel markup and `build.py`, which writes every HTML page,
  `sitemap.xml` and `robots.txt`. Not deployed (listed in `.assetsignore`).
- `assets/js/` one script per tool plus `shared.js`.
- `assets/vendor/libheif.js` the HEIC decoder (libheif 1.23.7, LGPL-3.0, see
  `libheif-LICENSE.txt`). Loaded by the HEIC page only.
- `test/e2e.js` browser test for the six tools.

## Rebuild the pages

```sh
python3 build/build.py
```

The output is plain HTML, so the host needs no build step.

## Deploy

Cloudflare Pages, framework preset None, build command empty, output directory
`/`. `_headers` sets the security headers and the cache policy.

## Test

```sh
python3 -m http.server 3100
node test/e2e.js
```

The test needs Playwright with Firefox installed. It makes its own JPG, PNG and
WebP fixtures; put two HEIC files in `/tmp/heicsample/` to test the HEIC page.

## Replace before launch

- The contact address on `/contact/` and `/ar/contact/` (`hello@plainframe.example`).
- `https://plainframe-tools.pages.dev` in `build/build.py` (one constant) if the
  Pages address is different. Rebuild after the change.
