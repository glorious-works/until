# until

Until, a Glorious Works countdown maker and poster at `https://glorious.works/until/`. `docs/spec.md` is the source of truth for date rules, URL-hash format, and acceptance cases.

**Stack:** Vite 8 + TypeScript + `@glorious-works/signal-ui` (zero runtime framework dependencies), Vitest, Playwright. Builds a static export in `out/` under base path `/until/`. No API routes, no database, no cookies, no `localStorage`, no env vars.

## Key files
- `docs/spec.md`: public specification and acceptance test cases.
- `PRODUCT.md`, `DESIGN.md`, `.impeccable/`: Impeccable product brief, Signal Split-Flap design system specification, and surface direction contract (local audit/critique runs stay gitignored in `.impeccable/`).
- `@glorious-works/signal-ui` (pinned from `glorious-works/signal-ui`): shared Date, mechanical Time, and Time Zone pickers, canonical IANA zone engine, curated city list, civil-date utilities, and Signal picker stylesheet.
- `src/lib/countdown.ts`: instant countdown maths (ceiling seconds, drift-free next-tick scheduling, permanent clamp at zero) and `Just Days` civil calendar maths across DST boundaries.
- `src/lib/hash.ts`: URL fragment encoder/decoder (`#t=...&z=...&n=...&u=...`), always terminating on `u=<unit>` so chat auto-linkers never clip trailing punctuation.
- `src/ui/splitFlap.ts`: mechanical 3D split-flap board renderer (full poster and miniature live builder preview) with batched layout flush, dynamic `.is-wide`/`.is-xwide` drum scaling, and `prefers-reduced-motion` support.
- `src/ui/icons.ts`: Until masthead and poster SVG icons built on `@glorious-works/signal-ui/icons`.
- `src/main.ts`, `src/styles.css`, `index.html`: Signal poster and compact 24rem bench builder UI.
- `public/.htaccess`: strict static CSP (`script-src 'self'; style-src 'self'`, zero `'unsafe-inline'`, GoatCounter pixel only).
- `public/sunburst.svg` (the Glorious Works mark), `public/favicon.*` and `public/apple-touch-icon.png` (Until's own icon, from `logo/until/`): copies of the brand masters in `glorious-works/brand`. Never edit them here; change the master there, recopy, and raise the `?v=` on the icon links in `index.html` and `public/manifest.webmanifest`, since browsers keep them for a year.
- `src/assets/fonts/*.woff2`, `public/OFL-*.txt`: self-hosted League Gothic, Barlow, and Barlow Condensed fonts copied from `glorious-works/site`.
- `e2e/until.spec.ts`, `e2e/serve.mjs`, `playwright.config.ts`: cross-zone Playwright tests (`Europe/London`, `America/Chicago`, `Australia/Sydney`) against the built export in `out/`.
- `.github/workflows/ci.yml` (`check` job) and `.github/workflows/publish.yml` (deploys `out/` to `SG_PATH/until/` on SiteGround).

## Conventions and gotchas
- Public repo: no personal names, employer references, or private dates in defaults, fixtures, or commit history.
- Zero storage invariant: never write to `document.cookie`, `localStorage`, or `sessionStorage`. Everything lives in the URL fragment.
- Static HTML invariant: `out/index.html` holds no build-time dates, no inline `<script>`, and no inline `<style>`. Never set `element.style.*` in JS; use CSS classes (`.is-above`, `.is-align-right`, `.is-wide`, `.is-xwide`) so `style-src 'self'` CSP remains strict.
- Design system hygiene: keep `src/styles.css` aligned with `DESIGN.md` tokens (`impeccable detect --json index.html src` should return `[]`).
- Date rules: all instant arithmetic runs in epoch milliseconds; `Just Days` uses civil calendar dates (`Date.UTC` year/month/day diff) so 23- and 25-hour DST days never miscount. Ambiguous zone abbreviations are displayed for clarity, never accepted as search input.
- Commits are authored as `Glorious Works <hello@glorious.works>`, set in this repo's git config. Merge PRs locally with `git merge --ff-only` on `main`, never GitHub's merge button.
- Push using `git -c credential.helper= -c 'credential.helper=!gh auth git-credential' push`.

## Verify

Run before committing (CI runs the same checks):

```sh
npm ci
./node_modules/.bin/tsc --noEmit
npm test
npm run build
npm run test:e2e
```
