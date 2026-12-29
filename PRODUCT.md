# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone who wants to create and share a clean, taste-forward countdown link (for holidays, launches, gigs, gatherings, or personal milestones) without ads, themes, cookies, or accounts. People build a link in under 20 seconds on desktop or phone, send it in chat or bookmark it, and view the live countdown on a phone, laptop, or fullscreen display.

## Product Purpose

A Glorious Works counterpart to timeanddate.com's countdown creator: pick when the countdown concludes, optionally name the event, choose one of three unit formats (Weeks / Days / Hours / Minutes / Seconds, Days / Hours / Minutes / Seconds, or Just Days), and get a shareable link that opens straight onto a live mechanical flip-down countdown clock in the Glorious Works Signal design language.

## Positioning

1. **The link is the countdown.** Every choice lives in the URL fragment (`#...`), which browsers never send to a server. Zero cookies, zero `localStorage`, zero `sessionStorage`, zero accounts, zero server database.
2. **Glorious Works taste only.** No user theme pickers, clip-art stickers, or font selectors. One committed Signal Bench split-flap aesthetic carrying the full Glorious Works palette (signal yellow, deep cobalt, cream, ink, and tomato).
3. **A countdown is not a stopwatch.** When time reaches zero, the clock stops cleanly at zero with an arrival state (or flips to `Today.` on the target date in `Just Days` mode). It never counts up.
4. **Honest dates and zones.** Full countdowns anchor to an exact UTC instant from the chosen wall-clock time and IANA zone (rejecting ambiguous abbreviations such as IST or CST as input). `Just Days` counts civil calendar days to local midnight in the viewer's own time zone, across 23- and 25-hour DST switch days.

## Operating Context

- Two views on one static URL (`/until/`):
  - **Builder** (bare URL or via `Edit`): compact, artful controls (intrinsic widths, custom Signal calendar date picker, custom mechanical time picker, true browsable/searchable IANA time zone picker) alongside a live miniature flip-down preview.
  - **Poster** (any `#...` link): full-stage mechanical split-flap countdown board with unobtrusive `Copy link`, `Fullscreen`, `Edit`, and `New` controls.
- Shared links end on an ASCII letter (`u=wdhms`, `u=dhms`, or `u=d`) so chat auto-linkers never clip trailing punctuation.
- Malformed links recover calmly to the builder with an inline note and never render `NaN`.

## Capabilities and Constraints

- Static Vite + TypeScript export (`out/`) with zero runtime framework dependencies, hosted at `https://glorious.works/until/` on SiteGround alongside the Hugo site from `glorious-works/site`.
- Strict static CSP (`script-src 'self'; style-src 'self'`, zero `'unsafe-inline'`), GoatCounter 1x1 tracking pixel in production builds only (recording `/until/` without the fragment).
- Nothing time-dependent renders at build time; all clock maths run client-side.
- Verified with Vitest unit tests and Playwright cross-zone browser tests across `Europe/London`, `America/Chicago`, and `Australia/Sydney`.
- Public MIT repository (`glorious-works/until`): no personal names, employer references, or private dates in code, defaults, fixtures, or commit history.
- Out of scope: user themes/styling options, count-up elapsed timers, repeating timers, audio alarms, server storage, accounts, or dynamic link-preview cards.

## Brand Commitments

- A Glorious Works web app alongside Sundial and Bin Night. Nothing sells: no prices, ads, tips, or booking.
- Uses the Glorious Works Signal Bench palette (Signal Yellow `#FEC94E`, Deep Cobalt `#142A7A` / `#3A62D0`, Cream `#FFF8E7`, Ink `#1E1E1E`, Tomato `#C83C25`), self-hosted OFL fonts (League Gothic, Barlow Condensed, Barlow), and the official sunburst mark and favicons from the Glorious Works brand assets.
- Footer links to `https://glorious.works/`, `https://glorious.works/try/until/`, and `https://glorious.works/colophon/` ("How this site is made").
- Voice: plain British English, concise, zero hype.

## Evidence on Hand

- `docs/spec.md`: full functional specification and cross-zone acceptance cases.
- `src/lib/*.test.ts` and `e2e/until.spec.ts`: automated unit and cross-zone browser tests.
- No testimonials, usage numbers, or external press exist; do not invent any.

## Product Principles

1. Tactile mechanical craft over generic form chrome: every control and digit feels built for the Signal Bench.
2. Honest time and dates across every zone and DST boundary.
3. Private by construction: zero cookies, zero browser storage, nothing sent to a server.
4. Glanceable on a phone at 375px and commanding in fullscreen on a monitor.
5. Restrained, decisive colour: signal yellow ground, deep cobalt mechanical leaves, cream lettering, and tomato reserved for the live pulse and arrival.

## Accessibility & Inclusion

WCAG 2.2 AA: >=4.5:1 text contrast (and >=3:1 large text), full keyboard operability for custom date, time, and time zone pickers (including Escape dismissal and arrow navigation), semantic ARIA roles and live status announcements, >=44px mobile touch targets, and intentional `prefers-reduced-motion` handling that keeps crisp state transitions without 3D flip motion.
