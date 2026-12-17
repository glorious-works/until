# Until Specification

A static web app at `glorious.works/until/` for creating and sharing custom countdown timers in the Glorious Works Signal design language.

## Principles

1. **The link is the countdown.** Zero cookies, zero `localStorage`, zero `sessionStorage`, zero server state. Everything lives in the URL fragment (`#...`), which browsers never transmit in HTTP requests.
2. **Signal design language only.** No user themes, fonts, or colour pickers. Sunlit Signal Yellow (`#FEC94E`) ground, matte charcoal split-flap chassis (`#181A22`) housing individual 3D mechanical digit drums with Deep Cobalt (`#17328E`/`#0E2163`) leaves and Cream (`#FFF8E7`) League Gothic numerals, compact Cream pickers aligned to a 24rem bench column, and Signal Tomato (`#C83C25`/`#A32C19`) reserved for the single live focal point per view (`Until.` stop, live ticking `Seconds`, `1 Day`, `TODAY.`, or settled arrival stamp). See `DESIGN.md`.
3. **Always stop at zero.** A countdown never flips into a stopwatch. At or past zero, units settle in muted slate at zero with a crisp Tomato arrival stamp (or a wide Tomato `TODAY.` slat on the target date in `Just Days` mode).
4. **Honest dates and zones.** Full countdowns (`wdhms`, `dhms`) anchor to a fixed UTC instant calculated from wall-clock time and an IANA zone. `Just Days` (`d`) anchors to a civil calendar date (`YYYY-MM-DD`) and counts days to local midnight in the viewer's zone, unaffected by 23- or 25-hour DST days. Ambiguous abbreviations (`IST`, `CST`, `EST`, `BST`) are shown for display only and never accepted as search input.

## URL hash contract

Parameters appear in fixed order so the link always ends on an ASCII letter (`wdhms`, `dhms`, or `d`):

- Full countdown: `#t=2026-12-25T09:00Z&z=Europe/London&n=Christmas+morning&u=dhms`
- Just days: `#t=2026-12-25&n=Christmas&u=d`

Malformed or incomplete fragments fall back calmly to the builder with an inline note and never render `NaN`.

## Acceptance cases

Verified in Vitest unit tests and Playwright browser tests across `Europe/London`, `America/Chicago`, and `Australia/Sydney`:

- Fixed instant `#t=2026-12-25T09:00Z&z=Europe/London&n=Christmas+morning&u=dhms` at `2026-12-24T08:59:59Z` displays identical `1 Day 00 Hours 00 Minutes 01 Second` across all three zones and formats the target caption for each viewer's zone (plus `09:00 GMT in London` when opened outside London).
- Reaching zero clamps cleanly to `0 Days 00 Hours 00 Minutes 00 Seconds`, shows `Time's up`, and never counts up.
- `wdhms` rolls cleanly from `1 Week 0 Days 00:00:00` to `0 Weeks 6 Days 23:59:59`.
- `Just Days` `#t=2026-12-25&n=Christmas&u=d` at `2026-12-24T22:00:00Z` shows `1 Day` in London and Chicago and `Today.` in Sydney.
- `Just Days` across 23-hour and 25-hour DST transition days returns exact integer calendar day counts.
- `document.cookie === ""`, `localStorage.length === 0`, and `sessionStorage.length === 0` after all flows.
- Zero horizontal jitter as ticking seconds change width; zero horizontal overflow at 375px phone width.
