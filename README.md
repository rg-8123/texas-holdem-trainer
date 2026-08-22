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
python3 -m http.server 8080
# then open http://localhost:8080/
```

> **Note**: Serving via a local web server is recommended because browsers block ES module `import` statements over local `file://` URLs.

### How to use
1. Pick the number of opponents (1–5) from the **Opponents** dropdown.
2. Click **Deal Hand**. Your two hole cards appear face-up; opponent hands stay face-down.
3. At each street, type your estimated win % and press `Enter` (or click **Reveal Equity**).
   The real equity, your `+ / −` delta, and an accuracy feedback rating (e.g., *"Spot on!"*, *"Great estimate!"*) are displayed.
4. Click **Deal Flop / Deal Turn / Deal River** to advance streets.
5. Click **Showdown** to flip the opponents' cards and crown the winner.
6. Click **Next Hand** to play again.

---

## Project structure

```
texas-holdem-trainer/
├── index.html              # Page markup + app.js module entry point
├── package.json            # ES module configuration ("type": "module")
├── CLAUDE.md               # Project spec / instructions
├── poker-table-design-reference.html  # Visual reference (not part of the app)
├── css/
│   ├── main.css            # Global styles, :root vars, body, table layout
│   └── components.css      # Cards, animations, community slots, feedback badges
├── js/
│   ├── deck.js             # Card / Deck classes (52 cards, Fisher–Yates shuffle)
│   ├── evaluator.js        # 7→5 hand evaluator (bestHandScore, compareHands, getBestHand)
│   ├── equity.js           # Equity engine (exact + Monte Carlo, fixed bot holes, delta feedback)
│   ├── game.js             # GameState class (flow: preflop→flop→turn→river→showdown)
│   ├── ui.js               # UI class (rendering, dynamic seat positioning, deal/flip animations)
│   └── app.js              # App class (init, event listeners, Enter key handler, animation lock)
├── assets/                 # (reserved for images/fonts)
└── .github/
    └── copilot-instructions.md  # AI assistant guidance for this repo
```

`index.html` loads `js/app.js` as the ES module entry point, which imports `game.js`, `ui.js`, `equity.js`, `evaluator.js`, and `deck.js` using standard `import`/`export` statements.

---

## Module details

### `js/deck.js`
- `Card` — rank, suit, numeric `value` (A=14 … 2=2), `isRed()`, `toString()`.
- `Deck` — builds 52 unique cards, `shuffle()` (Fisher–Yates), `deal()` /
  `dealCards(n)`, `remaining()`, `reset()`.

### `js/evaluator.js`
- `evaluate5(cards)` — ranks exactly 5 cards into `{category, tiebreak[]}`.
- `compareEval(a, b)` — compares two eval results, returns >0 / <0 / 0.
- `bestHandScore(sevenCards)` — best 5-card score from 7 cards (C(7,5)=21 combos).
- `getBestHand(sevenCards)` — returns the actual 5-card hand array.
- `describeHand(fiveCards)` — human-readable string like "Two Pair" or "Straight".

### `js/equity.js` — the odds engine
Computes **win / tie / loss %** for the player. Per the spec:

> Equity = simulate **only the unknown remaining board cards**; bots' hole cards
> are **fixed/hidden**, not random.

| Stage | Unknowns | Method |
|-------|----------|--------|
| River | 0 | **Direct comparison** of the completed board. |
| Turn | 1 (~45 rivers) | **Exact enumeration** over every possible river card. |
| Preflop / Flop | 2–3 | **Monte Carlo**, default 20,000 trials. |

Key functions:
- `calculateEquity(playerHole, botHoles, community, { trials })` — raw API.
- `getRemainingDeck(usedCards)` — builds deck minus known cards.
- `evaluateBoardResult(...)` — evaluates one complete board.

### `js/game.js`
- `GameState` class managing the full hand flow.
- `startNewHand()` — shuffles deck, deals 2 hole cards to player + N bots.
- `nextStreet()` — advances: preflop→flop (3 cards) → turn (1) → river (1) → showdown.
- `submitEstimate(estimate)` — calculates equity for current street with correct method.
- `determineWinner()` / `winner()` — finds winner at showdown, returns
  `{ seat: 'player'|'opponent-N'|'tie', hand: Card[], desc: string }`.

### `js/ui.js`
- `UI` class handling all DOM rendering and animations.
- `createCardElement(card, faceUp)` — builds card DOM with front/back faces.
- `animatePlayerHoleDeal(cards)`, `animateOpponentHoleDeal(botHoles)` —
  staggered deal from deck marker (60–80ms stagger, 0.22s slide).
- `animateCommunityDeal(cards, startIndex)` — deals flop/turn/river.
- `animateShowdownReveal(botHoles)` — flips opponent cards with stagger.
- `showWinner(winner)`, `hideWinner()` — winner overlay fade-in/out.

### `js/app.js`
- `App` class wiring everything together on `DOMContentLoaded`.
- Event handlers for Deal/Reset, equity estimation, opponent count, Next Hand.
- Manages animation sequencing via `game.setAnimating()`.

---

## Visual design

Styled to match `poker-table-design-reference.html`:

- **Material realism** — radial felt gradient (darker toward the rail), a
  wood/leather rail with an inset gold/brass hairline, warm off-white card stock
  (`#fbf8f0`), ornate card backs with lattice + medallion SVG.
- **Palette** — felt `#0e6146 → #06331f`, rail `#4a2c19 → #1e120a`, gold
  `#c9a227`, deep card-red `#a12638`, cream UI text `#f2e9d6`.
- **Cards** — `perspective` + `preserve-3d` + `backface-visibility` with a
  `rotateY(180deg)` flip; bottom-right index rotated 180° like real stock.
- **Typography** — Georgia serif for labels/street names/winner text, system
  sans for controls, tabular figures for odds/delta.
- **Motion** — cards deal from the deck marker (offset computed via
  `getBoundingClientRect`, staggered 60–80ms, 0.22s cubic-bezier slide);
  flips are 0.32s with slight overshoot; `prefers-reduced-motion` disables
  transitions entirely.
- **Winner overlay** — full-screen semi-transparent dark backdrop (fade-in),
  centered card with gold border, serif winner name, hand description, "Next Hand"
  button with gold accent.

---

## Recent enhancements (2026-07-24)

### UX & Accuracy Feedback Enhancements (2026-08-22)
- **Opponent Dropdown**: Replaced numeric text input with a styled `<select>` dropdown for selecting 1–5 opponents.
- **Accuracy Feedback Badges**: `calculateDelta()` now categorizes guess accuracy with descriptive feedback badges (*"Spot on!"*, *"Great estimate! (Off by X%)"*, *"Overestimated/Underestimated by X%"*).
- **Keyboard Shortcut**: Pressing `Enter` in the equity estimate field instantly submits the estimate.
- **Dynamic Seat Positioning**: Opponent seats dynamically reposition on the table felt depending on the selected opponent count (e.g. 1 bot sits top-center).
- **Animation Lock Safety**: Wrapped deal flow in `try...finally` with `setAnimating(true/false)` to prevent animation state glitches from rapid clicks.
- **Single Script Entry Point**: Cleaned up `index.html` to load `js/app.js` as the sole module entry point.

### Folder reorganization
- Moved all CSS to `css/` (`main.css`, `components.css`)
- Moved all JS to `js/` (6 modules in dependency order)
- Created `assets/` for future static assets
- Created `.github/copilot-instructions.md` for AI-assisted development
- Updated `index.html` with proper module import order

### Animation speed increases
- Card deal transition: `0.5s` → `0.22s`
- Card flip transition: `0.55s` → `0.32s`
- Stagger delays: `90/110ms` → `60–80ms` (varied per deal type)
- Kept easing functions (`cubic-bezier`) unchanged for natural feel

### Winner display
- Full-screen overlay with fade-in animation (0.35s)
- Centered card showing: winner name ("You Win!", "Opponent N Wins", "Split Pot"),
  best 5-card hand description (e.g., "Full House", "Ace-high straight")
- Gold-accented "Next Hand" button resets game and hides overlay
- Proper `.hidden` class handling with `display: none` + opacity transition

---

## Testing & verification

### Node (logic)
Each module loads as ES Module and was sanity-checked:
- Deck creates exactly 52 unique cards; shuffle randomizes; dealing removes cards.
- `GameState` progresses through every stage; bot hole cards stay hidden until showdown.
- `equity` spot-checks: `AA` vs `KK` preflop ≈ 82% win; identical boards tie
  100%; nut flush vs non-flush wins 100%.
- Hand evaluator correctly ranks all categories (straight-flush → high-card,
  including wheel A-2-3-4-5).

### Browser (full UI)
Driven headless (Chrome) through the real DOM:
- Load with no errors; **deal → preflop → flop → turn → river → showdown**
  produces 0→3→4→5 community cards and reveals bots only at showdown.
- Extra bot seats hide when fewer bots are selected.
- Equity reveal returns correct method:
  - Preflop/Flop: Monte Carlo (20,000 trials)
  - Turn: Exact enumeration (~45 rivers)
  - River: Direct comparison (100% / 0% / 50%)
- `determineWinner()` correctly names winner and hand at showdown.
- Winner overlay appears with correct info; "Next Hand" fully resets state.
- Zero console errors through full playthrough.

---

## Notes & possible next steps
- Monte Carlo trial count (default 20,000) is configurable via
  `calculateEquity(..., { trials })`.
- No persistence, accounts, or betting — by design.
- Community slots are always visible as 5 empty placeholders from page load.
- Deck marker stays at top-center; all deals visibly animate from it.