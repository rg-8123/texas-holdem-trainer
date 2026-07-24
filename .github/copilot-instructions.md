# Copilot Instructions for Texas Hold'em Odds Trainer

This project follows the guidelines in `CLAUDE.md` at the repository root.

## Project Overview
- Plain HTML/CSS/JS, no framework, no build step
- Texas Hold'em equity trainer (no betting/chips)
- 6 JS modules: `js/deck.js`, `js/evaluator.js`, `js/equity.js`, `js/game.js`, `js/ui.js`, `js/app.js`
- 2 CSS files: `css/main.css`, `css/components.css`

## Key Architecture Points

### Game Flow (in `js/game.js`)
- `GameState` class manages: deal hole cards → flop (3) → turn (1) → river (1) → showdown
- At each street: player estimates equity %, then reveals calculated equity
- Showdown reveals bot hands and determines winner

### Equity Calculation (in `js/equity.js`)
- Bots' hole cards are FIXED (known), not random ranges
- River (0 unknowns): exact comparison
- Turn (1 unknown): exact enumeration (~45 rivers)
- Preflop/Flop (2-3 unknowns): Monte Carlo ~20,000 trials

### Animation Timing (in `css/components.css`)
- Deal transition: 0.22s (was 0.5s)
- Flip transition: 0.32s (was 0.55s)
- Stagger delays: 60-80ms between cards

### Module Load Order (in `index.html`)
1. `js/deck.js` - Card/Deck classes, constants
2. `js/evaluator.js` - Hand evaluation, best hand from 7 cards
3. `js/equity.js` - Equity calculation using evaluator + deck
4. `js/game.js` - GameState class (imports deck, evaluator, equity)
5. `js/ui.js` - UI class (DOM rendering, animations)
6. `js/app.js` - App class (initializes game + UI, binds events)

## Code Style
- ES modules (`type="module"` in HTML)
- No TypeScript, no build step
- Vanilla JS with modern syntax (classes, async/await, arrow functions)
- CSS custom properties for theming

## Testing
- Open `index.html` in browser (or serve with `npx serve`)
- Play through full hand: Deal → estimate → reveal → flop → turn → river → showdown
- Verify: animations snappy, winner overlay appears, "Next Hand" resets game
- Check console for errors

## When Making Changes
- Update the relevant module file in `js/` or `css/`
- Keep module imports/exports consistent
- Maintain load order in `index.html`
- Run quick smoke test in browser before committing