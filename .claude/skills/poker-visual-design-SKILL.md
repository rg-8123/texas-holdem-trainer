---
name: poker-visual-design
description: Visual design guidance for a realistic, professional poker table UI — card rendering, felt table, chips, and dealing/flip animations. Use whenever building or styling the poker table's HTML/CSS, or any card-dealing, card-flip, or chip-related animation.
---

# Poker Table Visual Design

Reference: `poker-table-design-reference.html` demonstrates every technique below working together. Open it and match its level of polish rather than defaulting to flat colors and instant state changes.

## Material realism
- Felt: radial-gradient, darker toward the rail — never a flat single color. Add a faint diagonal `repeating-linear-gradient` overlay (2-3% opacity, `mix-blend-mode: overlay`) for texture.
- Rail: a distinct wood/leather-toned border with an inset gold/brass hairline. This one detail reads as "expensive" more than anything else on the table.
- Card stock: warm off-white (not stark `#fff`), rounded corners at ~8% of card width, a two-layer `box-shadow` (tight dark + soft diffuse) to lift it off the felt.
- Chips: never flat circles. Use `repeating-conic-gradient` for edge spots plus an inset circle so only a rim of color shows, and a subtle top highlight.

## Palette (starting point — adjust it, don't default to flat casino green)
- Felt: deep green or navy, e.g. `#0e6146 → #06331f` (radial gradient)
- Rail: warm dark wood/leather, e.g. `#4a2c19 → #1e120a`
- Accent/metal: brass/gold, e.g. `#c9a227`
- Card red: a deep red in the `#a1263x` range — never pure `#ff0000`, it reads neon/cheap
- UI text on felt: warm cream, not pure white

## Typography
- One face with some character for labels/street names — a serif like Georgia works without adding a web-font dependency.
- A clean system sans for buttons and functional UI (odds input, reveal button).
- Use tabular/monospace figures for the odds % and delta so numbers don't jitter as they update.

## Card component (standard implementation)
- `perspective` on the card's wrapper, `transform-style: preserve-3d` on the inner element, `backface-visibility: hidden` on both faces.
- Face-down by default (`rotateY(180deg)`); toggle a class to flip to `rotateY(0)`.
- Rotate the bottom-right corner index 180° to match real double-ended card stock.

## Motion
- Deal: compute the offset from each card's final position to a deck marker with `getBoundingClientRect`, set that as the starting `transform`, force a reflow, then transition to identity. Stagger multiple cards 80-120ms apart — never deal them simultaneously.
- Flip: let the flip begin slightly before the deal's slide fully settles (~50-80ms overlap) rather than waiting for a dead stop — that overlap is what reads as fluid instead of stepped.
- Easing: a cubic-bezier with slight overshoot for the deal (e.g. `cubic-bezier(.2,.8,.3,1.1)`); a plain ease for flips.
- Respect `prefers-reduced-motion: reduce` by killing transitions outright, not just shortening them.
- If choreography grows past a few staggered elements (e.g. animating several opponents at once), consider GSAP — it's fully free as of 2025 (all plugins included) and works via one CDN script tag with no build step, so it still fits a plain HTML/CSS/JS project.

## Restraint
- Pick ONE signature moment — the community-card reveal is the natural choice for this game — and keep everything else calm.
- Don't animate chips, buttons, and cards all the time. Hover/settle motion should be subtle, not glowing or bouncing.

## If you want illustrated card art instead of CSS-rendered suits
Open-source LGPL SVG decks exist (attribution required, but LGPL permits commercial/non-free use):
- `github.com/htdebeer/SVG-cards`
- Chris Aguilar's vector deck via `totalnonsense.com/open-source-vector-playing-cards`
Check each license's exact attribution terms before shipping.
