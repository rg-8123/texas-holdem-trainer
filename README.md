# Texas Hold'em Odds Trainer

A browser-based trainer for learning poker equity estimation. You play against
N hidden bots, estimate your chance of winning at each street (preflop → flop →
turn → river), then reveal the *actual* calculated equity and see how far off
your guess was.

Built as **plain HTML / CSS / JavaScript** — no framework, no build step, no
betting or chips logic. Just open `index.html` in a browser.

---

## Quick start

```bash
# From the project directory, serve the folder (any static server works):
python3 -m http.server 8000
# then open http://localhost:8000/index.html
```

Or simply open `index.html` directly via `file://` — all scripts are
classic `<script>` tags with no module/CORS requirements.

### How to use
1. Pick the number of bots (1–5).
2. Click **Deal New Hand**. Your two hole cards appear face-up; bots stay face-down.
3. At each street, type your estimated win % and click **Reveal Equity**.
   The real equity (and your `+ / −` delta) is shown.
4. Click **Next Street** to deal the flop (3), turn (1), and river (1).
5. Click **Showdown** to flip the bots' cards and crown the winner.

---

## Project structure

| File | Responsibility |
|------|----------------|
| `index.html` | Page markup + UI wiring (rendering, animations, event handlers). |
| `style.css` | Poker-table visual design (felt, rail, cards, chips, controls). |
| `deck.js` | `Card` and `Deck` — 52-card creation, Fisher–Yates shuffle, dealing. |
| `game.js` | `Game` state machine (stages) + `Player` — dealing, bot management, showdown. |
| `equity.js` | `EquityCalculator` engine + hand evaluator — win/tie/loss simulation. |
| `poker-table-design-reference.html` | Visual reference the UI was styled after (not part of the app). |
| `CLAUDE.md` | Project spec / instructions. |

All three JS modules use a **UMD-style wrapper** so they work both as CommonJS
modules in Node (for tests) and as classic browser scripts (attaching to
`window.PokerDeck`, `window.PokerGame`, `window.PokerEquity`).

---

## Module details

### `deck.js`
- `Card` — rank, suit, numeric `value` (A=14 … 2=2), `isRed()`, `toString()`.
- `Deck` — builds 52 unique cards, `shuffle()` (Fisher–Yates), `dealCard()` /
  `dealCards(n)`, `remaining()`, `reset()`.

### `game.js`
- `STAGES` / `STAGE_ORDER` — `preflop → flop → turn → river → showdown`.
- `Player` — holds hole cards + the player's current equity estimate.
- `Game` — creates a configurable number of bots (clamped 1–5), deals 2 cards to
  each player, and advances the board one street at a time via `nextStage()`.
  - `getBotHoleCards(reveal)` returns hidden `['?','?']` placeholders until
    showdown, then the real cards — **bot cards never render to the UI until
    showdown**.
  - `evaluateShowdown()` uses the evaluator to find the winning hand/player.
  - `getState()` returns a serializable snapshot for rendering.

### `equity.js` — the odds engine
Computes **win / tie / loss %** for the player. Per the project spec:

> Equity = simulate **only the unknown remaining board cards**; bots' hole cards
> are **fixed/hidden**, not random.

| Stage | Unknowns | Method |
|-------|----------|--------|
| River | 0 | **Direct comparison** of the completed board. |
| Turn | 1 (~45 rivers) | **Exact enumeration** over every possible river card. |
| Preflop / Flop | 2–5 | **Monte Carlo**, default 20,000 trials. |

Key functions:
- `calculateEquity(playerHole, botHoles, community, { trials })` — raw API.
- `calculateEquityFromGame(game)` — convenience wrapper reading a live `Game`.
- `EquityCalculator` — class holding config (e.g. trial count) with the same two
  methods.
- Internal 7-card evaluator: enumerates all C(7,5)=21 five-card combos, ranks each
  via `evaluate5` (straight-flush → high-card, incl. wheel A-2-3-4-5), and
  compares with `compareEval` / `compareHands`.

---

## Visual design

Styled to match `poker-table-design-reference.html` using the
`poker-visual-design` skill's guidance:

- **Material realism** — radial felt gradient (darker toward the rail), a
  wood/leather rail with an inset gold/brass hairline, warm off-white card stock
  (`#fbf8f0`), and chips built from `repeating-conic-gradient` so only a rim of
  color shows.
- **Palette** — felt `#0e6146 → #06331f`, rail `#4a2c19 → #1e120a`, gold
  `#c9a227`, deep card-red `#a12638`, cream UI text `#f2e9d6`.
- **Cards** — `perspective` + `preserve-3d` + `backface-visibility` with a
  `rotateY(180deg)` flip; the bottom-right index is rotated 180° like real
  double-ended stock.
- **Typography** — Georgia serif for labels/street names, system sans for
  controls, tabular figures for the odds/delta.
- **Motion** — cards deal from the deck marker (offset computed via
  `getBoundingClientRect`, staggered ~90–120 ms, cubic-bezier with slight
  overshoot); flips begin just before the slide settles; `prefers-reduced-motion`
  disables transitions entirely.
- **Restraint** — the community-card reveal is the single "signature" moment;
  everything else stays calm.

---

## Testing & verification

### Node (logic)
Each module loads as CommonJS and was sanity-checked:
- Deck creates exactly 52 unique cards; shuffle randomizes; dealing removes cards.
- `Game` progresses through every stage; bot hole cards stay hidden until showdown.
- `equity` spot-checks: `AA` vs `KK` preflop ≈ 82% win; identical boards tie
  100%; nut flush vs non-flush wins 100%.

### Browser (full UI)
Driven headless (Chrome) through the real DOM:
- Load with no errors; **deal → preflop → flop → turn → river → showdown**
  produces 0→3→4→5 community cards and reveals bots only at showdown.
- Extra bot seats hide when fewer bots are selected.
- Equity reveal returns a real number (preflop Monte Carlo, turn/river exact,
  river direct), and `evaluateShowdown` correctly names the winner.

### Bugs found & fixed during verification
1. **Load-time crash** — the initial `updateNextButton()` ran while `game` was
   still `null`; added a null guard.
2. **Showdown threw** — `compareHands` received already-extracted 5-card hands
   but forwarded them to `bestHandScore`, which expects 7 cards and chopped them
   to 3, crashing `evaluate5`. Fixed `compareHands` to compare the 5-card hands
   directly via `evaluate5`.

---

## Notes & possible next steps
- `evaluator.js` is referenced by the spec but its responsibilities currently
  live inside `equity.js` (`getBestHand` / `compareHands`), which `game.js`
  consumes via the global `evaluator`. Splitting it out later is optional.
- Monte Carlo trial count (default 20,000) is configurable via
  `EquityCalculator({ trials })` / `calculateEquity(..., { trials })`.
- No persistence, accounts, or betting — by design.
