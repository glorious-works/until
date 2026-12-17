---
name: Until
description: A mechanical split-flap countdown maker and poster in the Glorious Works Signal design language.
colors:
  signal-yellow: "#FEC94E"
  ink: "#1E1E1E"
  chassis: "#181A22"
  chassis-seam: "#0B0D13"
  cobalt: "#142A7A"
  cobalt-top: "#17328E"
  cobalt-bottom: "#0E2163"
  tomato: "#C83C25"
  tomato-bottom: "#A32C19"
  settled-top: "#262C42"
  settled-bottom: "#1D2234"
  settled-text: "#D7CEB8"
  settled-label: "#CFC6B0"
  cream: "#FFF8E7"
  paper: "#F4E8C8"
  umber: "#655D4B"
typography:
  page-title:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "clamp(3.5rem, 6.5vw, 5.25rem)"
    fontWeight: 400
    lineHeight: 0.86
    letterSpacing: "-0.005em"
  poster-event:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "clamp(2.4rem, 5.5vw, 4.4rem)"
    fontWeight: 400
    lineHeight: 0.92
    letterSpacing: "0.01em"
  flap-digit:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "clamp(4.8rem, 10.6vw, 9.8rem)"
    fontWeight: 400
    lineHeight: 1
  today-slat:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "clamp(6rem, 13.5vw, 11.5rem)"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  today-mini:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "4rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  wordmark:
    fontFamily: "League Gothic, Arial Narrow, Impact, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.01em"
  target-primary:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(1.1rem, 1.9vw, 1.375rem)"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.02em"
  time-readout:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "1.2rem"
    fontWeight: 500
    letterSpacing: "0.08em"
  lede:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.45
  body:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  status:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 500
    letterSpacing: "0.11em"
  label:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    letterSpacing: "0.02em"
  meta:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    letterSpacing: "0.09em"
  small:
    fontFamily: "Barlow, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
rounded:
  sm: "4px"
  field: "6px"
  flap: "7px"
  popover: "8px"
  chassis: "12px"
  pill: "999px"
spacing:
  gutter: "clamp(16px, 5vw, 72px)"
  bench-column: "24rem"
  bench-gap: "clamp(24px, 4vw, 52px)"
components:
  flap-cobalt:
    backgroundColor: "{colors.cobalt-top}"
    textColor: "{colors.cream}"
    typography: "{typography.flap-digit}"
    rounded: "{rounded.flap}"
  flap-tomato:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.cream}"
    typography: "{typography.flap-digit}"
    rounded: "{rounded.flap}"
  flap-settled:
    backgroundColor: "{colors.settled-top}"
    textColor: "{colors.settled-text}"
    typography: "{typography.flap-digit}"
    rounded: "{rounded.flap}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.signal-yellow}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "10px 24px"
    height: "46px"
  button-secondary:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "10px 20px"
    height: "46px"
  picker-trigger:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.field}"
    padding: "8px 12px"
    height: "44px"
  format-pill-active:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.cream}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "8px 15px"
    height: "44px"
  zone-pill:
    backgroundColor: "{colors.cobalt}"
    textColor: "{colors.cream}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "3px 10px"
  arrival-stamp:
    backgroundColor: "{colors.tomato}"
    textColor: "{colors.cream}"
    typography: "{typography.meta}"
    rounded: "{rounded.pill}"
    padding: "5px 15px"
---

# Design System: Until

## Overview

**Creative North Star: "The Signal Split-Flap Board"**

A precision Solari-inspired mechanical split-flap departure clock sitting on the Glorious Works Signal Bench. The entire page sits on sunlit Signal Yellow (`#FEC94E`), while the countdown itself inhabits a matte recessed charcoal-ink chassis (`#181A22`) housing individual 3D mechanical digit drums. Deep Cobalt (`#17328E` top / `#0E2163` bottom) leaves hold steady units (`Weeks`, `Days`, `Hours`, `Minutes`) with warm Cream (`#FFF8E7`) League Gothic numerals, while Signal Tomato (`#C83C25` / `#A32C19`) belongs exclusively to the live beating heart of the clock (the ticking `Seconds` bay, the final `1 Day`, `TODAY.`, and the settled arrival stamp).

Two approaches were explicitly rejected: cluttered consumer countdown pages (stickers, themes, font pickers, ads) and lifeless flat black-on-yellow bordered boxes. Every dial, picker, and numeral feels built for one physical bench.

**Key Characteristics:**
- Sunlit Signal Yellow ground edge to edge, never broken into unrelated neutral panels
- Matte charcoal split-flap chassis with individual per-digit 3D falling leaves, horizontal hinge seams, and twin side notches
- Full Glorious Works palette working in harmony: Signal Yellow ground, Deep Cobalt mechanical leaves, Cream numerals and pickers, Ink structure, and Signal Tomato as the single live focal accent
- Compact, intrinsic-width controls aligned to one 24rem bench column beside a live miniature split-flap preview
- Bespoke viewport-aware popovers (flipping upward on desktop, presenting as fixed bottom sheets under 640px) with zero browser-default form chrome

## Colors

A five-role Signal Bench palette calibrated for WCAG 2.2 AA/AAA legibility on both sunlit yellow and dark mechanical metal.

### Primary
- **Signal Tomato** (`#C83C25`, bottom leaf `#A32C19`): The decisive accent. Carries the `Until.` full stop on the builder, the live ticking `Seconds` drums, `1 Day` remaining, the wide `TODAY.` destination slat, and the settled `TIME'S UP` / `PASSED` stamp. Cream on Tomato clears 4.80:1 AA (6.55:1 on the lower leaf).

### Secondary
- **Deep Cobalt** (`#142A7A`, top leaf `#17328E`, bottom leaf `#0E2163`): The engineered mechanical body. Drives `Weeks`, `Days`, `Hours`, and `Minutes` split-flap leaves, selected format pills, selected calendar days and hours, active picker accents, and the poster location badge. Cream on Cobalt clears 11.1:1 to 14.3:1 AAA.

### Neutral
- **Signal Yellow** (`#FEC94E`): Full-bleed page ground and mobile browser theme colour.
- **Ink** (`#1E1E1E`): Primary text on yellow and cream, drafting rules, input borders, focus rings, and primary solid button fill.
- **Charcoal Chassis** (`#181A22`, hinge seam `#0B0D13`): Recessed mechanical board housing and dark split seam.
- **Cream** (`#FFF8E7`) and **Warm Paper** (`#F4E8C8`): High-contrast numerals on dark leaves, compact picker triggers, popover surfaces, and preset strips.
- **Bench Umber** (`#655D4B`): Warm-tinted secondary text on cream surfaces (6.17:1 AA on Cream; never pure gray).
- **Settled Slate** (`#262C42` top, `#1D2234` bottom, `#D7CEB8` text, `#CFC6B0` label): Desaturated resting leaf state once a countdown concludes at zero.

### Named Rules
**The One Focal Pulse Rule.** Tomato marks the single live focal point per view: the `Until.` full stop on the builder, the ticking `Seconds` bay while active, or the arrival slat/stamp once concluded. Never scatter Tomato across decorative borders or secondary buttons.

**The Intrinsic Width Rule.** Form controls size to their content inside a disciplined 24rem bench column (`Event name`, paired `Date` + `Time`, `Time zone`) rather than stretching edge to edge across the viewport.

## Typography

**Display Font:** League Gothic 400 (self-hosted OFL)
**Condensed Font:** Barlow Condensed 500 (self-hosted OFL)
**Body Font:** Barlow 400 and 600 (self-hosted OFL)

### Hierarchy
- **Flap Digit** (League Gothic 400, `clamp(4.8rem, 10.6vw, 9.8rem)`, line-height 1): Monumental Cream numerals split across each individual card seam; scales automatically via `.is-wide` and `.is-xwide` for 100+ day and 4-digit horizons.
- **Poster Event** (League Gothic 400, `clamp(2.4rem, 5.5vw, 4.4rem)`, uppercase, line-height 0.94, letter-spacing `0.03em`): Event title set inside a Cream enamel destination plaque (`2px` Ink border, `6px` radius, `6px` inset Deep Cobalt header stripe, flanking precision Ink drafting rules on desktop) centred above the mechanical chassis; steps down via `.is-long` above 34 characters.
- **Page Title** (League Gothic 400, `clamp(3.5rem, 6.5vw, 5.25rem)`, uppercase, line-height 0.86): Builder heading `UNTIL.` with its Tomato stop.
- **Status & Bay Labels** (Barlow Condensed 500, `0.8125rem`–`0.95rem`, uppercase, `0.11em`–`0.16em` tracking): Unit bay plates (`WEEKS`, `DAYS`, `HOURS`, `MINUTES`, `SECONDS`), masthead actions, and picker sublabels.
- **Body & Controls** (Barlow 400 / 600, `0.8125rem`–`1.0625rem`): Lede, picker triggers, format pills, popover options, hints, and footer.

## Layout

Three-row viewport shell (`100svh`: masthead, content stage, footer) with fluid horizontal gutter (`clamp(16px, 5vw, 72px)`).
- **Builder (`>= 981px`):** Two-column bench (`26rem` controls column aligned to `24rem` field width on the left; live miniature split-flap preview and action pills on the right). Stacks cleanly under `980px` with `Date` and `Time` kept side by side on one row at `375px`.
- **Poster (`>= 861px`):** Centred horizontal departure-board chassis with event title above and location pill + target conclusion line below. Under `860px`, `dhms` shifts to a 2×2 grid and `wdhms` shifts to a uniform-height 2-over-3 grid inside the chassis.

## Elevation & Depth

Grounded bench depth: flat typography and hairline dividers on the Signal Yellow sheet, paired with physical elevation only on the mechanical board chassis (`0 14px 32px` at 24% charcoal) and open picker popovers (`0 12px 28px` at 22% charcoal). Zero hard offset shadows and zero decorative glows.

## Shapes

Rounded mechanical corners: 12px on the dark chassis, 7px on individual split-flap leaves, 8px on desktop popovers (12px on mobile bottom sheets), 6px on cream inputs and picker triggers, and full pills (`999px`) on format choices, action buttons, location badges, and arrival stamps.

## Components

- **Mechanical Split-Flap Board (`.flap-board`, `.flap-card`):** Recessed dark chassis housing grouped unit bays of individual digit cards. Each card clips top/bottom halves across a 2px `#0B0D13` hinge seam with twin side notches and animates changed digits with a two-stage 3D `rotateX` drop (`175ms` top fall + `190ms` bottom settle) using compositor-only `opacity` shading and a single batched layout flush. Disables 3D flip cleanly under `prefers-reduced-motion: reduce`.
- **Bespoke Date, Time & Zone Pickers (`.picker-trigger`, `.popover`):** Cream `44px` triggers with Cobalt 1.8px-stroke SVG icons, `aria-labelledby` exposing both label and selected value, upward auto-flip on desktop, fixed bottom sheets under `640px`, Escape focus restoration, and full roving-tabindex keyboard navigation. Time popover combines direct `HH:MM` typing, 4 single-row presets (`09:00`, `12:00`, `18:00`, `20:00`), a 24-hour grid, and quarter-hour + fine-minute controls. Zone popover lists Local + featured hubs immediately and filters 150+ cities & IANA zones while rejecting ambiguous abbreviations.
- **Format Pills (`.pill-option`):** 44px outlined ink pills that fill Deep Cobalt (`#142A7A`) with Cream text when selected.
- **Primary & Secondary Actions (`.btn-primary`, `.btn-secondary`):** One solid Ink pill with Signal Yellow text (`Open countdown` / `Update countdown`) paired with one outlined Ink pill (`Copy link`, filling Cream on hover).

## Do's and Don'ts

### Do:
- **Do** keep the page ground flat Signal Yellow (`#FEC94E`) and let the dark charcoal chassis and Cobalt/Tomato leaves supply depth and colour richness.
- **Do** keep form fields compact and aligned inside the 24rem bench column.
- **Do** position popovers with CSS classes (`.is-above`, `.is-align-right`, `<640px` bottom sheet) so strict `style-src 'self'` CSP never needs `'unsafe-inline'`.
- **Do** maintain >=44px touch targets on mobile/coarse pointers and full keyboard navigation across every bespoke picker.
- **Do** copy favicons, sunburst mark, and fonts from `glorious-works/brand` and `glorious-works/site` rather than redrawing them here.

### Don't:
- **Don't** fall back to bare yellow-and-black grid boxes or unstyled browser `<input type="time">` controls.
- **Don't** add user theme pickers, stickers, decorative gears/rivets, or count-up timers.
- **Don't** animate `filter: brightness()` or read `offsetWidth` inside a per-digit loop.
- **Don't** write to `document.cookie`, `localStorage`, or `sessionStorage`.
