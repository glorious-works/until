# Until

A custom countdown maker and poster in the Glorious Works Signal design language, served as static files at [glorious.works/until/](https://glorious.works/until/) ([about](https://glorious.works/try/until/)).

![Until mechanical split-flap countdown poster in Signal Yellow, Deep Cobalt and Tomato](docs/preview.webp)

Everything lives in the URL fragment (`#...`). There are no cookies, no browser storage, no accounts, and no server storage.

## What it does

- **Mechanical Signal split-flap board:** Individual 3D falling digit drums inside a matte charcoal chassis on a Signal Yellow ground: Deep Cobalt leaves hold steady units (`Weeks`, `Days`, `Hours`, `Minutes`), while Signal Tomato marks the live ticking `Seconds`, `1 Day`, `TODAY.`, and settled arrival stamp.
- **Three display formats:** Weeks / Days / Hours / Minutes / Seconds (`wdhms`), Days / Hours / Minutes / Seconds (`dhms`), and Just Days (`d`).
- **Compact bespoke pickers:** Intrinsic-width Date, mechanical Time (direct `HH:MM` entry, presets, 24-hour grid, quarter-hour and fine minute controls), and browsable/searchable Time Zone pickers supplied by [`@glorious-works/signal-ui`](https://github.com/glorious-works/signal-ui), alongside a live miniature split-flap preview.
- **Honest time zones:** Full countdowns anchor to an exact UTC instant derived from your chosen wall-clock time and IANA zone. Search by city, country, or IANA zone; ambiguous abbreviations such as `IST` or `CST` are never accepted as input. `Just Days` counts civil calendar days to local midnight in the viewer's own time zone, unaffected by 23- or 25-hour DST switch days.
- **Stops cleanly at zero:** A countdown is a countdown, not a stopwatch. When time arrives, the clock settles to zero in muted slate (or displays a wide Tomato `TODAY.` slat on a `Just Days` arrival date).
- **Signal design language only:** No user themes, stickers, or font pickers. See `DESIGN.md` and `PRODUCT.md`.

## Running locally

Requires Node.js 24 (see `.nvmrc`).

```sh
npm ci
npm run dev
```

Open http://localhost:5173/until/.

## Verify

```sh
./node_modules/.bin/tsc --noEmit
npm test
npm run build
npm run test:e2e
```

First time running Playwright on a machine: `npx playwright install chromium`.

To preview the static export locally at `/until/`:

```sh
npm run build
npm run serve
```

## Credits and licence

Self-hosted fonts (League Gothic, Barlow, and Barlow Condensed) are distributed under the SIL Open Font Licence (see `public/OFL-league-gothic.txt` and `public/OFL-barlow.txt`). The Glorious Works sunburst mark and Until's icon come from the Glorious Works brand assets.

Made with AI: [colophon](https://glorious.works/colophon/). Licensed under the [MIT licence](LICENSE).
