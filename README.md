# reinventing.dev

Personal site for Ryan R. Gallop, hosted at [reinventing.dev](https://reinventing.dev/) and [ryanrgallop.github.io](https://ryanrgallop.github.io/).

## Structure

- `index.html`, `styles.css`, `app.js`: Static site and WebGL coastal twilight hero.
- `data/projects.json`: Selected work cards rendered on the page (first item with `"featured": true` spans full width on desktop when viewing `All`).
- `data/notes.json`: Market Notes linked to [homes.ryangallop.com](https://homes.ryangallop.com/notes/).
- `assets/`: Images, SVG project covers, favicon, and Open Graph preview image.
- `functions/_middleware.js` and `_routes.json`: Cloudflare Pages `www.reinventing.dev` to apex 301 redirect.
- `scripts/check-copy.mjs`: Automated copy check (`node scripts/check-copy.mjs`).

## Updating content

Edit `data/projects.json` or `data/notes.json`, keep the static fallback cards in `index.html` aligned if desired, run `node scripts/check-copy.mjs`, and push to `master`.
